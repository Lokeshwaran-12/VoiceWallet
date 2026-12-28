import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertCircle, ArrowRight, Camera, Mic, Phone, Repeat, Sparkles } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { PageHeading } from "@/components/app/AppShell";
import { useRecorder } from "@/components/app/recorder";
import { useTools } from "@/components/app/tools";
import { EmptyState, TransactionRow } from "@/components/app/TransactionRow";
import { CountUp } from "@/components/site/CountUp";
import { Reveal } from "@/components/site/Reveal";
import { Waveform } from "@/components/site/Waveform";
import { inr } from "@/lib/format";
import { getLanguage } from "@/lib/languages";
import { healthScore, monthTotals, todayTransactions, totals, type HealthTone } from "@/lib/ledger";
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

const HEALTH_TONE: Record<HealthTone, { box: string; text: string }> = {
  excellent: { box: "bg-income-soft", text: "text-income" },
  good: { box: "bg-teal-soft", text: "text-teal" },
  average: { box: "bg-warn-soft", text: "text-warn" },
  low: { box: "bg-expense-soft", text: "text-expense" },
};

const PROMPTS = [
  "Paid 600 for auto and had chai for 30",
  "Received salary 45,000, spent 1,200 on groceries",
  "Sold goods to Raju for 3,500, bought stock for 1,200",
];

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

function Dashboard() {
  const { transactions, language } = useLedger();
  const hydrated = useHydrated();
  const { open } = useRecorder();
  const { scan, ask } = useTools();
  const [mode, setMode] = useState<"record" | "scan">("record");
  const [prismHealth, setPrismHealth] = useState<{ score: number; label: string; note: string; tone: HealthTone } | null>(null);
  const [upcomingEmi, setUpcomingEmi] = useState<{ title: string; amount: number; date: string; days: number }[]>([]);
  const [pendingReminders, setPendingReminders] = useState<{ party_name: string; total_amount: number; max_days_overdue: number }[]>([]);
  const scanning = mode === "scan";
  const today = todayTransactions(transactions);
  const { received, paid, net } = totals(today);
  const lang = getLanguage(language);
  const month = hydrated ? monthTotals(transactions).net : 0;
  // Use local health as fallback while Prism loads
  const localHealth = hydrated ? healthScore(transactions) : null;
  const health = prismHealth ?? localHealth;

  // Fetch health score from Sarvam Prism backend
  useEffect(() => {
    if (!hydrated || transactions.length === 0) return;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`${API_URL}/api/health-score`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ transactions }),
        });
        if (!res.ok) return;
        const data = await res.json();
        const score = data.score ?? 5;
        const label = data.label ?? "Average";
        const note = data.primary_concern === "healthy"
          ? `Saving ${data.savings_rate?.toFixed(0) ?? 0}% of income`
          : data.primary_concern === "overspending" ? "Spending exceeds income"
          : data.primary_concern === "no_savings" ? "No savings this month"
          : "Check your spending";
        const tone: HealthTone = score >= 8 ? "excellent" : score >= 6 ? "good" : score >= 4 ? "average" : "low";
        setPrismHealth({ score, label, note, tone });
      } catch { /* use local health */ }
    }, 2000);
    return () => clearTimeout(timer);
  }, [transactions.length, hydrated]);
  const tone = health ? HEALTH_TONE[health.tone] : null;
  const dateLabel = hydrated
    ? new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })
    : "Today";

  // Fetch upcoming EMIs and payment reminders
  useEffect(() => {
    if (!hydrated) return;
    // Get upcoming EMIs from track data
    const { tracks } = (() => { try { const s = localStorage.getItem("voicewallet.v1"); return s ? JSON.parse(s) : { tracks: [] }; } catch { return { tracks: [] }; } })();
    if (Array.isArray(tracks)) {
      const now = new Date();
      const upcoming = tracks
        .filter((t: any) => t.kind === "emi" && !t.done && t.date)
        .map((t: any) => {
          const d = new Date(t.date);
          const days = Math.round((d.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400000);
          return { title: t.title, amount: t.amount, date: t.date, days };
        })
        .filter((t: any) => t.days <= 10)
        .sort((a: any, b: any) => a.days - b.days)
        .slice(0, 3);
      setUpcomingEmi(upcoming);
    }
    // Get payment reminders from backend
    fetch(`${API_URL}/api/reminders/pending`)
      .then((r) => r.ok ? r.json() : null)
      .then((d) => { if (d?.reminders) setPendingReminders(d.reminders.slice(0, 3)); })
      .catch(() => {});
  }, [hydrated]);

  const loadSample = () => {
    const sample = buildSample();
    replaceLedger(sample.transactions, sample.parties, sample.tracks);
    toast.success("Example data loaded");
  };

  return (
    <>
      <PageHeading eyebrow={`Hi, Lokesh · ${dateLabel}`} title="Today's money">
        <button
          type="button"
          onClick={ask}
          className="group grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-full border border-border bg-card py-1.5 pr-5 pl-1.5 text-left shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lift"
        >
          <span className="voice-ring flex h-11 w-11 items-center justify-center rounded-full p-[3px] transition-transform duration-500 group-hover:rotate-180">
            <span className="voice-core flex h-full w-full items-center justify-center rounded-full transition-transform duration-500 group-hover:-rotate-180">
              <Sparkles className="h-4 w-4 text-indigo" />
            </span>
          </span>
          <span className="min-w-0">
            <span className="block leading-tight font-medium">Ask wallet.ai</span>
            <span className="block text-sm leading-tight text-muted-foreground">Questions about your money</span>
          </span>
        </button>
      </PageHeading>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <Reveal>
          <section className="relative flex h-full flex-col justify-between overflow-hidden rounded-3xl bg-navy p-7 text-navy-foreground sm:p-9">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={mode}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                <p className="text-sm text-navy-foreground/70">
                  {scanning ? "Read by Sarvam Document AI" : `Listening in ${lang.label}`}
                </p>
                <h2 className="display mt-3 max-w-xl text-4xl sm:text-5xl">
                  {scanning
                    ? "Snap a bill. We'll pick out every item."
                    : "Say what you spent or earned.\nWe'll track every rupee."}
                </h2>
              </motion.div>
            </AnimatePresence>

            <div className="mt-10 flex flex-wrap items-center gap-4">
              <motion.button
                layout
                type="button"
                onClick={() => (scanning ? scan() : open())}
                transition={{ type: "spring", stiffness: 380, damping: 30 }}
                className="flex h-16 items-center gap-3 overflow-hidden rounded-full bg-navy-foreground pr-7 pl-2 text-lg font-medium text-navy active:scale-95"
              >
                <motion.span
                  layout
                  className={cn(
                    "flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition-colors duration-300",
                    scanning ? "bg-amber text-amber-foreground" : "bg-peach text-navy",
                  )}
                >
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                      key={mode}
                      initial={{ scale: 0.4, rotate: -60, opacity: 0 }}
                      animate={{ scale: 1, rotate: 0, opacity: 1 }}
                      exit={{ scale: 0.4, rotate: 60, opacity: 0 }}
                      transition={{ duration: 0.16 }}
                    >
                      {scanning ? <Camera className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                    </motion.span>
                  </AnimatePresence>
                </motion.span>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={mode}
                    layout="position"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    transition={{ duration: 0.16 }}
                    className="whitespace-nowrap"
                  >
                    {scanning ? "Scan a receipt" : "Record an entry"}
                  </motion.span>
                </AnimatePresence>
              </motion.button>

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
                      mode === key ? "text-navy" : "text-navy-foreground/70 hover:text-navy-foreground",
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
              {!scanning && <Waveform bars={14} className="hidden h-10 text-navy-foreground/45 sm:flex" />}
            </div>

            <div className="mt-8 min-h-36 border-t border-navy-foreground/15 pt-5">
              <AnimatePresence mode="wait" initial={false}>
                {scanning ? (
                  <motion.div
                    key="scan"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                  >
                    <p className="text-sm text-navy-foreground/70">Works with</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {["Grocery and shop bills", "Restaurant bills", "Supplier invoices"].map((t) => (
                        <span key={t} className="rounded-full border border-navy-foreground/25 px-3.5 py-1.5 text-sm">
                          {t}
                        </span>
                      ))}
                    </div>
                    <p className="mt-3 text-sm text-navy-foreground/70">You check every item before it is saved.</p>
                  </motion.div>
                ) : (
                  <motion.div
                    key="record"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                  >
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
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </section>
        </Reveal>

        <Reveal delay={0.08}>
          <section aria-label="Money movement today" className={cn(card, "flex h-full flex-col p-7 sm:p-9")}>
            <div className="grid grid-cols-2 divide-x divide-border">
              <div className="min-w-0 pr-4 sm:pr-6">
                <p className="eyebrow">Net today</p>
                <p
                  className={cn(
                    "display mt-3 text-[clamp(2rem,7vw,3.5rem)] break-words",
                    net < 0 ? "text-expense" : "text-foreground",
                  )}
                >
                  {net < 0 ? "−" : ""}
                  <CountUp value={Math.abs(net)} format={inr} />
                </p>
              </div>
              <div className="min-w-0 pl-4 sm:pl-6">
                <p className="eyebrow">This month</p>
                <p
                  data-testid="month-total"
                  className={cn(
                    "display mt-3 text-[clamp(2rem,7vw,3.5rem)] break-words",
                    month < 0 ? "text-expense" : "text-income",
                  )}
                >
                  {month < 0 ? "−" : ""}
                  <CountUp value={Math.abs(month)} format={inr} />
                </p>
              </div>
            </div>
            <p className="mt-3 mb-6 text-muted-foreground">
              {today.length === 0
                ? "Nothing recorded yet today."
                : `${today.length} ${today.length === 1 ? "entry" : "entries"} recorded today.`}
            </p>

            <div
              aria-label="Money health score"
              className={cn(
                "mt-auto grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 rounded-2xl p-4 transition-colors duration-500",
                tone ? tone.box : "bg-muted",
              )}
            >
              <p className={cn("display text-5xl", tone ? tone.text : "text-muted-foreground")}>
                {health ? health.score : "–"}
                <span className="text-xl opacity-60">/10</span>
              </p>
              <div className="min-w-0">
                <p className="text-xs font-medium tracking-[0.12em] text-muted-foreground uppercase">
                  Health score · Sarvam Prism
                </p>
                <p className={cn("mt-0.5 font-semibold", tone ? tone.text : "text-foreground")}>
                  {health ? health.label : "Not scored yet"}
                </p>
                <p className="text-sm text-muted-foreground">
                  {health ? health.note : "Record what came in this month to see your score."}
                </p>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3">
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

      {/* EMI & Payment Reminder KPIs */}
      {(upcomingEmi.length > 0 || pendingReminders.length > 0) && (
        <Reveal delay={0.1} className="mt-8">
          <div className="grid gap-3 sm:grid-cols-2">
            {/* Upcoming EMIs */}
            {upcomingEmi.map((emi) => (
              <motion.div
                key={emi.title}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center gap-4 rounded-2xl border border-border bg-card px-5 py-4"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-lavender text-navy">
                  <Repeat className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{emi.title}</p>
                  <p className="text-sm text-muted-foreground">
                    ₹{emi.amount.toLocaleString("en-IN")} ·{" "}
                    <span className={emi.days <= 3 ? "font-semibold text-expense" : "text-muted-foreground"}>
                      {emi.days === 0 ? "Due today" : emi.days < 0 ? `${-emi.days}d overdue` : `in ${emi.days}d`}
                    </span>
                  </p>
                </div>
                <Link to="/track" className="shrink-0 text-xs font-medium text-muted-foreground hover:text-foreground">
                  View →
                </Link>
              </motion.div>
            ))}
            {/* Payment Reminders */}
            {pendingReminders.map((r) => (
              <motion.div
                key={r.party_name}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center gap-4 rounded-2xl border border-border bg-card px-5 py-4"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-expense-soft text-expense">
                  <AlertCircle className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{r.party_name} owes you</p>
                  <p className="text-sm text-muted-foreground">
                    ₹{r.total_amount.toLocaleString("en-IN")} · {r.max_days_overdue}d overdue
                  </p>
                </div>
                <Link to="/track" className="shrink-0 text-xs font-medium text-muted-foreground hover:text-foreground">
                  <Phone className="h-4 w-4" />
                </Link>
              </motion.div>
            ))}
          </div>
        </Reveal>
      )}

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
                transactions.length === 0
                  ? "Record your first expense or earning, or load example data to look around."
                  : "Tap record and say what you spent or earned."
              }
            >
              <button type="button" className={btnPrimary} onClick={() => open()}>
                <Mic className="h-4 w-4" /> Record an entry
              </button>
              {hydrated && transactions.length === 0 && (
                <button type="button" className={btnOutline} onClick={loadSample}>
                  Load example data
                </button>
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
