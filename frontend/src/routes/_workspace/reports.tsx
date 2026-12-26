import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Mic, Share2 } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { PageHeading } from "@/components/app/AppShell";
import { useRecorder } from "@/components/app/recorder";
import { EmptyState } from "@/components/app/TransactionRow";
import { CountUp } from "@/components/site/CountUp";
import { Reveal } from "@/components/site/Reveal";
import { inr } from "@/lib/format";
import { dailyChart, insights, monthReport } from "@/lib/ledger";
import { useLedger } from "@/lib/store";
import { btnOutline, btnPrimary, card } from "@/lib/ui";
import { cn } from "@/lib/utils";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

export const Route = createFileRoute("/_workspace/reports")({
  head: () => ({
    meta: [
      { title: "Reports — VoiceWallet" },
      { name: "description", content: "Your month in money: what came in, what went out and where it went." },
      { property: "og:title", content: "Reports — VoiceWallet" },
      { property: "og:description", content: "Your month in money: what came in, what went out and where it went." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ReportsPage,
});

function ReportsPage() {
  const { transactions } = useLedger();
  const { open } = useRecorder();
  const reduce = useReducedMotion();
  const localReport = monthReport(transactions);
  const [backendInsights, setBackendInsights] = useState<string[] | null>(null);

  // Fetch AI insights from backend (Sarvam 105B via agent)
  useEffect(() => {
    if (!transactions.length) return;
    fetch(`${API_URL}/api/reports/insights`)
      .then((r) => r.ok ? r.json() : null)
      .then((d) => { if (d?.insights?.length) setBackendInsights(d.insights); })
      .catch(() => {});
  }, [transactions.length]);

  const report = localReport;

  if (!report) {
    return (
      <>
        <PageHeading eyebrow="This month" title="Reports" />
        <div className={card}>
          <EmptyState title="No data this month" hint="Record a few entries and your month will take shape here.">
            <button type="button" className={btnPrimary} onClick={() => open()}>
              <Mic className="h-4 w-4" /> Record an entry
            </button>
          </EmptyState>
        </div>
      </>
    );
  }

  // Use backend AI insights if available, else fall back to local
  const lines = backendInsights ?? insights(report);
  const chart = dailyChart(transactions);
  const max = Math.max(...chart.map((d) => Math.max(d.income, d.expense)), 1);
  const today = chart.length;

  const share = () => {
    const month = new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" });
    const text = `VoiceWallet report — ${month}\n\nMoney in: ${inr(report.sales)}\nExpenses: ${inr(report.expenses)}\nProfit: ${report.profit < 0 ? "-" : ""}${inr(report.profit)}\n\n${lines.join("\n")}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };

  const cards = [
    { label: "Money in", value: report.sales, sub: "Everything you earned or sold", tone: "text-income" },
    { label: "Money received", value: report.received, sub: `${inr(report.toCollect)} still to collect`, tone: "text-foreground" },
    { label: "Expenses", value: report.expenses, sub: "Everything you spent", tone: "text-expense" },
    { label: "Money paid", value: report.paidOut, sub: `${inr(report.toPay)} still to pay`, tone: "text-foreground" },
    {
      label: "Biggest cost",
      value: report.categoryBreakdown[0]?.amount ?? 0,
      sub: report.topCategory ? `Spent on ${report.topCategory}` : "No expenses yet",
      tone: "text-warn",
    },
    { label: "Entries", value: report.count, sub: "Recorded this month", tone: "text-foreground", plain: true },
  ];

  return (
    <>
      <PageHeading eyebrow={report.periodLabel} title="Your month in money">
        <button type="button" className={btnOutline} onClick={share}>
          <Share2 className="h-4 w-4" /> Share on WhatsApp
        </button>
      </PageHeading>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <Reveal>
          <section className="flex h-full flex-col rounded-3xl bg-navy p-7 text-navy-foreground sm:p-9">
            <p className="text-sm text-navy-foreground/70">Estimated profit</p>
            <p className={cn("display mt-3 text-6xl sm:text-7xl", report.profit < 0 && "text-peach")}>
              {report.profit < 0 ? "−" : ""}
              <CountUp value={Math.abs(report.profit)} format={inr} />
            </p>
            <ul className="mt-8 space-y-4 border-t border-navy-foreground/15 pt-6">
              {lines.map((line, i) => (
                <li key={i} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
                  <span
                    className={cn(
                      "mt-2 h-2 w-2 rounded-full",
                      i === 0 ? "bg-peach" : i === 1 ? "bg-sky" : "bg-lavender",
                    )}
                  />
                  <p className="leading-relaxed text-navy-foreground/90">{line}</p>
                </li>
              ))}
            </ul>
            <Link
              to="/history"
              className="mt-auto inline-flex items-center gap-2 pt-8 text-sm font-medium underline-offset-4 hover:underline"
            >
              See every entry <ArrowRight className="h-4 w-4" />
            </Link>
          </section>
        </Reveal>

        <div className="grid grid-cols-2 gap-4">
          {cards.map((c, i) => (
            <Reveal key={c.label} delay={0.05 * i}>
              <div className={cn(card, "h-full p-5")}>
                <p className="text-sm text-muted-foreground">{c.label}</p>
                <p className={cn("mt-2 text-2xl font-semibold sm:text-3xl", c.tone)}>
                  {c.plain ? <CountUp value={c.value} /> : <CountUp value={c.value} format={inr} />}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">{c.sub}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Reveal>
          <section className={cn(card, "h-full p-6 sm:p-8")}>
            <h2 className="eyebrow">Money in each day</h2>
            <div className="mt-6 flex h-64 items-end gap-[3px]" role="img" aria-label="Bar chart of money in for each day this month">
              {chart.map((d) => (
                <div key={d.day} className="group relative flex h-full min-w-0 flex-1 flex-col justify-end">
                  <motion.div
                    initial={reduce ? false : { scaleY: 0 }}
                    whileInView={{ scaleY: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.6, delay: d.day * 0.015, ease: [0.2, 0.7, 0.2, 1] }}
                    style={{ height: `${Math.max((d.income / max) * 100, 1.5)}%` }}
                    className={cn(
                      "origin-bottom rounded-t-sm transition-colors",
                      d.day === today ? "bg-foreground" : "bg-income/35 group-hover:bg-income",
                    )}
                  />
                  <span className="pointer-events-none absolute -top-7 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-xs text-background group-hover:block">
                    {d.day}: {inr(d.income)}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-3 flex justify-between text-xs text-muted-foreground">
              <span>1</span>
              <span>Today · {today}</span>
            </div>
          </section>
        </Reveal>

        <Reveal delay={0.08}>
          <section className={cn(card, "h-full p-6 sm:p-8")}>
            <h2 className="eyebrow">Expenses by category</h2>
            {report.categoryBreakdown.length === 0 ? (
              <p className="mt-6 text-muted-foreground">No expenses recorded this month.</p>
            ) : (
              <ul className="mt-6 space-y-5">
                {report.categoryBreakdown.map((c, i) => {
                  const pct = (c.amount / report.expenses) * 100;
                  return (
                    <li key={c.category}>
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="font-medium">{c.category}</p>
                        <p className="text-sm text-muted-foreground">
                          <span className="font-semibold text-foreground">{inr(c.amount)}</span> · {Math.round(pct)}%
                        </p>
                      </div>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                        <motion.div
                          initial={reduce ? false : { width: 0 }}
                          whileInView={{ width: `${pct}%` }}
                          viewport={{ once: true }}
                          transition={{ duration: 0.8, delay: 0.08 * i, ease: [0.2, 0.7, 0.2, 1] }}
                          style={reduce ? { width: `${pct}%` } : {}}
                          className="h-full rounded-full bg-foreground"
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </Reveal>
      </div>
    </>
  );
}
