import { createFileRoute } from "@tanstack/react-router";
import { Mic, Search } from "lucide-react";
import { AnimatePresence } from "motion/react";
import { z } from "zod";
import { PageHeading } from "@/components/app/AppShell";
import { useRecorder } from "@/components/app/recorder";
import { EmptyState, TransactionRow } from "@/components/app/TransactionRow";
import { Input } from "@/components/ui/input";
import { inr, signedInr } from "@/lib/format";
import { filterTransactions, formatDateLabel, groupByDate, totals, type Period, type TxnFilter } from "@/lib/ledger";
import { useLedger } from "@/lib/store";
import { btnPrimary, card, chipOff, chipOn } from "@/lib/ui";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_workspace/history")({
  validateSearch: z.object({
    type: z.string().optional(),
    period: z.string().optional(),
    q: z.string().optional(),
  }),
  head: () => ({
    meta: [
      { title: "History — VoiceWallet" },
      { name: "description", content: "Search and filter every sale and expense you have recorded." },
      { property: "og:title", content: "History — VoiceWallet" },
      { property: "og:description", content: "Search and filter every sale and expense you have recorded." },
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

  const type: TxnFilter = TABS.find((t) => t.key === search.type)?.key ?? "all";
  const period: Period = search.period === "all_time" ? "all_time" : "this_month";
  const q = search.q ?? "";

  const list = filterTransactions(transactions, { type, period, search: q });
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
                    : "Record a sale or expense and it will appear here."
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
