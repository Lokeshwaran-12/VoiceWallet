import { dayKey } from "./ledger";
import type { DraftEntry, TrackItem } from "./types";

const DAY_MS = 86_400_000;

function fromKey(key: string): Date {
  if (!key || typeof key !== "string") return new Date();
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

/** Whole days from today to a YYYY-MM-DD day; negative when it has passed. */
export function daysUntil(date: string, now = new Date()): number {
  if (!date || typeof date !== "string" || !date.includes("-")) return 0;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((fromKey(date).getTime() - today.getTime()) / DAY_MS);
}

export function dueLabel(days: number): string {
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  if (days > 1) return `In ${days} days`;
  return days === -1 ? "1 day overdue" : `${-days} days overdue`;
}

/** Same day next month; a day the next month lacks falls on its last day. */
export function nextMonth(date: string): string {
  const d = fromKey(date);
  const last = new Date(d.getFullYear(), d.getMonth() + 2, 0).getDate();
  return dayKey(new Date(d.getFullYear(), d.getMonth() + 1, Math.min(d.getDate(), last)));
}

/** What is left to pay on a loan with a known number of instalments. */
export function emiRemaining(item: TrackItem): number {
  return item.months > 0 ? Math.max(0, item.months - item.paid) * item.amount : 0;
}

/** How much to put aside each month to reach a goal by its date. */
export function goalPerMonth(item: TrackItem, now = new Date()): number {
  const left = Math.max(0, item.amount - item.paid);
  const months = Math.max(1, Math.ceil(daysUntil(item.date, now) / 30));
  return Math.ceil(left / months);
}

export function goalPercent(item: TrackItem): number {
  return item.amount > 0 ? Math.min(100, Math.round((item.paid / item.amount) * 100)) : 0;
}

export function trackSummary(items: TrackItem[], now = new Date()) {
  const open = items.filter((i) => !i.done);
  const week = open.filter(
    (i) => i.kind !== "goal" && i.direction === "pay" && daysUntil(i.date, now) <= 7,
  );
  const goals = open.filter((i) => i.kind === "goal");
  return {
    dueThisWeek: week.reduce((s, i) => s + i.amount, 0),
    dueThisWeekCount: week.length,
    emiPerMonth: open.filter((i) => i.kind === "emi").reduce((s, i) => s + i.amount, 0),
    goalSaved: goals.reduce((s, i) => s + i.paid, 0),
    goalTarget: goals.reduce((s, i) => s + i.amount, 0),
  };
}

export interface RoadStop {
  item: TrackItem;
  days: number;
  /** 0 to 1 along the road; overdue stops sit at the start. */
  at: number;
}

/** Open items that fall inside the next `span` days, soonest first. */
export function road(items: TrackItem[], now = new Date(), span = 30): RoadStop[] {
  return items
    .filter((i) => !i.done && i.date && typeof i.date === "string")
    .map((item) => ({ item, days: daysUntil(item.date, now) }))
    .filter((s) => s.days <= span)
    .sort((a, b) => a.days - b.days)
    .map((s) => ({ ...s, at: Math.max(0, s.days) / span }));
}

/** Turns a spoken plan from the recorder into something to track. */
export function planToTrack(entry: DraftEntry, id: string, createdAt: string): TrackItem {
  const kind = entry.plan ?? "due";
  const party = entry.party.trim();
  const named = entry.item.trim() && entry.item.trim() !== entry.category ? entry.item.trim() : "";
  const fallback =
    kind === "goal"
      ? "Savings goal"
      : kind === "emi"
        ? "Monthly EMI"
        : entry.type === "income"
          ? party
            ? `Collect from ${party}`
            : "Money to collect"
          : party
            ? `Pay ${party}`
            : "Payment due";
  return {
    id,
    kind,
    title: named || fallback,
    amount: Number(entry.amount),
    direction: entry.type === "income" && kind === "due" ? "receive" : "pay",
    party: party || null,
    date: entry.date || dayKey(new Date()),
    months: 0,
    paid: 0,
    done: false,
    created_at: createdAt,
  };
}
