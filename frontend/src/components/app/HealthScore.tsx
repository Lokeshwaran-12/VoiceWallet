"use client";
import { useEffect, useState } from "react";
import { useLedger } from "@/lib/store";
import { fetchHealthScore, getHealthColor, getHealthBg, getConcernText, type HealthScore } from "@/lib/prism";
import { ShieldCheck } from "lucide-react";

export function HealthScoreCard() {
  const { transactions } = useLedger();
  const [health, setHealth] = useState<HealthScore | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (transactions.length === 0) return;
    setLoading(true);
    fetchHealthScore(transactions)
      .then(setHealth)
      .finally(() => setLoading(false));
  }, [transactions.length]);

  if (transactions.length === 0) return null;

  if (loading) {
    return (
      <div
        style={{
          backgroundColor: "#FFFFFF",
          borderRadius: 12,
          padding: "14px 16px",
          border: "1px solid #E5E7EB",
          display: "flex",
          alignItems: "center",
          gap: 10,
        }}
      >
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: "50%",
            backgroundColor: "#F3F4F6",
            animation: "pulse 1.5s infinite",
          }}
        />
        <div>
          <div style={{ width: 80, height: 10, backgroundColor: "#F3F4F6", borderRadius: 4, marginBottom: 6 }} />
          <div style={{ width: 120, height: 8, backgroundColor: "#F3F4F6", borderRadius: 4 }} />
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
        backgroundColor: "#FFFFFF",
        borderRadius: 12,
        padding: "14px 16px",
        border: "1px solid #E5E7EB",
        display: "flex",
        alignItems: "center",
        gap: 12,
      }}
    >
      {/* Score Circle */}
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

      {/* Info */}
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

      {/* Risk indicator */}
      {health.overspending_risk > 0.5 && (
        <div
          style={{
            backgroundColor: "#FEE2E2",
            borderRadius: 8,
            padding: "4px 8px",
            flexShrink: 0,
          }}
        >
          <p style={{ fontSize: 10, fontWeight: 700, color: "#DC2626" }}>At Risk</p>
        </div>
      )}
    </div>
  );
}
