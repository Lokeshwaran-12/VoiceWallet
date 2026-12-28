import { useSyncExternalStore } from "react";
import { DEFAULT_LANGUAGE } from "./languages";
import { dayKey, timestampFor } from "./ledger";
import { nextMonth, planToTrack } from "./track";
import type { DraftEntry, Party, TrackItem, Transaction } from "./types";

const KEY = "voicewallet.v1";

// Backend sync helper — fire-and-forget, never blocks UI
function syncToBackend(path: string, method: string, body?: unknown) {
  const base = typeof import.meta !== "undefined"
    ? (import.meta.env?.VITE_API_URL ?? "http://localhost:8000")
    : "http://localhost:8000";
  fetch(`${base}${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => {});
}

export interface LedgerState {
  transactions: Transaction[];
  parties: Party[];
  tracks: TrackItem[];
  language: string;
}

const EMPTY: LedgerState = { transactions: [], parties: [], tracks: [], language: DEFAULT_LANGUAGE };

let state: LedgerState = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Partial<LedgerState>;
    state = {
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      parties: Array.isArray(parsed.parties) ? parsed.parties : [],
      tracks: Array.isArray(parsed.tracks)
        ? parsed.tracks.map((t: any) => ({ ...t, date: t?.date && typeof t.date === "string" ? t.date : dayKey(new Date()) }))
        : [],
      language: typeof parsed.language === "string" ? parsed.language : DEFAULT_LANGUAGE,
    };
  } catch {
    state = EMPTY;
  }
}

function commit(next: LedgerState) {
  state = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage can be full or blocked; the session still works from memory.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  load();
  return state;
}

export function useLedger(): LedgerState {
  return useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
}

const noop = () => () => {};
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}

function withParties(parties: Party[], names: string[], now: string): Party[] {
  const next = [...parties];
  for (const raw of names) {
    const name = raw.trim();
    if (!name) continue;
    if (next.some((p) => p.name.toLowerCase() === name.toLowerCase())) continue;
    next.unshift({ id: crypto.randomUUID(), name, created_at: now });
  }
  return next;
}

export function saveEntries(entries: DraftEntry[], language: string): number {
  load();
  const date = new Date();
  const now = date.toISOString();
  const txns: Transaction[] = entries
    .filter((e) => Number(e.amount) > 0)
    .map((e) => ({
      id: crypto.randomUUID(),
      type: e.type,
      item: e.item.trim() || e.category,
      amount: Number(e.amount),
      category: e.category,
      payment_method: e.payment_method,
      party: e.party.trim() || null,
      original_text: e.original_text,
      language,
      timestamp: timestampFor(e.date, date),
      has_bill: false,
      status: e.status,
    }));
  if (txns.length === 0) return 0;
  commit({
    ...state,
    transactions: [...txns, ...state.transactions],
    parties: withParties(
      state.parties,
      txns.map((t) => t.party ?? ""),
      now,
    ),
  });
  // Sync to backend (optional — doesn't block UI)
  const apiUrl = typeof import.meta !== "undefined"
    ? (import.meta.env?.VITE_API_URL ?? "http://localhost:8000")
    : "http://localhost:8000";
  txns.forEach((txn) => {
    fetch(`${apiUrl}/api/transactions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(txn),
    }).catch(() => { /* backend sync is optional */ });
  });
  return txns.length;
}

export function deleteTransaction(id: string): Transaction | undefined {
  load();
  const removed = state.transactions.find((t) => t.id === id);
  if (!removed) return undefined;
  commit({ ...state, transactions: state.transactions.filter((t) => t.id !== id) });
  return removed;
}

export function restoreTransaction(txn: Transaction) {
  load();
  if (state.transactions.some((t) => t.id === txn.id)) return;
  commit({ ...state, transactions: [txn, ...state.transactions] });
}

export function markPaid(id: string) {
  load();
  commit({
    ...state,
    transactions: state.transactions.map((t) => (t.id === id ? { ...t, status: "paid" } : t)),
  });
}

export function addParty(name: string, phone: string): "added" | "exists" {
  load();
  const clean = name.trim();
  if (state.parties.some((p) => p.name.toLowerCase() === clean.toLowerCase())) return "exists";
  const party: Party = {
    id: crypto.randomUUID(),
    name: clean,
    created_at: new Date().toISOString(),
    ...(phone.trim() ? { phone: phone.trim() } : {}),
  };
  commit({ ...state, parties: [party, ...state.parties] });
  syncToBackend("/api/parties", "POST", party);
  return "added";
}

export function setPartyPhone(id: string, phone: string) {
  load();
  commit({
    ...state,
    parties: state.parties.map((p) => {
      if (p.id !== id) return p;
      const { phone: _old, ...rest } = p;
      return phone.trim() ? { ...rest, phone: phone.trim() } : rest;
    }),
  });
  syncToBackend(`/api/parties/${id}`, "PUT", { phone: phone.trim() || null });
}

export function setLanguage(language: string) {
  load();
  commit({ ...state, language });
}

export function replaceLedger(transactions: Transaction[], parties: Party[], tracks: TrackItem[] = state.tracks) {
  load();
  commit({ ...state, transactions, parties, tracks });
}

/** Saves spoken plans (payments due, EMIs, goals) to Track. Returns how many were kept. */
export function savePlans(entries: DraftEntry[]): number {
  load();
  const now = new Date().toISOString();
  const items = entries
    .filter((e) => e.plan && Number(e.amount) > 0)
    .map((e) => planToTrack(e, crypto.randomUUID(), now));
  if (items.length === 0) return 0;
  commit({ ...state, tracks: [...items, ...state.tracks] });
  return items.length;
}

export function addTrack(item: Omit<TrackItem, "id" | "created_at" | "done">) {
  load();
  const full: TrackItem = { ...item, id: crypto.randomUUID(), created_at: new Date().toISOString(), done: false };
  commit({ ...state, tracks: [full, ...state.tracks] });
  syncToBackend("/api/track", "POST", full);
}

export function deleteTrack(id: string) {
  load();
  commit({ ...state, tracks: state.tracks.filter((t) => t.id !== id) });
  syncToBackend(`/api/track/${id}`, "DELETE");
}

function ledgerEntry(item: TrackItem, label: string): DraftEntry {
  const income = item.direction === "receive";
  return {
    key: item.id,
    type: income ? "income" : "expense",
    item: label,
    amount: item.amount,
    category: income ? "Income" : "Other",
    payment_method: "Cash",
    party: item.party ?? "",
    status: "paid",
    original_text: "",
    date: dayKey(new Date()),
  };
}

/** Settles a payment that was due: it leaves Track and is written into today's entries. */
export function settleTrack(id: string) {
  load();
  const item = state.tracks.find((t) => t.id === id);
  if (!item || item.done) return;
  saveEntries([ledgerEntry(item, item.title)], state.language);
  commit({ ...state, tracks: state.tracks.map((t) => (t.id === id ? { ...t, done: true } : t)) });
  syncToBackend(`/api/track/${id}/settle`, "POST");
}

/** Pays this month's instalment: records the expense and moves the EMI to next month. */
export function payEmi(id: string) {
  load();
  const item = state.tracks.find((t) => t.id === id);
  if (!item || item.done) return;
  saveEntries([ledgerEntry(item, item.title)], state.language);
  const paid = item.paid + 1;
  commit({
    ...state,
    tracks: state.tracks.map((t) =>
      t.id === id ? { ...t, paid, date: t.date ? nextMonth(t.date) : dayKey(new Date()), done: t.months > 0 && paid >= t.months } : t,
    ),
  });
  syncToBackend(`/api/track/${id}/pay-emi`, "POST");
}

/** Puts money towards a goal; the goal is done once the target is reached. */
export function addToGoal(id: string, amount: number) {
  load();
  if (!(amount > 0)) return;
  commit({
    ...state,
    tracks: state.tracks.map((t) => {
      if (t.id !== id) return t;
      const paid = Math.min(t.amount, t.paid + amount);
      return { ...t, paid, done: paid >= t.amount };
    }),
  });
  syncToBackend(`/api/track/${id}/add-to-goal`, "POST", { amount });
}
