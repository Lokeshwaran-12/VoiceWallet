import { createFileRoute } from "@tanstack/react-router";
import { Mic, Search, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRef, useState } from "react";
import { z } from "zod";
import { PageHeading } from "@/components/app/AppShell";
import { DateRange, type DayRange } from "@/components/app/DateRange";
import { useRecorder } from "@/components/app/recorder";
import { PillTabs } from "@/components/app/Tabs";
import { EmptyState, TransactionRow } from "@/components/app/TransactionRow";
import { CountUp } from "@/components/site/CountUp";
import { inr, signedInr } from "@/lib/format";
import {
  dayKey,
  filterTransactions,
  formatDateLabel,
  groupByDate,
  totals,
  type DayGroup,
  type Period,
  type TxnFilter,
} from "@/lib/ledger";
import { useHydrated, useLedger } from "@/lib/store";
import { btnPrimary, card } from "@/lib/ui";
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
      { name: "description", content: "Search and filter everything you have spent or earned." },
      { property: "og:title", content: "History — VoiceWallet" },
      {
        property: "og:description",
        content: "Search and filter everything you have spent or earned.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HistoryPage,
});

const TYPES: { key: TxnFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "income", label: "Money in" },
  { key: "expense", label: "Money out" },
  { key: "unpaid", label: "Unpaid" },
];
const PERIODS: { key: Period; label: string }[] = [
  { key: "this_month", label: "This month" },
  { key: "all_time", label: "All time" },
];

function HistoryPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { transactions } = useLedger();
  const hydrated = useHydrated();
  const { open } = useRecorder();
  const [range, setRange] = useState<DayRange>({});

  const type: TxnFilter = TYPES.find((t) => t.key === search.type)?.key ?? "all";
  const period: Period = search.period === "all_time" ? "all_time" : "this_month";
  const q = search.q ?? "";
  const ranged = Boolean(range.from);
  const list = filterTransactions(transactions, { type, period, search: q, ...range });
  const groups = groupByDate(list);
  const { received, paid } = totals(list);

  return (
    <>
      <PageHeading eyebrow="Every rupee that moved" title="History">
        {list.length > 0 && (
          <dl className="flex gap-6 sm:gap-9">
            <div>
              <dt className="text-sm text-muted-foreground">Money in</dt>
              <dd className="display mt-1 text-3xl text-income sm:text-4xl">
                <CountUp value={received} format={inr} />
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Money out</dt>
              <dd className="display mt-1 text-3xl text-expense sm:text-4xl">
                <CountUp value={paid} format={inr} />
              </dd>
            </div>
          </dl>
        )}
      </PageHeading>

      <div className="flex flex-wrap items-center gap-2.5">
        <PillTabs
          label="Entry type"
          options={TYPES}
          value={type}
          onChange={(key) =>
            navigate({
              to: ".",
              search: (prev) => ({ ...prev, type: key === "all" ? undefined : key }),
              replace: true,
            })
          }
        />
        <PillTabs
          label="Period"
          options={PERIODS}
          value={ranged ? null : period}
          onChange={(key) => {
            setRange({});
            navigate({
              to: ".",
              search: (prev) => ({ ...prev, period: key === "this_month" ? undefined : key }),
              replace: true,
            });
          }}
        />
        <SearchBox
          value={q}
          onChange={(text) =>
            navigate({
              to: ".",
              search: (prev) => ({ ...prev, q: text || undefined }),
              replace: true,
            })
          }
        />
        <DateRange value={range} onChange={setRange} entries={list} />
      </div>

      <div className="mt-8 space-y-9">
        {!hydrated ? (
          <div
            className="h-96 animate-pulse rounded-3xl bg-secondary"
            aria-label="Loading history"
          />
        ) : groups.length === 0 ? (
          <div className={card}>
            <EmptyState
              title={transactions.length === 0 ? "Your story starts here" : "Nothing found"}
              hint={
                q
                  ? "Try a different search word, or clear the filters."
                  : ranged
                    ? "No money moved on these days."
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
          groups.map((group, i) => <Day key={group.date} group={group} lead={i === 0} />)
        )}
      </div>
    </>
  );
}

function Day({ group, lead }: { group: DayGroup; lead: boolean }) {
  const [y, m, d] = group.date.split("-").map(Number);
  const date = new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
  const near = group.date === dayKey(new Date()) || formatDateLabel(group.date) === "Yesterday";
  const name = near
    ? formatDateLabel(group.date)
    : date.toLocaleDateString("en-IN", { weekday: "long" });
  const sub = date.toLocaleDateString("en-IN", { day: "numeric", month: "long" });
  return (
    <section className={cn(!lead && "lazy-paint")}>
      <div className="mb-3 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4">
        <h2 className="display text-3xl">
          {name}{" "}
          <span className="font-sans text-sm tracking-normal text-muted-foreground">{sub}</span>
        </h2>
        <span aria-hidden className="h-px bg-border" />
        <p
          className={cn(
            "font-semibold tabular-nums",
            group.net >= 0 ? "text-income" : "text-expense",
          )}
        >
          {signedInr(group.net)}
        </p>
      </div>
      <ul className={cn(card, "overflow-hidden")}>
        <AnimatePresence initial={lead}>
          {group.items.map((t, i) => (
            <TransactionRow key={t.id} transaction={t} index={i} />
          ))}
        </AnimatePresence>
      </ul>
    </section>
  );
}

/** A round search button that opens out into a field. */
function SearchBox({ value, onChange }: { value: string; onChange: (text: string) => void }) {
  const [open, setOpen] = useState(value !== "");
  const input = useRef<HTMLInputElement>(null);
  return (
    <motion.div
      initial={false}
      animate={{ width: open ? 288 : 48 }}
      transition={{ type: "spring", stiffness: 320, damping: 32 }}
      className="relative h-12 max-w-full overflow-hidden rounded-full border border-border bg-card focus-within:border-foreground"
    >
      <button
        type="button"
        aria-label={open ? "Search" : "Open search"}
        aria-expanded={open}
        onClick={() => {
          setOpen(true);
          input.current?.focus();
        }}
        className="absolute top-0 left-0 z-10 flex h-full w-[46px] items-center justify-center"
      >
        <Search className="h-4 w-4" />
      </button>
      <input
        ref={input}
        type="text"
        role="searchbox"
        aria-label="Search entries"
        tabIndex={open ? 0 : -1}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => value === "" && setOpen(false)}
        placeholder="Item, person or category"
        className={cn(
          "h-full w-full bg-transparent pr-11 pl-11 text-base outline-hidden transition-opacity",
          !open && "opacity-0",
        )}
      />
      {open && value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            onChange("");
            input.current?.focus();
          }}
          className="absolute top-1 right-1 flex h-9 w-9 items-center justify-center rounded-full hover:bg-accent"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </motion.div>
  );
}
