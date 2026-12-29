import { useSyncExternalStore } from "react";
import { sync } from "./api";
import { DEFAULT_LANGUAGE } from "./languages";
import { dayKey, timestampFor } from "./ledger";
import { nextMonth, planToTrack } from "./track";
import type { DraftEntry, Party, TrackItem, Transaction } from "./types";

const KEY_PREFIX = "voicewallet.v1";
export const USER_KEY = "voicewallet.user";

/** Returns the localStorage key for a specific user's data. */
function userKey(name: string): string {
  return `${KEY_PREFIX}.${name}`;
}

export function getUser(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(USER_KEY) || "";
}

export function setUser(name: string) {
  window.localStorage.setItem(USER_KEY, name);
}

export function clearUser() {
  // Save current state before clearing so returning user gets their data back
  const user = getUser();
  if (user && typeof window !== "undefined") {
    window.localStorage.setItem(userKey(user), JSON.stringify(state));
  }
  window.localStorage.removeItem(USER_KEY);
  // Reset in-memory state
  state = EMPTY;
  loaded = false;
  listeners.forEach((l) => l());
}

/** Switch to a different user — saves current state, loads the new user's state. */
export function switchUser(name: string) {
  // Save current user's state first
  const currentUser = getUser();
  if (currentUser && typeof window !== "undefined") {
    window.localStorage.setItem(userKey(currentUser), JSON.stringify(state));
  }
  // Switch
  setUser(name);
  // Reset so load() reads the new user's key
  state = EMPTY;
  loaded = false;
  listeners.forEach((l) => l());
}

export function loadUserData(data: {
  transactions: Transaction[];
  parties: Party[];
  tracks: TrackItem[];
  language?: string;
}) {
  const next: LedgerState = {
    transactions: (data.transactions ?? []).map((t) => ({
      ...t,
      id: t.id ?? crypto.randomUUID(),
      item: t.item ?? "",
      type: t.type ?? "expense",
      amount: Number(t.amount) || 0,
      category: t.category ?? "",
      payment_method: t.payment_method ?? "Cash",
      party: t.party ?? "",
      status: t.status ?? "paid",
      timestamp: t.timestamp ?? new Date().toISOString(),
      original_text: (t as Record<string, unknown>).original_text as string ?? t.item ?? "",
    })),
    parties: (data.parties ?? []).map((p) => ({
      id: p.id ?? crypto.randomUUID(),
      name: p.name ?? "",
      phone: p.phone ?? "",
      created_at: new Date().toISOString(),
    })),
    tracks: (data.tracks ?? []).map((t) => ({
      ...t,
      id: t.id ?? crypto.randomUUID(),
      title: t.title ?? "",
      amount: Number(t.amount) || 0,
      paid: Number(t.paid) || 0,
      date: typeof t.date === "string" && t.date ? t.date : dayKey(new Date()),
      done: t.done ?? false,
      direction: t.direction ?? "pay",
      party: t.party ?? "",
      months: Number(t.months) || 0,
    })),
    language: data.language || state.language,
  };
  commit(next);
}

export interface LedgerState {
  transactions: Transaction[];
  parties: Party[];
  tracks: TrackItem[];
  language: string;
}

const EMPTY: LedgerState = {
  transactions: [],
  parties: [],
  tracks: [],
  language: DEFAULT_LANGUAGE,
};

let state: LedgerState = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const user = getUser();
    // Only read user-specific key — never fall back to shared key for a named user
    // (the shared key fallback caused new users to inherit other users' data)
    const raw = user
      ? window.localStorage.getItem(userKey(user))
      : window.localStorage.getItem(KEY_PREFIX);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Partial<LedgerState>;
    state = {
      transactions: Array.isArray(parsed.transactions)
        ? parsed.transactions.map((t) => ({
            ...t,
            original_text: t.original_text ?? t.item ?? "",
            item: t.item ?? "",
            party: t.party ?? "",
            category: t.category ?? "",
            payment_method: t.payment_method ?? "Cash",
            status: t.status ?? "paid",
          }))
        : [],
      parties: Array.isArray(parsed.parties) ? parsed.parties : [],
      tracks: Array.isArray(parsed.tracks)
        ? parsed.tracks.map((t) => ({
            ...t,
            date: typeof t.date === "string" && t.date ? t.date : dayKey(new Date()),
          }))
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
    const user = getUser();
    const key = user ? userKey(user) : KEY_PREFIX;
    window.localStorage.setItem(key, JSON.stringify(next));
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
      party: (e.party ?? "").trim() || null,
      original_text: e.original_text,
      language,
      timestamp: timestampFor(e.date, date),
      has_bill: false,
      status: e.status ?? "paid",
    }));
  if (txns.length === 0) return 0;
  // Collect all party names from ALL entries (including plan entries) so parties page stays in sync
  const allPartyNames = entries
    .map((e) => (e.party ?? "").trim())
    .filter(Boolean);
  commit({
    ...state,
    transactions: [...txns, ...state.transactions],
    parties: withParties(state.parties, allPartyNames, now),
  });
  txns.forEach((txn) => sync("/api/transactions", "POST", txn));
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
  sync("/api/parties", "POST", party);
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
  sync(`/api/parties/${id}`, "PUT", { phone: phone.trim() || null });
}

export function setLanguage(language: string) {
  load();
  commit({ ...state, language });
}

export function replaceLedger(
  transactions: Transaction[],
  parties: Party[],
  tracks: TrackItem[] = state.tracks,
) {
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
  const full: TrackItem = {
    ...item,
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
    done: false,
  };
  commit({ ...state, tracks: [full, ...state.tracks] });
  sync("/api/track", "POST", full);
}

export function deleteTrack(id: string) {
  load();
  commit({ ...state, tracks: state.tracks.filter((t) => t.id !== id) });
  sync(`/api/track/${id}`, "DELETE");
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
  sync(`/api/track/${id}/settle`, "POST");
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
      t.id === id
        ? {
            ...t,
            paid,
            date: t.date ? nextMonth(t.date) : dayKey(new Date()),
            done: t.months > 0 && paid >= t.months,
          }
        : t,
    ),
  });
  sync(`/api/track/${id}/pay-emi`, "POST");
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
  sync(`/api/track/${id}/add-to-goal`, "POST", { amount });
}
