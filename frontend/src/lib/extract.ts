import { ask } from "./api";
import { SERVER_URL } from "./server-address";
import { getUser } from "./store";
import { dayKey } from "./ledger";
import { parseEntries } from "./parse";
import type { DraftEntry, TrackKind } from "./types";

interface ServerItem {
  type?: string;
  item?: string;
  amount?: number | string;
  category?: string;
  payment_method?: string;
  party?: string | null;
  status?: string | null;
  original_text?: string;
  date_hint?: string | null;
  plan?: string | null;
}

const PLANS: TrackKind[] = ["due", "emi", "goal"];
let counter = 0;

/** Turns the server's day words ("yesterday", "3_days_ago", "this_month_5") into a calendar day. */
export function resolveDateHint(hint: string, now = new Date()): string {
  const back = (days: number) =>
    dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - days));
  if (hint === "yesterday") return back(1);
  if (hint === "last_week") return back(7);
  const ago = /^(\d+)_days_ago$/.exec(hint);
  if (ago) return back(Number(ago[1]));
  const day = /^this_month_(\d+)$/.exec(hint);
  if (day) return dayKey(new Date(now.getFullYear(), now.getMonth(), Number(day[1])));
  if (/^\d{4}-\d{2}-\d{2}$/.test(hint)) return hint;
  return back(0);
}

/** The server names no day for some plans, so the day is read from the sentence itself. */
function planDate(plan: TrackKind, sentence: string, now = new Date()): string {
  const spoken = parseEntries(sentence, now).find((e) => e.plan);
  if (spoken) return spoken.date;
  const ahead = plan === "goal" ? 90 : 7;
  return dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + ahead));
}

export function toDraft(item: ServerItem, transcript: string): DraftEntry {
  counter += 1;
  const plan = PLANS.find((p) => p === item.plan);
  const original = item.original_text || transcript;
  let date = resolveDateHint(item.date_hint ?? "today");

  // Plans must always be in the future
  if (plan && date < dayKey(new Date())) {
    // If date_hint is "this_month_DD", advance to next month's same day
    const monthDay = /^this_month_(\d+)$/.exec(item.date_hint ?? "");
    if (monthDay) {
      const d = new Date();
      date = dayKey(new Date(d.getFullYear(), d.getMonth() + 1, Number(monthDay[1])));
    } else if (!item.date_hint) {
      date = planDate(plan, original);
    } else {
      // Specific past date — advance by 1 month
      const [y, m, day] = date.split("-").map(Number);
      date = dayKey(new Date(y, m, day)); // m is 0-based after split, so m = next month
    }
  }

  return {
    key: `server-${counter}`,
    type: item.type === "income" ? "income" : "expense",
    item: String(item.item ?? ""),
    amount: Number(item.amount) || 0,
    category: String(item.category ?? "Other"),
    payment_method: String(item.payment_method ?? "Cash"),
    party: String(item.party ?? ""),
    // Use Gemini's status (unpaid for "X owes me"), default paid for expenses
    status: item.status ?? "paid",
    original_text: original,
    date,
    ...(plan ? { plan } : {}),
  };
}

const TRANSCRIBE_HEADERS = { "ngrok-skip-browser-warning": "1" };

/** Send a single blob directly to backend Saaras STT. */
async function transcribeBlob(blob: Blob): Promise<{ transcript: string; language_code: string }> {
  const filename = blob.type.includes("mp4") ? "recording.mp4" : "recording.webm";
  const form = new FormData();
  form.append("file", blob, filename);
  const user = getUser();
  const res = await fetch(`${SERVER_URL}/api/transcribe`, {
    method: "POST",
    headers: { ...TRANSCRIBE_HEADERS, ...(user ? { "X-User": user } : {}) },
    body: form,
  });
  if (!res.ok) throw new Error(`STT ${res.status}: ${await res.text()}`);
  return await res.json() as { transcript: string; language_code: string };
}

/**
 * Saaras speech to text.
 * For long recordings (>15s), splits into 15s chunks and transcribes in parallel.
 * Calls backend directly — bypasses Vercel 10s serverless timeout.
 */
export async function transcribe(
  blob: Blob,
  chunks?: Blob[],
  durationMs?: number,
): Promise<{ text: string; language: string }> {
  const CHUNK_LIMIT_MS = 15_000; // split after 15 seconds

  // For long recordings with chunk data: parallel transcription
  if (chunks && chunks.length > 1 && durationMs && durationMs > CHUNK_LIMIT_MS) {
    const chunksPer = Math.ceil(CHUNK_LIMIT_MS / 500); // 500ms per chunk → 30 chunks per 15s
    const header = chunks[0]; // first chunk has WebM container header
    const mimeType = blob.type || "audio/webm";

    // Build segments: each segment gets the header prepended so it's a valid file
    const segments: Blob[] = [];
    for (let i = 0; i < chunks.length; i += chunksPer) {
      const slice = chunks.slice(i, i + chunksPer);
      segments.push(new Blob(i === 0 ? slice : [header, ...slice], { type: mimeType }));
    }

    // Transcribe all segments in parallel
    const results = await Promise.allSettled(segments.map((seg) => transcribeBlob(seg)));
    const texts = results
      .filter((r): r is PromiseFulfilledResult<{ transcript: string; language_code: string }> => r.status === "fulfilled")
      .map((r) => r.value.transcript.trim())
      .filter(Boolean);

    if (texts.length > 0) {
      const lang = (results.find((r) => r.status === "fulfilled") as PromiseFulfilledResult<{ language_code: string }>)?.value?.language_code ?? "en-IN";
      return { text: texts.join(" "), language: lang };
    }
  }

  // Short recording or no chunks: send full blob
  const result = await transcribeBlob(blob);
  return { text: (result.transcript ?? "").trim(), language: result.language_code ?? "en-IN" };
}

/** Gemini picks each entry out of the sentence. */
export async function extractEntries(transcript: string, language: string): Promise<DraftEntry[]> {
  const data = await ask<{ items?: ServerItem[] }>("extract", {
    transcript,
    language_code: language,
  });
  return (data.items ?? []).map((item) => toDraft(item, transcript));
}

/** Sarvam Document AI reads a bill, then each line comes back as an entry. */
export async function readReceipt(file: File): Promise<DraftEntry[]> {
  const form = new FormData();
  form.append("file", file, file.name || "receipt");
  const data = await ask<{ items?: ServerItem[] }>("scan-receipt", form);
  return (data.items ?? []).map((item) => toDraft(item, ""));
}
