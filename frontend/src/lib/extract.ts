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

/** Saaras speech to text — calls backend directly to avoid Vercel 10s serverless timeout. */
export async function transcribe(blob: Blob): Promise<{ text: string; language: string }> {
  const form = new FormData();
  form.append("file", blob, blob.type.includes("mp4") ? "recording.mp4" : "recording.webm");
  const user = getUser();
  // Direct call bypasses SSR proxy (no Vercel timeout), handles long recordings
  try {
    const res = await fetch(`${SERVER_URL}/api/transcribe`, {
      method: "POST",
      headers: { "ngrok-skip-browser-warning": "1", ...(user ? { "X-User": user } : {}) },
      body: form,
    });
    if (!res.ok) throw new Error(`transcribe ${res.status}`);
    const data = await res.json() as { transcript?: string; language_code?: string };
    return { text: (data.transcript ?? "").trim(), language: data.language_code ?? "en-IN" };
  } catch {
    // Fallback to SSR proxy if direct call fails
    const data = await ask<{ transcript?: string; language_code?: string }>("transcribe", form);
    return { text: (data.transcript ?? "").trim(), language: data.language_code ?? "en-IN" };
  }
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
