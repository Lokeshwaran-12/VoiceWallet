import { useQuery } from "@tanstack/react-query";
import { ask, direct } from "./api";
import { inr } from "./format";
import { healthScore, monthReport, type HealthScore } from "./ledger";
import type { Transaction } from "./types";

/** Changes whenever an entry is added, removed, settled or corrected. */
const signature = (txns: Transaction[]) =>
  txns.map((t) => `${t.id}${t.amount}${t.status}`).join("|");

const once = { retry: false, staleTime: Infinity, refetchOnWindowFocus: false } as const;

interface PrismAnswer {
  score?: number;
  primary_concern?: string;
  savings_rate?: number;
}

/** The month's health score from Sarvam Prism. */
export function usePrismHealth(txns: Transaction[], enabled: boolean) {
  return useQuery({
    queryKey: ["prism-health", signature(txns)],
    enabled: enabled && txns.length > 0,
    ...once,
    queryFn: async (): Promise<HealthScore> => {
      const data = await ask<PrismAnswer>("health-score", { transactions: txns });
      if (typeof data.score !== "number") throw new Error("No score");
      const { score } = data;
      const note =
        data.primary_concern === "healthy"
          ? `You are saving ${Math.round(data.savings_rate ?? 0)}% of what came in`
          : data.primary_concern === "overspending"
            ? "Spending is ahead of what came in"
            : data.primary_concern === "no_savings"
              ? "No savings this month"
              : (healthScore(txns)?.note ?? "Check your spending");
      if (score >= 8) return { score, label: "Excellent", tone: "excellent", note };
      if (score >= 6) return { score, label: "Good", tone: "good", note };
      if (score >= 4) return { score, label: "Average", tone: "average", note };
      return { score, label: "Needs attention", tone: "low", note };
    },
  });
}

const figures = (text: string) =>
  (text.match(/₹\s?\d[\d,]*|\d+\s?%/g) ?? []).map((m) => m.replace(/[\s,]/g, ""));

/** Keeps only lines whose rupee and percent figures were actually given, so a made-up sum never shows. */
export function trustedLines(answer: string, facts: string): string[] {
  const known = new Set(figures(facts));
  return answer
    .split("\n")
    .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim())
    .filter((l) => l !== "" && figures(l).every((n) => known.has(n)))
    .slice(0, 4);
}

/** Three short observations about the month, written by Sarvam 105B from these entries. */
export function useInsights(month: Transaction[], enabled: boolean) {
  return useQuery({
    queryKey: ["insights", signature(month)],
    enabled: enabled && month.length >= 3,
    ...once,
    queryFn: async (): Promise<string[]> => {
      const report = monthReport(month);
      if (!report) throw new Error("No entries");
      const facts = [
        `Money in ${inr(report.sales)}`,
        `Money out ${inr(report.expenses)}`,
        `${report.profit < 0 ? "Overspent by" : "Kept"} ${inr(report.profit)}`,
        `Still to collect ${inr(report.toCollect)}`,
        `Still to pay ${inr(report.toPay)}`,
        ...report.categoryBreakdown.map(
          (c) =>
            `${c.category} ${inr(c.amount)}, ${Math.round((c.amount / report.expenses) * 100)}% of spending`,
        ),
      ].join("; ");
      const data = await ask<{ answer?: string }>("ask", {
        question: `These are my exact totals this month: ${facts}. Use only these figures and never add them up yourself. Write exactly 3 short, useful insights about where my money goes, each under 18 words, each on its own line, no numbering, no greeting.`,
        transactions: month,
        language_code: "en-IN",
        conversation_history: [],
      });
      const lines = trustedLines(data.answer ?? "", facts);
      if (lines.length < 2) throw new Error("No insights");
      return lines;
    },
  });
}

/** Whether calls can go out in the owner's own cloned voice. */
export function useVoiceClone() {
  return useQuery({
    queryKey: ["voice-clone"],
    ...once,
    queryFn: async () =>
      (await direct<{ ready?: boolean }>("/api/voice-clone/status", "GET")).ready === true,
  });
}
