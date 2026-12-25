import { createFileRoute, Link } from "@tanstack/react-router";
import { HealthScoreCard } from "@/components/app/HealthScore";
import { ArrowRight, Mic } from "lucide-react";
import { AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { PageHeading } from "@/components/app/AppShell";
import { useRecorder } from "@/components/app/recorder";
import { EmptyState, TransactionRow } from "@/components/app/TransactionRow";
import { CountUp } from "@/components/site/CountUp";
import { Reveal } from "@/components/site/Reveal";
import { Waveform } from "@/components/site/Waveform";
import { inr } from "@/lib/format";
import { getLanguage } from "@/lib/languages";
import { todayTransactions, totals, filterTransactions } from "@/lib/ledger";
import { buildSample } from "@/lib/sample";
import { replaceLedger, useHydrated, useLedger } from "@/lib/store";
import { btnOutline, btnPrimary, card } from "@/lib/ui";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_workspace/dashboard")({
  head: () => ({
    meta: [
      { title: "Today — VoiceWallet" },
      { name: "description", content: "Today's money in and out, and your latest entries." },
      { property: "og:title", content: "Today — VoiceWallet" },
      { property: "og:description", content: "Today's money in and out, and your latest entries." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Dashboard,
});

const PROMPTS = [
  "Sold 12 saris to Meena for 8,400 by UPI",
  "Paid 600 for auto and 120 for tea",
  "Bought fabric from Kumar Traders for 9,800 on credit",
];

function Dashboard() {
  const { transactions, language } = useLedger();
  const hydrated = useHydrated();
  const { open } = useRecorder();
  const today = todayTransactions(transactions);
  const { received, paid, net } = totals(today);
  const otherDatesCount = transactions.length - today.length;
  const monthTxns = filterTransactions(transactions, { type: "all", period: "this_month", search: "" });
  const { net: monthNet } = totals(monthTxns);
  const lang = getLanguage(language);
  const dateLabel = hydrated
    ? new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })
    : "Today";

  const loadSample = () => {
    const sample = buildSample();
    replaceLedger(sample.transactions, sample.parties);
    toast.success("Example shop data loaded");
  };

  return (
    <>
      <PageHeading eyebrow={`Hi, Lokesh · ${dateLabel}`} title="Today's money" />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <Reveal>
          <section className="relative flex h-full flex-col justify-between overflow-hidden rounded-3xl bg-navy p-7 text-navy-foreground sm:p-9">
            <div>
              <p className="text-sm text-navy-foreground/70">Listening in {lang.label}</p>
              <h2 className="display mt-3 max-w-md text-4xl sm:text-5xl">Just say it. We'll write it down.</h2>
            </div>
            <div className="mt-10 flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() => open()}
                className="group flex h-16 items-center gap-3 rounded-full bg-navy-foreground pl-2 pr-7 text-lg font-medium text-navy transition-transform duration-200 hover:scale-[1.03] active:scale-95"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-peach text-navy">
                  <Mic className="h-5 w-5" />
                </span>
                Record an entry
              </button>
              <Waveform bars={18} className="h-10 text-navy-foreground/45" />
            </div>
            <div className="mt-8 border-t border-navy-foreground/15 pt-5">
              <p className="text-sm text-navy-foreground/70">Or start from an example</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {PROMPTS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => open(p)}
                    className="rounded-full border border-navy-foreground/25 px-3.5 py-1.5 text-left text-sm transition-colors hover:bg-navy-foreground hover:text-navy"
                  >
                    “{p}”
                  </button>
                ))}
              </div>
            </div>
          </section>
        </Reveal>

        <Reveal delay={0.08}>
          <section aria-label="Money movement today" className={cn(card, "flex h-full flex-col p-7 sm:p-9")}>
            <HealthScoreCard />

            {/* Net today + This month net — side by side with divider */}
            <div className="mt-5 flex items-stretch gap-0">
              {/* Left — Net today */}
              <div className="flex-1">
                <p className="eyebrow">Net today</p>
                <p className={cn("display mt-3 text-5xl sm:text-6xl", net < 0 ? "text-expense" : "text-foreground")}>
                  {net < 0 ? "−" : ""}
                  <CountUp value={Math.abs(net)} format={inr} />
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  {today.length === 0
                    ? "Nothing today."
                    : `${today.length} ${today.length === 1 ? "entry" : "entries"} today.`}
                </p>
              </div>

              {/* Divider */}
              <div className="mx-5 w-px self-stretch bg-border" />

              {/* Right — This month net */}
              <div className="flex-1">
                <p className="eyebrow">This month</p>
                <p className={cn("display mt-3 text-5xl sm:text-6xl", monthNet < 0 ? "text-expense" : "text-income")}>
                  {monthNet < 0 ? "−" : "+"}
                  <CountUp value={Math.abs(monthNet)} format={inr} />
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  {monthTxns.length === 0
                    ? "No entries yet."
                    : `${monthTxns.length} ${monthTxns.length === 1 ? "entry" : "entries"}.`}
                </p>
              </div>
            </div>

            <div className="mt-auto grid grid-cols-2 gap-3 pt-8">
              <div className="rounded-2xl bg-income-soft p-4">
                <p className="text-sm font-medium text-income">Money in</p>
                <p className="mt-1 text-2xl font-semibold text-income">
                  <CountUp value={received} format={inr} />
                </p>
              </div>
              <div className="rounded-2xl bg-expense-soft p-4">
                <p className="text-sm font-medium text-expense">Money out</p>
                <p className="mt-1 text-2xl font-semibold text-expense">
                  <CountUp value={paid} format={inr} />
                </p>
              </div>
            </div>
          </section>
        </Reveal>
      </div>

      <Reveal delay={0.12} className="mt-10">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="eyebrow">Recent entries</h2>
          <Link to="/history" className="inline-flex items-center gap-1 text-sm font-medium hover:underline">
            View all <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className={cn(card, "overflow-hidden")}>
          {today.length === 0 ? (
            <EmptyState
              title="No entries today"
              hint={
                otherDatesCount > 0
                  ? `${otherDatesCount} ${otherDatesCount === 1 ? "entry" : "entries"} recorded on other dates — check History to see them.`
                  : transactions.length === 0
                    ? "Record your first sale or expense, or load an example shop to look around."
                    : "Tap record and say what you sold or spent."
              }
            >
              {otherDatesCount > 0 ? (
                <Link to="/history" className={btnPrimary}>
                  View in History <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <>
                  <button type="button" className={btnPrimary} onClick={() => open()}>
                    <Mic className="h-4 w-4" /> Record an entry
                  </button>
                  {hydrated && transactions.length === 0 && (
                    <button type="button" className={btnOutline} onClick={loadSample}>
                      Load example data
                    </button>
                  )}
                </>
              )}
            </EmptyState>
          ) : (
            <ul>
              <AnimatePresence initial={false}>
                {today.slice(0, 6).map((t) => (
                  <TransactionRow key={t.id} transaction={t} />
                ))}
              </AnimatePresence>
            </ul>
          )}
        </div>
      </Reveal>
    </>
  );
}
