"use client";
import { useEffect, useRef, useState } from "react";
import { useLedger } from "@/lib/store";
import { fetchHealthScore, getHealthColor, getHealthBg, getConcernText, type HealthScore } from "@/lib/prism";
import { ShieldCheck } from "lucide-react";

// Cache: store last result, count it was computed for, and timestamp
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes
let cachedScore: HealthScore | null = null;
let cachedCount = -1;
let cachedAt = 0;

export function HealthScoreCard() {
  const { transactions } = useLedger();
  const [health, setHealth] = useState<HealthScore | null>(cachedScore);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (transactions.length === 0) return;

    // Use cache if count unchanged AND within TTL
    const cacheValid = cachedScore &&
      transactions.length === cachedCount &&
      (Date.now() - cachedAt) < CACHE_TTL;
    if (cacheValid) {
      setHealth(cachedScore);
      return;
    }

    // Debounce — wait 2s after last change before calling Prism
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      const result = await fetchHealthScore(transactions);
      if (result) {
        cachedScore = result;
        cachedCount = transactions.length;
        cachedAt = Date.now();
        setHealth(result);
      } else {
        // Prism failed — show neutral fallback so card doesn't disappear
        setHealth({
          score: 5.0,
          label: "Analysing",
          overspending_risk: 0,
          primary_concern: "healthy",
          savings_rate: 0,
          total_income: 0,
          total_expense: 0,
        });
      }
      setLoading(false);
    }, 2000);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [transactions.length]);

  if (transactions.length === 0) return null;

  if (loading && !health) {
    return (
      <div
        style={{
          backgroundColor: "#F3F4F6",
          borderRadius: 10,
          padding: "12px 14px",
          border: "1px solid #E5E7EB",
          display: "flex",
          alignItems: "center",
          gap: 10,
        }}
      >
        <div style={{ width: 40, height: 40, borderRadius: "50%", backgroundColor: "#E5E7EB" }} />
        <div>
          <div style={{ width: 80, height: 10, backgroundColor: "#E5E7EB", borderRadius: 4, marginBottom: 6 }} />
          <div style={{ width: 120, height: 8, backgroundColor: "#E5E7EB", borderRadius: 4 }} />
        </div>
      </div>
    );
  }

  if (!health) return null;

  const color = getHealthColor(health.score);
  const bg = getHealthBg(health.score);

  return (
    <div
      style={{
        backgroundColor: bg,
        borderRadius: 10,
        padding: "12px 14px",
        border: `1px solid ${color}25`,
        display: "flex",
        alignItems: "center",
        gap: 12,
      }}
    >
      <div
        style={{
          width: 52,
          height: 52,
          borderRadius: "50%",
          backgroundColor: bg,
          border: `2px solid ${color}30`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <span style={{ fontSize: 16, fontWeight: 800, color, lineHeight: 1 }}>
          {health.score.toFixed(1)}
        </span>
        <span style={{ fontSize: 8, color, fontWeight: 600, letterSpacing: 0.3 }}>/ 10</span>
      </div>

      <div style={{ flex: 1 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <ShieldCheck size={13} color={color} />
          <span style={{ fontSize: 13, fontWeight: 700, color }}>
            {health.label} Financial Health
          </span>
        </div>
        <p style={{ fontSize: 11, color: "#6B7280", marginTop: 2 }}>
          {getConcernText(health.primary_concern)}
        </p>
        {health.savings_rate > 0 && (
          <p style={{ fontSize: 11, color: "#9CA3AF", marginTop: 1 }}>
            Saving {health.savings_rate.toFixed(0)}% of income
          </p>
        )}
      </div>

      {health.overspending_risk > 0.5 && (
        <div style={{ backgroundColor: "#FEE2E2", borderRadius: 8, padding: "4px 8px", flexShrink: 0 }}>
          <p style={{ fontSize: 10, fontWeight: 700, color: "#DC2626" }}>At Risk</p>
        </div>
      )}
    </div>
  );
}
