import { Phone, PhoneOff, PhoneMissed, AlertCircle, RefreshCw } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { direct } from "@/lib/api";
import { inr } from "@/lib/format";
import { card } from "@/lib/ui";
import { cn } from "@/lib/utils";

interface CallEntry {
  party_name: string;
  phone?: string;
  total_amount?: number;
  call_id?: string;
  result: "paid" | "pending" | "no_answer" | "dispute" | "failed" | "initiated";
  call_status?: string;
  debtor_response?: string;
  promise_date?: string;
  called_at: string;
}

interface CallSummary {
  total_calls: number;
  paid: number;
  pending: number;
  no_answer: number;
  disputed: number;
}

const OUTCOME = {
  paid: { label: "Paid", bg: "bg-income-soft text-income", Icon: Phone },
  pending: { label: "Promised", bg: "bg-warn-soft text-warn", Icon: Phone },
  no_answer: { label: "No answer", bg: "bg-secondary text-muted-foreground", Icon: PhoneMissed },
  dispute: { label: "Dispute", bg: "bg-expense-soft text-expense", Icon: AlertCircle },
  failed: { label: "Failed", bg: "bg-secondary text-muted-foreground", Icon: PhoneOff },
  initiated: { label: "Initiated", bg: "bg-indigo-soft text-indigo", Icon: Phone },
} as const;

function outcomeOf(entry: CallEntry) {
  const key = (entry.result ?? "failed") as keyof typeof OUTCOME;
  return OUTCOME[key] ?? OUTCOME.failed;
}

function relativeTime(iso: string): string {
  try {
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  } catch {
    return "";
  }
}

export function CallLog() {
  const [log, setLog] = useState<CallEntry[]>([]);
  const [summary, setSummary] = useState<CallSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [histData, sumData] = await Promise.all([
        direct<{ history?: CallEntry[]; log?: CallEntry[] }>("/api/reminders/history", "GET"),
        direct<CallSummary>("/api/reminders/summary", "GET"),
      ]);
      setLog((histData.history ?? histData.log ?? []).slice().reverse());
      setSummary(sumData);
    } catch {
      setError("Could not load call history. Make sure the backend is running.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  if (loading) {
    return (
      <div className={cn(card, "p-6")}>
        <div className="h-5 w-32 animate-pulse rounded bg-secondary" />
        <div className="mt-4 space-y-3">
          {[1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-2xl bg-secondary" />)}
        </div>
      </div>
    );
  }

  return (
    <div className={cn(card, "p-6 space-y-4")}>
      <div className="flex items-center justify-between">
        <p className="font-semibold text-lg">Call History</p>
        <button
          type="button"
          onClick={() => void load()}
          className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
        >
          <RefreshCw className="h-4 w-4" />
        </button>
      </div>

      {error && <p className="text-sm text-expense">{error}</p>}

      {summary && summary.total_calls > 0 && (
        <div className="grid grid-cols-4 gap-2 rounded-2xl bg-secondary p-4">
          {[
            { label: "Total", value: summary.total_calls, tone: "text-foreground" },
            { label: "Paid", value: summary.paid, tone: "text-income" },
            { label: "No ans", value: summary.no_answer, tone: "text-muted-foreground" },
            { label: "Dispute", value: summary.disputed, tone: "text-expense" },
          ].map((s) => (
            <div key={s.label} className="text-center">
              <p className={cn("text-2xl font-semibold", s.tone)}>{s.value}</p>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </div>
          ))}
        </div>
      )}

      {log.length === 0 ? (
        <div className="py-8 text-center text-muted-foreground">
          <PhoneOff className="mx-auto mb-2 h-8 w-8 opacity-30" />
          <p className="text-sm">No calls placed yet.</p>
          <p className="text-xs mt-1">Go to a party with unpaid dues and tap "Call now".</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {log.map((entry, i) => {
            const o = outcomeOf(entry);
            return (
              <motion.li
                key={`${entry.party_name}-${entry.called_at}-${i}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border bg-card p-4"
              >
                <span className={cn("flex h-9 w-9 items-center justify-center rounded-full", o.bg)}>
                  <o.Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate font-medium">{entry.party_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {entry.total_amount ? `${inr(entry.total_amount)} · ` : ""}
                    {entry.promise_date ? `Promised ${entry.promise_date} · ` : ""}
                    {relativeTime(entry.called_at)}
                  </p>
                </div>
                <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", o.bg)}>
                  {o.label}
                </span>
              </motion.li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
