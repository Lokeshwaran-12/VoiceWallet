import { Transaction } from "./api";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

export interface HealthScore {
  score: number;
  label: string;
  overspending_risk: number;
  primary_concern: string;
  savings_rate: number;
  total_income: number;
  total_expense: number;
}

export interface ValidationResult {
  is_suspicious: boolean;
  suspicion_score: number;
  amount_realistic_score: number;
  type_correct: boolean;
  needs_review: boolean;
}

export async function fetchHealthScore(transactions: Transaction[]): Promise<HealthScore | null> {
  try {
    const res = await fetch(`${API_URL}/api/health-score`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transactions }),
    });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

export function getHealthColor(score: number): string {
  if (score >= 8) return "#16A34A";
  if (score >= 6) return "#2A5C3F";
  if (score >= 4) return "#D97706";
  if (score >= 2) return "#DC2626";
  return "#7F1D1D";
}

export function getHealthBg(score: number): string {
  if (score >= 8) return "#DCFCE7";
  if (score >= 6) return "#D1FAE5";
  if (score >= 4) return "#FEF3C7";
  if (score >= 2) return "#FEE2E2";
  return "#FEE2E2";
}

export function getConcernText(concern: string): string {
  const map: Record<string, string> = {
    overspending: "Expenses exceed income",
    high_single_category: "One category dominates",
    unpaid_dues: "Unpaid transactions pending",
    no_savings: "No savings this period",
    healthy: "Finances look healthy",
  };
  return map[concern] ?? concern;
}
