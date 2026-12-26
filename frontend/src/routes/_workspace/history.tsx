import { createFileRoute } from "@tanstack/react-router";
import { CalendarDays, Mic, Search, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { z } from "zod";
import { PageHeading } from "@/components/app/AppShell";
import { useRecorder } from "@/components/app/recorder";
import { EmptyState, TransactionRow } from "@/components/app/TransactionRow";
import { Input } from "@/components/ui/input";
import { inr, signedInr } from "@/lib/format";
import { byNewest, formatDateLabel, groupByDate, totals, type Period, type TxnFilter } from "@/lib/ledger";
import { useLedger } from "@/lib/store";
import { btnPrimary, card, chipOff, chipOn } from "@/lib/ui";
import { cn } from "@/lib/utils";
import type { Transaction } from "@/lib/types";

export const Route = createFileRoute("/_workspace/history")({
  validateSearch: z.object({
    type: z.string().optional(),
    period: z.string().optional(),
    q: z.string().optional(),
  }),
  head: () => ({
    meta: [
      { title: "History — VoiceWallet" },
      { name: "description", content: "Search and filter everything you have spent or earned." },
      { property: "og:title", content: "History — VoiceWallet" },
      { property: "og:description", content: "Search and filter everything you have spent or earned." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HistoryPage,
});

const TABS: { key: TxnFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "income", label: "Money in" },
  { key: "expense", label: "Money out" },
  { key: "unpaid", label: "Unpaid" },
];

function HistoryPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { transactions } = useLedger();
  const { open } = useRecorder();
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [showDateFilter, setShowDateFilter] = useState(false);

  const type: TxnFilter = TABS.find((t) => t.key === search.type)?.key ?? "all";
  const period: Period = search.period === "all_time" ? "all_time" : "this_month";
  const q = search.q ?? "";

  // Filter by date range if set
  const baseList = (() => {
    let txns: Transaction[] = byNewest(transactions);
    if (type === "income") txns = txns.filter((t) => t.type === "income");
    else if (type === "expense") txns = txns.filter((t) => t.type === "expense");
    else if (type === "unpaid") txns = txns.filter((t) => t.status === "unpaid");
    if (period === "this_month") {
      const now = new Date();
      txns = txns.filter((t) => {
        const d = new Date(t.timestamp);
        return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
      });
    }
    if (q) {
      const lower = q.toLowerCase();
      txns = txns.filter((t) =>
        [t.item, t.category, t.party ?? "", t.payment_method, t.original_text].some((f) => f.toLowerCase().includes(lower))
      );
    }
    if (dateFrom) txns = txns.filter((t) => t.timestamp.split("T")[0]! >= dateFrom);
    if (dateTo) txns = txns.filter((t) => t.timestamp.split("T")[0]! <= dateTo);
    return txns;
  })();

  const list = baseList;
  const groups = groupByDate(list);
  const { received, paid } = totals(list);

  return (
    <>
      <PageHeading eyebrow={`${list.length} ${list.length === 1 ? "entry" : "entries"}`} title="History" />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Search entries"
            value={q}
            onChange={(e) =>
              navigate({
                to: ".",
                search: (prev) => ({ ...prev, q: e.target.value || undefined }),
                replace: true,
              })
            }
            placeholder="Search item, party or category"
            className="h-12 rounded-xl bg-card pl-11 text-base"
          />
        </div>
        <div className="inline-flex w-fit rounded-xl border border-border bg-card p-1" role="group" aria-label="Period">
          {(["this_month", "all_time"] as const).map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={period === p}
              onClick={() =>
                navigate({
                  to: ".",
                  search: (prev) => ({ ...prev, period: p === "this_month" ? undefined : p }),
                  replace: true,
                })
              }
              className={cn(
                "h-10 rounded-lg px-4 text-sm font-medium transition-colors",
                period === p ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {p === "this_month" ? "This month" : "All time"}
            </button>
          ))}
        </div>
      </div>

      {/* Date range calculator */}
      <div className="mt-4">
        <button
          type="button"
          onClick={() => setShowDateFilter(!showDateFilter)}
          className={cn(
            "inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium transition-colors",
            (dateFrom || dateTo) ? "border-foreground bg-foreground text-background" : "border-border bg-card text-muted-foreground hover:border-foreground"
          )}
        >
          <CalendarDays className="h-4 w-4" />
          {dateFrom || dateTo ? `${dateFrom || "Start"} → ${dateTo || "End"}` : "Filter by date"}
          {(dateFrom || dateTo) && (
            <X className="h-3.5 w-3.5" onClick={(e) => { e.stopPropagation(); setDateFrom(""); setDateTo(""); }} />
          )}
        </button>

        {showDateFilter && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-4"
          >
            <label className="text-sm font-medium text-muted-foreground">
              From
              <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)}
                className="ml-2 rounded-lg border border-input bg-background px-3 py-1.5 text-sm text-foreground" />
            </label>
            <label className="text-sm font-medium text-muted-foreground">
              To
              <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)}
                className="ml-2 rounded-lg border border-input bg-background px-3 py-1.5 text-sm text-foreground" />
            </label>
            {list.length > 0 && (dateFrom || dateTo) && (
              <div className="ml-auto rounded-xl bg-muted px-4 py-2 text-sm">
                <span className="font-semibold">{list.length} entries</span>
                {" · "}
                <span className="text-income">+{inr(totals(list).received)}</span>
                {" · "}
                <span className="text-expense">−{inr(totals(list).paid)}</span>
              </div>
            )}
          </motion.div>
        )}
      </div>

      <div className="mt-4 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Entry type">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            aria-pressed={type === tab.key}
            onClick={() =>
              navigate({
                to: ".",
                search: (prev) => ({ ...prev, type: tab.key === "all" ? undefined : tab.key }),
                replace: true,
              })
            }
            className={type === tab.key ? chipOn : chipOff}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {list.length > 0 && (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:max-w-md">
          <div className="rounded-2xl bg-income-soft px-5 py-4">
            <p className="text-sm font-medium text-income">Money in</p>
            <p className="text-2xl font-semibold text-income">+{inr(received)}</p>
          </div>
          <div className="rounded-2xl bg-expense-soft px-5 py-4">
            <p className="text-sm font-medium text-expense">Money out</p>
            <p className="text-2xl font-semibold text-expense">−{inr(paid)}</p>
          </div>
        </div>
      )}

      <div className="mt-8 space-y-7">
        {groups.length === 0 ? (
          <div className={card}>
            <EmptyState
              title="No entries found"
              hint={
                q
                  ? "Try a different search word, or clear the filters."
                  : period === "this_month" && transactions.length > 0
                    ? "Nothing matches this month. Switch to All time to see older entries."
                    : "Record what you spent or earned and it will appear here."
              }
            >
              <button type="button" className={btnPrimary} onClick={() => open()}>
                <Mic className="h-4 w-4" /> Record an entry
              </button>
            </EmptyState>
          </div>
        ) : (
          groups.map((group) => (
            <section key={group.date}>
              <div className="mb-2 flex items-center justify-between px-1">
                <h2 className="eyebrow">{formatDateLabel(group.date)}</h2>
                <p className={cn("text-sm font-semibold", group.net >= 0 ? "text-income" : "text-expense")}>
                  {signedInr(group.net)}
                </p>
              </div>
              <ul className={cn(card, "overflow-hidden")}>
                <AnimatePresence initial={false}>
                  {group.items.map((t) => (
                    <TransactionRow key={t.id} transaction={t} />
                  ))}
                </AnimatePresence>
              </ul>
            </section>
          ))
        )}
      </div>
    </>
  );
}
