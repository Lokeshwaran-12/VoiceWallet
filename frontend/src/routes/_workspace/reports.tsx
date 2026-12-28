import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  ChartPie,
  HandCoins,
  Lightbulb,
  MessageCircle,
  Mic,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { PageHeading } from "@/components/app/AppShell";
import { useRecorder } from "@/components/app/recorder";
import { EmptyState } from "@/components/app/TransactionRow";
import { CountUp } from "@/components/site/CountUp";
import { Kolam } from "@/components/site/Kolam";
import { useInsights } from "@/lib/ai-queries";
import { categoryLook } from "@/lib/categories";
import { inr } from "@/lib/format";
import {
  dailyChart,
  inMonth,
  insights,
  monthReport,
  type DailyPoint,
  type MonthReport,
} from "@/lib/ledger";
import { useHydrated, useLedger } from "@/lib/store";
import { btnBase, btnPrimary, card } from "@/lib/ui";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_workspace/reports")({
  head: () => ({
    meta: [
      { title: "Reports — VoiceWallet" },
      {
        name: "description",
        content: "Your month in money: what came in, what went out and where it went.",
      },
      { property: "og:title", content: "Reports — VoiceWallet" },
      {
        property: "og:description",
        content: "Your month in money: what came in, what went out and where it went.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ReportsPage,
});

const INSIGHT_ICONS: LucideIcon[] = [TrendingUp, ChartPie, HandCoins, Lightbulb];

function ReportsPage() {
  const { transactions } = useLedger();
  const hydrated = useHydrated();
  const { open } = useRecorder();
  const report = monthReport(transactions);
  const month = hydrated ? transactions.filter((t) => inMonth(t, new Date())) : [];
  const ai = useInsights(month, hydrated);

  if (!report) {
    return (
      <>
        <PageHeading eyebrow="This month" title="Reports" />
        {hydrated ? (
          <div className={card}>
            <EmptyState
              title="Your month is a blank page"
              hint="Record a few entries and your month will take shape here."
            >
              <button type="button" className={btnPrimary} onClick={() => open()}>
                <Mic className="h-4 w-4" /> Record an entry
              </button>
            </EmptyState>
          </div>
        ) : (
          <div
            className="h-96 animate-pulse rounded-3xl bg-secondary"
            aria-label="Loading report"
          />
        )}
      </>
    );
  }

  const lines = ai.data ?? insights(report);

  const share = () => {
    const name = new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" });
    const text = `VoiceWallet report, ${name}\n\nMoney in: ${inr(report.sales)}\nExpenses: ${inr(report.expenses)}\n${report.profit < 0 ? "Overspent" : "Kept"}: ${inr(report.profit)}\n\n${lines.join("\n")}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };

  return (
    <>
      <PageHeading eyebrow={report.periodLabel} title="Your month in money">
        <button
          type="button"
          onClick={share}
          className={cn(
            btnBase,
            "h-13 rounded-full bg-whatsapp px-6 text-base text-primary-foreground shadow-soft hover:-translate-y-0.5 hover:shadow-lift",
          )}
        >
          <MessageCircle className="h-5 w-5" /> Share on WhatsApp
        </button>
      </PageHeading>

      <Summary report={report} />

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <Daily points={dailyChart(transactions)} />
        <section className={cn(card, "rounded-3xl p-6 sm:p-8")}>
          <h2 className="display text-3xl">What stands out</h2>
          <p className="mt-1.5 text-sm text-muted-foreground" aria-live="polite">
            {ai.data
              ? "Written by Sarvam 105B from your entries"
              : ai.isLoading
                ? "Sarvam 105B is reading your month…"
                : "Worked out on this device"}
          </p>
          <ul key={ai.data ? "ai" : "local"} className="mt-6 space-y-5">
            {lines.map((line, i) => {
              const Icon = INSIGHT_ICONS[i % INSIGHT_ICONS.length] ?? Lightbulb;
              return (
                <motion.li
                  key={line}
                  initial={{ opacity: 0, x: 24 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{
                    delay: 0.25 + i * 0.35,
                    type: "spring",
                    stiffness: 180,
                    damping: 22,
                  }}
                  className="grid grid-cols-[auto_minmax(0,1fr)] gap-4"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-soft text-indigo">
                    <Icon className="h-5 w-5" />
                  </span>
                  <p className="self-center leading-relaxed">{line}</p>
                </motion.li>
              );
            })}
          </ul>
        </section>
      </div>

      <Categories report={report} />

      <Link
        to="/history"
        className="mt-8 inline-flex items-center gap-2 py-2 font-medium underline-offset-4 hover:underline"
      >
        See all {report.count} entries behind this report <ArrowRight className="h-4 w-4" />
      </Link>
    </>
  );
}

function Summary({ report }: { report: MonthReport }) {
  const over = report.profit < 0;
  return (
    <section className="relative grid overflow-hidden rounded-3xl bg-navy text-navy-foreground lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1.9fr)]">
      <Kolam size={7} className="absolute -bottom-28 -left-28 h-80 w-80 text-peach/12" />
      <div className="relative p-6 sm:p-9">
        <h2 className="text-navy-foreground/80">{over ? "You overspent by" : "You kept"}</h2>
        <p className={cn("display mt-2 text-6xl sm:text-7xl", over && "text-peach")}>
          <CountUp value={Math.abs(report.profit)} format={inr} />
        </p>
        <p className="mt-3 text-navy-foreground/80">
          {over
            ? "More went out than came in this month."
            : report.sales > 0
              ? `${Math.round((report.profit / report.sales) * 100)}% of everything that came in.`
              : "Nothing has come in yet this month."}
        </p>
      </div>
      <dl className="relative grid grid-cols-1 border-navy-foreground/15 max-lg:border-t sm:grid-cols-2 lg:border-l">
        <Figure
          label="Total income"
          value={report.sales}
          note={
            report.toCollect > 0
              ? `${inr(report.toCollect)} still to collect`
              : "All of it received"
          }
          bar={report.sales / Math.max(report.sales, report.expenses, 1)}
          tone="bg-income"
        />
        <Figure
          label="Total expenses"
          value={report.expenses}
          note={report.toPay > 0 ? `${inr(report.toPay)} still to pay` : "All of it paid"}
          bar={report.expenses / Math.max(report.sales, report.expenses, 1)}
          tone="bg-expense"
        />
      </dl>
    </section>
  );
}

function Figure({
  label,
  value,
  note,
  bar,
  tone,
}: {
  label: string;
  value: number;
  note: string;
  bar: number;
  tone: string;
}) {
  return (
    <div className="flex flex-col justify-end border-navy-foreground/15 p-6 max-sm:not-first:border-t sm:p-9 sm:not-first:border-l">
      <dt className="text-navy-foreground/80">{label}</dt>
      <dd className="display mt-2 text-4xl sm:text-5xl">
        <CountUp value={value} format={inr} />
      </dd>
      <dd className="mt-4 h-2 overflow-hidden rounded-full bg-navy-foreground/15">
        <motion.span
          className={cn("block h-full rounded-full", tone)}
          initial={{ width: 0 }}
          animate={{ width: `${bar * 100}%` }}
          transition={{ type: "spring", stiffness: 50, damping: 14, delay: 0.3 }}
        />
      </dd>
      <dd className="mt-3 text-sm text-navy-foreground/80">{note}</dd>
    </div>
  );
}

function Daily({ points }: { points: DailyPoint[] }) {
  const reduce = useReducedMotion();
  const max = Math.max(...points.map((d) => Math.max(d.income, d.expense)), 1);
  const bar = (value: number, day: number, tone: string, late: number) => (
    <motion.span
      initial={reduce ? false : { scaleY: 0 }}
      whileInView={{ scaleY: 1 }}
      viewport={{ once: true }}
      transition={{ type: "spring", stiffness: 170, damping: 13, delay: day * 0.022 + late }}
      style={{ height: value > 0 ? `${Math.max((value / max) * 100, 2)}%` : 0 }}
      className={cn("block min-w-0 flex-1 origin-bottom rounded-t-[3px]", tone)}
    />
  );
  return (
    <section className={cn(card, "rounded-3xl p-6 sm:p-8")}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="display text-3xl">Day by day</h2>
        <ul className="flex gap-4 text-sm text-muted-foreground">
          <li className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-income" /> Money in
          </li>
          <li className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-expense" /> Money out
          </li>
        </ul>
      </div>
      <div
        className="mt-10 flex h-64 items-end gap-[3px] border-b border-border sm:gap-1.5"
        role="img"
        aria-label="Bar chart of money in and money out for each day this month"
      >
        {points.map((d) => (
          <div
            key={d.day}
            className="group relative flex h-full min-w-0 flex-1 items-end gap-px rounded-t-md hover:bg-accent"
          >
            {bar(d.income, d.day, "bg-income", 0)}
            {bar(d.expense, d.day, "bg-expense", 0.08)}
            {(d.income > 0 || d.expense > 0) && (
              <span
                className={cn(
                  "pointer-events-none absolute -top-9 z-10 hidden rounded-lg bg-foreground px-3 py-1.5 text-xs whitespace-nowrap text-background group-hover:block",
                  d.day <= points.length / 2 ? "left-0" : "right-0",
                )}
              >
                {d.day}: +{inr(d.income)} −{inr(d.expense)}
              </span>
            )}
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-xs text-muted-foreground">
        <span>1</span>
        <span>Today, {points.length}</span>
      </div>
    </section>
  );
}

function Categories({ report }: { report: MonthReport }) {
  const reduce = useReducedMotion();
  return (
    <section className={cn(card, "mt-5 rounded-3xl p-6 sm:p-8")}>
      <h2 className="display text-3xl">Where it went</h2>
      {report.categoryBreakdown.length === 0 ? (
        <p className="mt-4 text-muted-foreground">No expenses recorded this month.</p>
      ) : (
        <ul className="mt-6 grid gap-x-12 gap-y-5 md:grid-cols-2">
          {report.categoryBreakdown.map((c, i) => {
            const pct = (c.amount / report.expenses) * 100;
            const look = categoryLook(c.category);
            return (
              <li
                key={c.category}
                className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4"
              >
                <span
                  className={cn(
                    "flex h-11 w-11 items-center justify-center rounded-2xl",
                    look.tile,
                  )}
                >
                  <look.icon className="h-5 w-5" strokeWidth={1.8} />
                </span>
                <div className="min-w-0">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-medium">{c.category}</p>
                    <p className="text-sm text-muted-foreground tabular-nums">
                      <span className="text-base font-semibold text-foreground">
                        {inr(c.amount)}
                      </span>{" "}
                      {Math.round(pct)}%
                    </p>
                  </div>
                  <div className="mt-2 h-3 overflow-hidden rounded-full bg-secondary">
                    <motion.div
                      initial={reduce ? false : { width: 0 }}
                      whileInView={{ width: `${pct}%` }}
                      viewport={{ once: true }}
                      transition={{ type: "spring", stiffness: 55, damping: 14, delay: 0.1 * i }}
                      className={cn("h-full rounded-full", look.bar)}
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
