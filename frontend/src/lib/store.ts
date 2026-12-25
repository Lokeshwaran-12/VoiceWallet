import { useSyncExternalStore } from "react";
import { DEFAULT_LANGUAGE } from "./languages";
import type { DraftEntry, Party, Transaction } from "./types";

const KEY = "voicewallet.v1";

export interface LedgerState {
  transactions: Transaction[];
  parties: Party[];
  language: string;
}

const EMPTY: LedgerState = { transactions: [], parties: [], language: DEFAULT_LANGUAGE };

let state: LedgerState = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

const LANG_KEY = "voicewallet_lang";

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    // Read dedicated language key as fallback (persists even before first transaction)
    const savedLang = window.localStorage.getItem(LANG_KEY) ?? DEFAULT_LANGUAGE;
    if (!raw) {
      state = { ...EMPTY, language: savedLang };
      return;
    }
    const parsed = JSON.parse(raw) as Partial<LedgerState>;
    state = {
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      parties: Array.isArray(parsed.parties) ? parsed.parties : [],
      language: typeof parsed.language === "string" ? parsed.language : savedLang,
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
  const now = new Date().toISOString();
  const txns: Transaction[] = entries
    .filter((e) => Number(e.amount) > 0)
    .map((e) => ({
      id: crypto.randomUUID(),
      type: e.type,
      item: e.item.trim() || (e.type === "income" ? "Sale" : e.category),
      amount: Number(e.amount),
      category: e.category,
      payment_method: e.payment_method,
      party: e.party.trim() || null,
      original_text: e.original_text,
      language,
      timestamp: e.resolved_timestamp ?? now,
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
}

export function setLanguage(language: string) {
  load();
  // Save to dedicated key for instant persistence even before any transactions exist
  try { window.localStorage.setItem(LANG_KEY, language); } catch {}
  commit({ ...state, language });
}

export function replaceLedger(transactions: Transaction[], parties: Party[]) {
  load();
  commit({ ...state, transactions, parties });
}
