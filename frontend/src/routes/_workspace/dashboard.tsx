import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Camera, Mic, Repeat, Sparkles } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeading } from "@/components/app/AppShell";
import { HealthGauge } from "@/components/app/HealthGauge";
import { useRecorder } from "@/components/app/recorder";
import { ReminderCard } from "@/components/app/Reminders";
import { useTools } from "@/components/app/tools";
import { EmptyState, TransactionRow } from "@/components/app/TransactionRow";
import { CountUp } from "@/components/site/CountUp";
import { Kolam } from "@/components/site/Kolam";
import { Reveal } from "@/components/site/Reveal";
import { Waveform } from "@/components/site/Waveform";
import { usePrismHealth } from "@/lib/ai-queries";
import { inr } from "@/lib/format";
import { getLanguage, greeting } from "@/lib/languages";
import { healthScore, monthTotals, owedReminders, todayTransactions, totals } from "@/lib/ledger";
import { buildSample } from "@/lib/sample";
import { replaceLedger, useHydrated, useLedger } from "@/lib/store";
import { daysUntil, dueLabel } from "@/lib/track";
import type { TrackItem } from "@/lib/types";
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
  "Paid 600 for auto and had chai for 30",
  "Received salary 45,000, spent 1,200 on groceries",
  "Bike loan EMI 4,200 every month on the 5th",
];
const EMI_WINDOW = 10;

function Dashboard() {
  const { transactions, tracks, parties, language } = useLedger();
  const hydrated = useHydrated();
  const { open } = useRecorder();
  const { ask } = useTools();
  const today = todayTransactions(transactions);
  const { received, paid, net } = totals(today);
  const month = hydrated ? monthTotals(transactions).net : 0;
  const prism = usePrismHealth(transactions, hydrated);
  const health = prism.data ?? (hydrated ? healthScore(transactions) : null);
  const emis = hydrated
    ? tracks
        .filter((t) => t.kind === "emi" && !t.done && daysUntil(t.date) <= EMI_WINDOW)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 3)
    : [];
  const owed = hydrated ? owedReminders(parties, transactions).slice(0, 3) : [];
  const dateLabel = hydrated
    ? new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })
    : "Today";

  const loadSample = () => {
    const sample = buildSample();
    replaceLedger(sample.transactions, sample.parties, sample.tracks);
    toast.success("Example data loaded");
  };

  return (
    <>
      <PageHeading eyebrow={`${greeting(language)} · ${dateLabel}`} title="Today's money">
        <button
          type="button"
          onClick={ask}
          className="group grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-full border border-border bg-card py-1.5 pr-5 pl-1.5 text-left shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lift"
        >
          <span className="voice-ring flex h-11 w-11 items-center justify-center rounded-full p-[3px]">
            <span className="voice-core flex h-full w-full items-center justify-center rounded-full">
              <Sparkles className="h-4 w-4 text-indigo transition-transform duration-500 group-hover:rotate-180" />
            </span>
          </span>
          <span className="min-w-0">
            <span className="block leading-tight font-medium">Ask wallet.ai</span>
            <span className="block text-sm leading-tight text-muted-foreground">
              Hear where your money went
            </span>
          </span>
        </button>
      </PageHeading>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <Reveal>
          <VoiceCard language={getLanguage(language).label} />
        </Reveal>

        <Reveal delay={0.08}>
          <section
            aria-label="Money movement"
            className={cn(
              card,
              "flex h-full flex-col justify-between gap-6 rounded-3xl p-6 sm:p-8",
            )}
          >
            <div className="grid grid-cols-2 items-end gap-4">
              <div className="min-w-0">
                <h2 className="text-sm font-medium text-muted-foreground">Net today</h2>
                <Net value={net} className="mt-2 text-[clamp(2.4rem,6vw,5rem)]" />
              </div>
              <div className="min-w-0 border-l border-border pl-4 sm:pl-6">
                <h2 className="text-sm font-medium text-muted-foreground">This month</h2>
                <Net
                  value={month}
                  testId="month-total"
                  className="mt-2 text-[clamp(1.9rem,4.4vw,3rem)]"
                />
              </div>
            </div>

            <div>
              <Flow received={received} paid={paid} />
              <p className="mt-3 text-sm text-muted-foreground">
                {today.length === 0
                  ? "Nothing recorded yet today."
                  : `${today.length} ${today.length === 1 ? "entry" : "entries"} recorded today.`}
              </p>
            </div>

            <div className="border-t border-border pt-6">
              <HealthGauge
                health={health}
                source={prism.data ? "Scored by Sarvam Prism" : "Scored on this device"}
              />
            </div>
          </section>
        </Reveal>
      </div>

      {(emis.length > 0 || owed.length > 0) && (
        <section aria-labelledby="attention" className="mt-10">
          <h2 id="attention" className="display text-3xl">
            Needs your attention
          </h2>
          <ul
            className={cn(
              "mt-4 grid gap-3 md:grid-cols-2",
              emis.length + owed.length === 3 && "xl:grid-cols-3",
            )}
          >
            {emis.map((t, i) => (
              <EmiCard key={t.id} item={t} index={i} />
            ))}
            {owed.map((r, i) => (
              <ReminderCard key={r.name} reminder={r} index={emis.length + i} />
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="recent" className="mt-10">
        <div className="mb-4 flex items-end justify-between gap-4">
          <h2 id="recent" className="display text-3xl">
            Today's entries
          </h2>
          <Link
            to="/history"
            className="inline-flex items-center gap-1 py-1 text-sm font-medium hover:underline"
          >
            See all history <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className={cn(card, "overflow-hidden rounded-3xl")}>
          {!hydrated ? (
            <div className="h-72 animate-pulse bg-secondary/60" aria-label="Loading entries" />
          ) : today.length === 0 ? (
            <EmptyState
              title={
                transactions.length === 0
                  ? "Your first rupee starts here"
                  : "A fresh page for today"
              }
              hint={
                transactions.length === 0
                  ? "Say one thing you spent or earned. Even a 10 rupee chai counts."
                  : "Say what you spent or earned and it lands here."
              }
            >
              <button type="button" className={btnPrimary} onClick={() => open()}>
                <Mic className="h-4 w-4" /> Record an entry
              </button>
              {transactions.length === 0 && (
                <button type="button" className={btnOutline} onClick={loadSample}>
                  Load example data
                </button>
              )}
            </EmptyState>
          ) : (
            <ul>
              <AnimatePresence>
                {today.slice(0, 6).map((t, i) => (
                  <TransactionRow key={t.id} transaction={t} index={i} />
                ))}
              </AnimatePresence>
            </ul>
          )}
        </div>
      </section>
    </>
  );
}

function Net({ value, className, testId }: { value: number; className: string; testId?: string }) {
  return (
    <p
      {...(testId ? { "data-testid": testId } : {})}
      className={cn(
        "display whitespace-nowrap",
        value < 0 ? "text-expense" : "text-income",
        className,
      )}
    >
      {value < 0 ? "−" : ""}
      <CountUp value={Math.abs(value)} format={inr} />
    </p>
  );
}

/** Money in against money out, as one bar split in two. */
function Flow({ received, paid }: { received: number; paid: number }) {
  const all = received + paid;
  const share = all > 0 ? Math.min(92, Math.max(8, (received / all) * 100)) : 50;
  return (
    <div>
      <div className="flex justify-between gap-4 text-sm">
        <p>
          <span className="font-medium text-income">Money in</span>{" "}
          <span className="font-semibold tabular-nums">{inr(received)}</span>
        </p>
        <p className="text-right">
          <span className="font-medium text-expense">Money out</span>{" "}
          <span className="font-semibold tabular-nums">{inr(paid)}</span>
        </p>
      </div>
      <div aria-hidden className={cn("mt-2 flex h-3 gap-1", all === 0 && "opacity-25")}>
        <motion.span
          className="rounded-full bg-income"
          initial={{ width: "50%" }}
          animate={{ width: `${share}%` }}
          transition={{ type: "spring", stiffness: 60, damping: 14, delay: 0.3 }}
        />
        <span className="flex-1 rounded-full bg-expense" />
      </div>
    </div>
  );
}

function EmiCard({ item, index }: { item: TrackItem; index: number }) {
  const days = daysUntil(item.date);
  const gone = Math.min(EMI_WINDOW, Math.max(0, EMI_WINDOW - days));
  const close = days <= 3;
  return (
    <motion.li
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 220, damping: 22, delay: 0.08 * index }}
      className={cn(card, "p-4 sm:p-5")}
    >
      <Link
        to="/track"
        className="block focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-ring"
      >
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-soft text-indigo">
            <Repeat className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm text-muted-foreground">{item.title}</p>
            <p className="display text-3xl text-indigo">{inr(item.amount)}</p>
          </div>
          <p className={cn("text-sm font-semibold", close ? "text-expense" : "text-foreground")}>
            {dueLabel(days)}
          </p>
        </div>
        <div role="img" aria-label={dueLabel(days)} className="mt-4 grid grid-cols-10 gap-1">
          {Array.from({ length: EMI_WINDOW }, (_, i) => (
            <span key={i} className="h-2 overflow-hidden rounded-full bg-indigo-soft">
              {i < gone && (
                <motion.span
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ delay: 0.3 + i * 0.06, duration: 0.2 }}
                  className={cn("block h-full origin-left", close ? "bg-expense" : "bg-indigo")}
                />
              )}
            </span>
          ))}
        </div>
      </Link>
    </motion.li>
  );
}

function VoiceCard({ language }: { language: string }) {
  const { open } = useRecorder();
  const { scan } = useTools();
  const [mode, setMode] = useState<"record" | "scan">("record");
  const scanning = mode === "scan";
  return (
    <section className="relative flex h-full min-h-[31rem] flex-col justify-between overflow-hidden rounded-3xl bg-navy p-6 text-navy-foreground sm:p-9">
      <Kolam size={7} className="absolute -top-24 -right-24 h-80 w-80 text-peach/30" />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={mode}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
          className="relative"
        >
          <p className="inline-flex items-center gap-2 text-sm text-navy-foreground/80">
            <span aria-hidden className="h-2 w-2 animate-pulse rounded-full bg-peach" />
            {scanning ? "Read by Sarvam Document AI" : `Ready to hear ${language}`}
          </p>
          <h2 className="display mt-3 max-w-md text-5xl sm:text-6xl">
            {scanning ? "Snap a bill. We read every item." : "Say it. It's written down."}
          </h2>
        </motion.div>
      </AnimatePresence>

      <div aria-hidden className="relative my-6 flex h-24 items-center overflow-hidden text-peach">
        {scanning ? (
          <div className="relative h-full w-24 rounded-md bg-navy-foreground/90 p-3">
            {[80, 100, 60, 90, 45].map((w, i) => (
              <span
                key={i}
                className="mb-2 block h-1.5 rounded-full bg-navy/30"
                style={{ width: `${w}%` }}
              />
            ))}
            <span className="absolute inset-x-0 h-0.5 animate-scan bg-amber shadow-[0_0_14px_3px_var(--amber)]" />
          </div>
        ) : (
          <div className="flex w-full items-center justify-between gap-3">
            <Waveform bars={24} slow className="h-20 w-full justify-between" />
            <Waveform bars={20} slow className="hidden h-20 w-full justify-between sm:flex" />
          </div>
        )}
      </div>

      <div className="relative">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => (scanning ? scan() : open())}
            className="group relative flex h-16 items-center gap-3 rounded-full bg-navy-foreground pr-7 pl-2 text-lg font-medium text-navy transition-transform hover:-translate-y-0.5 active:scale-95"
          >
            <span className="relative flex h-12 w-12 items-center justify-center">
              {!scanning && (
                <span aria-hidden className="absolute inset-0 animate-ring rounded-full bg-peach" />
              )}
              <span
                className={cn(
                  "relative flex h-12 w-12 items-center justify-center rounded-full transition-colors duration-300",
                  scanning ? "bg-amber text-amber-foreground" : "bg-peach text-navy",
                )}
              >
                {scanning ? <Camera className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              </span>
            </span>
            {scanning ? "Scan a receipt" : "Record an entry"}
          </button>
          <div
            role="group"
            aria-label="How to add an entry"
            className="inline-flex rounded-full border border-navy-foreground/20 bg-navy-foreground/10 p-1"
          >
            {(
              [
                ["record", "Record by voice", Mic],
                ["scan", "Scan a receipt instead", Camera],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                aria-label={label}
                aria-pressed={mode === key}
                onClick={() => setMode(key)}
                className={cn(
                  "relative flex h-11 w-12 items-center justify-center rounded-full transition-colors duration-200",
                  mode === key ? "text-navy" : "text-navy-foreground/80 hover:text-navy-foreground",
                )}
              >
                {mode === key && (
                  <motion.span
                    layoutId="entry-mode"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-navy-foreground"
                  />
                )}
                <Icon className="relative h-5 w-5" />
              </button>
            ))}
          </div>
        </div>
        <div className="mt-6 border-t border-navy-foreground/15 pt-4">
          {scanning ? (
            <p className="text-navy-foreground/80">
              Grocery bills, restaurant bills and supplier invoices. You check every item before it
              is saved.
            </p>
          ) : (
            <>
              <p className="text-sm text-navy-foreground/75">Or try one of these</p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {PROMPTS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => open(p)}
                    className="rounded-full border border-navy-foreground/25 px-3.5 py-2 text-left text-sm transition-colors hover:bg-navy-foreground hover:text-navy"
                  >
                    “{p}”
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
