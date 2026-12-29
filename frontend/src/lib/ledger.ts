import type { Party, Transaction } from "./types";

export type TxnFilter = "all" | "income" | "expense" | "unpaid";
export type Period = "this_month" | "all_time";

export function dayKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

function sum(txns: Transaction[], pick: (t: Transaction) => boolean): number {
  return txns.reduce((s, t) => (pick(t) ? s + t.amount : s), 0);
}

export function byNewest(txns: Transaction[]): Transaction[] {
  return [...txns].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

export function todayTransactions(txns: Transaction[], now = new Date()): Transaction[] {
  const key = dayKey(now);
  return byNewest(txns.filter((t) => dayKey(new Date(t.timestamp)) === key));
}

export function totals(txns: Transaction[]) {
  // Only count income that is actually received (not unpaid/pending)
  const received = sum(txns, (t) => t.type === "income" && t.status !== "unpaid");
  const paid = sum(txns, (t) => t.type === "expense" && t.status !== "unpaid");
  return { received, paid, net: received - paid };
}

export function inMonth(t: Transaction, now: Date): boolean {
  const d = new Date(t.timestamp);
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
}

export function filterTransactions(
  txns: Transaction[],
  opts: { type: TxnFilter; period: Period; search: string; from?: string; to?: string },
  now = new Date(),
): Transaction[] {
  const q = opts.search.trim().toLowerCase();
  const ranged = Boolean(opts.from || opts.to);
  return byNewest(
    txns.filter((t) => {
      // Chosen dates replace the month filter, so a range can reach into earlier months.
      if (ranged) {
        const day = dayKey(new Date(t.timestamp));
        if (opts.from && day < opts.from) return false;
        if (opts.to && day > opts.to) return false;
      } else if (opts.period === "this_month" && !inMonth(t, now)) return false;
      if (opts.type === "unpaid" && t.status !== "unpaid") return false;
      if ((opts.type === "income" || opts.type === "expense") && t.type !== opts.type) return false;
      if (!q) return true;
      return [t.item, t.category, t.party ?? "", t.payment_method, t.original_text].some((f) =>
        f.toLowerCase().includes(q),
      );
    }),
  );
}

export function monthTotals(txns: Transaction[], now = new Date()) {
  return totals(txns.filter((t) => inMonth(t, now)));
}

/** Timestamp for an entry dated on a given local day: now for today, midday for any other day. */
export function timestampFor(date: string, now = new Date()): string {
  if (date === dayKey(now) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return now.toISOString();
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1, 12).toISOString();
}

export type HealthTone = "excellent" | "good" | "average" | "low";
export interface HealthScore {
  score: number;
  label: "Excellent" | "Good" | "Average" | "Needs attention";
  tone: HealthTone;
  note: string;
}

/**
 * Money health for the month, out of 10. Saving nothing scores 5; every 10% of
 * income kept adds a point and every 10% overspent takes one away.
 */
export function healthScore(txns: Transaction[], now = new Date()): HealthScore | null {
  const month = txns.filter((t) => inMonth(t, now));
  const { received, paid } = totals(month);
  if (received <= 0) return null;
  const rate = (received - paid) / received;
  const score = Math.round(Math.min(10, Math.max(0, 5 + rate * 10)) * 10) / 10;
  const cats = new Map<string, number>();
  for (const t of month)
    if (t.type === "expense") cats.set(t.category, (cats.get(t.category) ?? 0) + t.amount);
  const top = [...cats.entries()].sort((a, b) => b[1] - a[1])[0];
  const topShare = top && paid > 0 ? Math.round((top[1] / paid) * 100) : 0;
  const note =
    rate < 0
      ? "Spending is ahead of what came in this month"
      : top && topShare >= 50
        ? `${top[0]} is ${topShare}% of your spending`
        : `You are keeping ${Math.round(rate * 100)}% of what came in`;
  if (score >= 8) return { score, label: "Excellent", tone: "excellent", note };
  if (score >= 6) return { score, label: "Good", tone: "good", note };
  if (score >= 4) return { score, label: "Average", tone: "average", note };
  return { score, label: "Needs attention", tone: "low", note };
}

export interface DayGroup {
  date: string;
  items: Transaction[];
  net: number;
}

export function groupByDate(txns: Transaction[]): DayGroup[] {
  const map = new Map<string, Transaction[]>();
  for (const t of byNewest(txns)) {
    const key = dayKey(new Date(t.timestamp));
    const list = map.get(key);
    if (list) list.push(t);
    else map.set(key, [t]);
  }
  return [...map.entries()].map(([date, items]) => ({ date, items, net: totals(items).net }));
}

export function formatDateLabel(key: string, now = new Date()): string {
  if (key === dayKey(now)) return "Today";
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  if (key === dayKey(y)) return "Yesterday";
  const [yy, mm, dd] = key.split("-").map(Number);
  return new Date(yy ?? 1970, (mm ?? 1) - 1, dd ?? 1).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export interface PartySummary extends Party {
  to_collect: number;
  to_pay: number;
  total_sales: number;
  total_expenses: number;
  last_active: string;
  count: number;
}

function sameParty(a: string | null, b: string): boolean {
  return (a ?? "").trim().toLowerCase() === b.trim().toLowerCase();
}

export function partyTransactions(txns: Transaction[], name: string): Transaction[] {
  return byNewest(txns.filter((t) => sameParty(t.party, name)));
}

export function enrichParties(parties: Party[], txns: Transaction[]): PartySummary[] {
  return parties
    .map((party) => {
      const mine = partyTransactions(txns, party.name);
      return {
        ...party,
        to_collect: sum(mine, (t) => t.type === "income" && t.status === "unpaid"),
        to_pay: sum(mine, (t) => t.type === "expense" && t.status === "unpaid"),
        total_sales: sum(mine, (t) => t.type === "income"),
        total_expenses: sum(mine, (t) => t.type === "expense"),
        last_active: mine[0]?.timestamp ?? party.created_at,
        count: mine.length,
      };
    })
    .sort((a, b) => b.last_active.localeCompare(a.last_active));
}

export interface MonthReport {
  periodLabel: string;
  sales: number;
  received: number;
  expenses: number;
  paidOut: number;
  toCollect: number;
  toPay: number;
  profit: number;
  count: number;
  categoryBreakdown: { category: string; amount: number }[];
  topCategory: string | null;
}

export function monthReport(txns: Transaction[], now = new Date()): MonthReport | null {
  const month = txns.filter((t) => inMonth(t, now));
  if (month.length === 0) return null;
  const sales = sum(month, (t) => t.type === "income");
  const expenses = sum(month, (t) => t.type === "expense");
  const toCollect = sum(month, (t) => t.type === "income" && t.status === "unpaid");
  const toPay = sum(month, (t) => t.type === "expense" && t.status === "unpaid");
  const cats = new Map<string, number>();
  for (const t of month) {
    if (t.type === "expense") cats.set(t.category, (cats.get(t.category) ?? 0) + t.amount);
  }
  const categoryBreakdown = [...cats.entries()]
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);
  const monthName = now.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  return {
    periodLabel: `1 – ${now.getDate()} ${monthName}`,
    sales,
    received: sales - toCollect,
    expenses,
    paidOut: expenses - toPay,
    toCollect,
    toPay,
    profit: sales - expenses,
    count: month.length,
    categoryBreakdown,
    topCategory: categoryBreakdown[0]?.category ?? null,
  };
}

export interface DailyPoint {
  day: number;
  income: number;
  expense: number;
}

export function dailyChart(txns: Transaction[], now = new Date()): DailyPoint[] {
  const points: DailyPoint[] = Array.from({ length: now.getDate() }, (_, i) => ({
    day: i + 1,
    income: 0,
    expense: 0,
  }));
  for (const t of txns) {
    if (!inMonth(t, now)) continue;
    const point = points[new Date(t.timestamp).getDate() - 1];
    if (!point) continue;
    if (t.type === "income") point.income += t.amount;
    else point.expense += t.amount;
  }
  return points;
}

const rupees = (n: number) => `₹${Math.round(Math.abs(n)).toLocaleString("en-IN")}`;

export function insights(report: MonthReport): string[] {
  const lines: string[] = [];
  lines.push(
    report.profit >= 0
      ? `You are ${rupees(report.profit)} ahead this month — ${rupees(report.sales)} came in against ${rupees(report.expenses)} spent.`
      : `You have spent ${rupees(report.profit)} more than came in this month.`,
  );
  if (report.topCategory && report.expenses > 0) {
    const top = report.categoryBreakdown[0];
    const pct = top ? Math.round((top.amount / report.expenses) * 100) : 0;
    lines.push(
      `${report.topCategory} is where most of your money goes, at ${pct}% of everything spent.`,
    );
  }
  if (report.toCollect > 0 || report.toPay > 0) {
    lines.push(
      `${rupees(report.toCollect)} is still to be collected and ${rupees(report.toPay)} is still to be paid.`,
    );
  } else {
    lines.push(`All ${report.count} entries this month are settled. Nothing is pending.`);
  }
  return lines;
}

export interface Reminder {
  name: string;
  phone?: string;
  amount: number;
  /** Whole days since the oldest entry this person has not settled. */
  days: number;
}

/** Money still owed after this many days counts as overdue. */
export const OVERDUE_DAYS = 7;

/** People who still owe money, the longest wait first. */
export function owedReminders(parties: Party[], txns: Transaction[], now = new Date()): Reminder[] {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return parties
    .flatMap((party) => {
      const open = partyTransactions(txns, party.name).filter(
        (t) => t.type === "income" && t.status === "unpaid",
      );
      const oldest = open[open.length - 1];
      if (!oldest) return [];
      const d = new Date(oldest.timestamp);
      const since = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
      return [
        {
          name: party.name,
          ...(party.phone ? { phone: party.phone } : {}),
          amount: open.reduce((s, t) => s + t.amount, 0),
          days: Math.max(0, Math.round((today - since) / 86_400_000)),
        },
      ];
    })
    .sort((a, b) => b.days - a.days);
}
