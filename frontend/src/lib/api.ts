import { SERVER_URL } from "./server-address";
import { getUser } from "./store";

const RECHECK_MS = 5_000; // re-check every 5 seconds so stale false doesn't block for 30s
const BASE_HEADERS = { "ngrok-skip-browser-warning": "1" };

function remembered(check: () => Promise<boolean>) {
  let last: { at: number; result: Promise<boolean> } | null = null;
  return () => {
    if (typeof window === "undefined") return Promise.resolve(false);
    const now = Date.now();
    if (!last || now - last.at > RECHECK_MS) last = { at: now, result: check().catch(() => false) };
    return last.result;
  };
}

/** Whether Sarvam and Gemini answer right now. The result is kept for half a minute. */
export const serverReady = remembered(async () => {
  const res = await fetch("/api/voicewallet/status");
  return res.ok && ((await res.json()) as { up?: boolean }).up === true;
});

/** Whether this browser may talk to the owner's server directly, for syncing and calls. */
export const directReady = remembered(async () => {
  try {
    const res = await fetch(`${SERVER_URL}/`, {
      headers: BASE_HEADERS,
      signal: AbortSignal.timeout(4000),
    });
    return res.ok;
  } catch { return false; }
});

type Action = "transcribe" | "extract" | "scan-receipt" | "health-score" | "ask" | "ask-voice";

/** Voice, receipts, scoring and questions: work that keeps nothing on the server. */
export async function ask<T>(action: Action, body: FormData | object): Promise<T> {
  if (!(await serverReady())) throw new Error("The VoiceWallet server is not reachable.");
  const res = await fetch(`/api/voicewallet/${action}`, {
    method: "POST",
    ...(body instanceof FormData
      ? { body }
      : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  if (!res.ok) throw new Error(`${action} answered ${res.status}`);
  return (await res.json()) as T;
}

type Method = "GET" | "POST" | "PUT" | "DELETE";

/** Calls that touch the owner's stored ledger or place a phone call. */
export async function direct<T>(path: string, method: Method, body?: unknown): Promise<T> {
  if (!(await directReady())) throw new Error("The VoiceWallet server is not reachable.");
  const user = getUser();
  const userHeader = user ? { "X-User": user } : {};
  const headers = { ...BASE_HEADERS, ...userHeader };
  const res = await fetch(`${SERVER_URL}${path}`, {
    method,
    ...(body === undefined
      ? { headers }
      : { headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) }),
  });
  if (!res.ok) throw new Error(`${path} answered ${res.status}`);
  return (await res.json()) as T;
}

/** Copies a change to the server when it can. Never blocks or fails the app. */
export function sync(path: string, method: Exclude<Method, "GET">, body?: unknown) {
  direct(path, method, body).catch(() => {
    // The entry is already safe on this device.
  });
}
