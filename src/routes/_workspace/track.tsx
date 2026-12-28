import { createFileRoute } from "@tanstack/react-router";
import { ArrowDownLeft, ArrowUpRight, Check, Mic, Phone, Plus, Repeat, Target, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
import { PageHeading } from "@/components/app/AppShell";
import { useRecorder } from "@/components/app/recorder";
import { EmptyState } from "@/components/app/TransactionRow";
import { CountUp } from "@/components/site/CountUp";
import { Reveal } from "@/components/site/Reveal";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { compactInr, inr } from "@/lib/format";
import { dayKey } from "@/lib/ledger";
import { buildSample } from "@/lib/sample";
import { addToGoal, addTrack, deleteTrack, payEmi, replaceLedger, settleTrack, useHydrated, useLedger } from "@/lib/store";
import { daysUntil, dueLabel, emiRemaining, goalPerMonth, goalPercent, road, trackSummary } from "@/lib/track";
import type { TrackItem, TrackKind } from "@/lib/types";
import { btnOutline, btnPrimary, card, chipOff, chipOn } from "@/lib/ui";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_workspace/track")({
  head: () => ({
    meta: [
      { title: "Track — VoiceWallet" },
      { name: "description", content: "Payments coming up, monthly EMIs and savings goals, laid out on the road ahead." },
      { property: "og:title", content: "Track — VoiceWallet" },
      { property: "og:description", content: "Payments coming up, monthly EMIs and savings goals, laid out on the road ahead." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TrackPage,
  errorComponent: ({ error }) => (
    <div style={{ padding: 32, fontFamily: "monospace", whiteSpace: "pre-wrap", wordBreak: "break-all" }}>
      <h2 style={{ color: "red", marginBottom: 16 }}>Track page error:</h2>
      <pre style={{ background: "#fee", padding: 16, borderRadius: 8, fontSize: 13 }}>
        {error instanceof Error ? `${error.name}: ${error.message}\n\n${error.stack}` : String(error)}
      </pre>
    </div>
  ),
});

const SPAN = 30;
const SAY = [
  "I will pay Raju 5,000 on Dec 31",
  "Bike loan EMI 4,200 every month on the 5th",
  "I want to save 50,000 for a bike by June 30",
];

const shortDate = (key: string | undefined) => {
  if (!key || typeof key !== "string") return "—";
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};
const dateParts = (key: string | undefined) => {
  if (!key || typeof key !== "string") return { day: "", month: "" };
  const [day = "", month = ""] = shortDate(key).split(" ");
  return { day, month };
};

function stopTone(item: TrackItem) {
  if (item.kind === "goal") return "bg-amber text-amber-foreground";
  if (item.kind === "emi") return "bg-lavender text-navy";
  return item.direction === "receive" ? "bg-income text-primary-foreground" : "bg-peach text-navy";
}

function TrackPage() {
  const { tracks, transactions, parties } = useLedger();
  const hydrated = useHydrated();
  const { open } = useRecorder();
  const [adding, setAdding] = useState<TrackKind | null>(null);
  const [reminders, setReminders] = useState<{ party_name: string; total_amount: number; max_days_overdue: number; phone: string; transaction_ids: string[] }[]>([]);
  const [triggeringCall, setTriggeringCall] = useState<string | null>(null);
  const [cloneReady, setCloneReady] = useState(false);

  useEffect(() => {
    // Fetch unpaid dues from backend
    fetch(`${API_URL}/api/reminders/pending`)
      .then((r) => r.ok ? r.json() : null)
      .then((d) => { if (d?.reminders) setReminders(d.reminders); })
      .catch(() => {});
    // Check voice clone status
    fetch(`${API_URL}/api/voice-clone/status`)
      .then((r) => r.ok ? r.json() : null)
      .then((d) => { if (d?.ready) setCloneReady(true); })
      .catch(() => {});
  }, []);

  const triggerCall = async (partyName: string, phone: string) => {
    setTriggeringCall(partyName);
    try {
      const res = await fetch(`${API_URL}/api/reminder/trigger`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ party_name: partyName, phone }),
      });
      const data = await res.json();
      if (data.status === "initiated" || data.call_id) {
        toast.success(`Calling ${partyName}…`);
      } else if (data.status === "setup_required") {
        toast.error("Voice Agent not fully configured yet.");
      } else {
        toast.error(data.message || "Call could not be placed.");
      }
    } catch {
      toast.error("Could not reach backend.");
    } finally {
      setTriggeringCall(null);
    }
  };

  const live = tracks.filter((t) => !t.done);
  const dues = live.filter((t) => t.kind === "due" && t.date).sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
  const emis = live.filter((t) => t.kind === "emi" && t.date).sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
  const goals = live.filter((t) => t.kind === "goal");
  const done = tracks.filter((t) => t.done);
  const summary = trackSummary(tracks);
  const stops = hydrated ? road(tracks, new Date(), SPAN) : [];
  const next = stops[0];
  const biggest = Math.max(1, ...stops.map((s) => s.item.amount));

  const loadSample = () => {
    const sample = buildSample();
    if (transactions.length === 0) replaceLedger(sample.transactions, sample.parties, sample.tracks);
    else replaceLedger(transactions, parties, sample.tracks);
    toast.success("Example plans loaded");
  };

  return (
    <>
      <PageHeading eyebrow="Money ahead" title="Track">
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btnOutline} onClick={() => open(SAY[0])}>
            <Mic className="h-4 w-4" /> Say it
          </button>
          <button type="button" className={btnPrimary} onClick={() => setAdding("due")}>
            <Plus className="h-4 w-4" /> Add to Track
          </button>
        </div>
      </PageHeading>

      <Reveal>
        <section aria-label="The next 30 days" className="overflow-hidden rounded-3xl bg-navy text-navy-foreground">
          <div className="grid gap-6 p-7 sm:p-9 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
            <div className="min-w-0">
              <p className="text-sm text-navy-foreground/70">The road ahead · next {SPAN} days</p>
              <h2 className="display mt-3 text-4xl sm:text-5xl">
                {next
                  ? `${next.item.title}, ${dueLabel(next.days).toLowerCase()}.`
                  : "Nothing coming up. Tell us what's ahead."}
              </h2>
            </div>
            <dl className="grid grid-cols-3 gap-5 text-left lg:text-right">
              {[
                ["To pay this week", summary.dueThisWeek],
                ["EMIs a month", summary.emiPerMonth],
                ["Saved for goals", summary.goalSaved],
              ].map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dd className="display text-2xl sm:text-3xl">
                    <CountUp value={Number(value)} format={compactInr} />
                  </dd>
                  <dt className="mt-1 text-xs text-navy-foreground/65">{label}</dt>
                </div>
              ))}
            </dl>
          </div>

          <div className="overflow-x-auto pb-6">
            <div className="relative mx-9 h-60 min-w-[640px] sm:mx-14">
              <div aria-hidden className="absolute inset-x-0 top-1/2 border-t-2 border-dashed border-navy-foreground/25" />
              {hydrated &&
                [0, 7, 14, 21, 28].map((d) => (
                  <div
                    key={d}
                    aria-hidden
                    className="absolute top-1/2 -translate-x-1/2"
                    style={{ left: `${(d / SPAN) * 100}%` }}
                  >
                    <span className="block h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-navy-foreground/40" />
                  </div>
                ))}
              <span className="absolute top-1/2 left-0 -translate-x-1/2 -translate-y-1/2 rounded-full bg-navy-foreground px-2.5 py-1 text-xs font-semibold text-navy">
                Today
              </span>
              <ul>
                {stops.map((s, i) => {
                  const up = i % 2 === 0;
                  const size = 46 + 34 * Math.sqrt(s.item.amount / biggest);
                  return (
                    <motion.li
                      key={s.item.id}
                      initial={{ opacity: 0, scale: 0.4 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ type: "spring", stiffness: 220, damping: 18, delay: 0.15 + i * 0.08 }}
                      className={cn(
                        "absolute flex -translate-x-1/2 items-center gap-1",
                        up ? "bottom-1/2 flex-col pb-2" : "top-1/2 flex-col-reverse pt-2",
                      )}
                      style={{ left: `${Math.max(0.06, s.at) * 100}%` }}
                    >
                      <span className="w-24 truncate text-center text-xs text-navy-foreground/75">
                        {s.days < 0 ? "Overdue" : shortDate(s.item.date)} · {s.item.title}
                      </span>
                      <span
                        className={cn(
                          "flex items-center justify-center rounded-full text-xs font-semibold shadow-lift",
                          stopTone(s.item),
                          s.days < 0 && "ring-3 ring-expense",
                        )}
                        style={{ width: size, height: size }}
                      >
                        {compactInr(s.item.amount)}
                      </span>
                      <span aria-hidden className="h-3 w-px bg-navy-foreground/40" />
                    </motion.li>
                  );
                })}
              </ul>
            </div>
            <ul className="mx-9 mt-1 flex min-w-[640px] flex-wrap gap-x-5 gap-y-1 text-xs text-navy-foreground/70 sm:mx-14">
              {[
                ["bg-peach", "To pay"],
                ["bg-income", "To collect"],
                ["bg-lavender", "EMI"],
                ["bg-amber", "Goal date"],
              ].map(([dot, label]) => (
                <li key={label} className="inline-flex items-center gap-1.5">
                  <span className={cn("h-2.5 w-2.5 rounded-full", dot)} /> {label}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </Reveal>

      {hydrated && live.length === 0 && (
        <div className={cn(card, "mt-6")}>
          <EmptyState
            title="Say what's coming"
            hint="Tap record and mention a date, a monthly EMI or something you are saving for. It lands here instead of today's entries."
          >
            <button type="button" className={btnPrimary} onClick={() => open(SAY[0])}>
              <Mic className="h-4 w-4" /> Say a plan
            </button>
            <button type="button" className={btnOutline} onClick={loadSample}>
              Load example plans
            </button>
          </EmptyState>
          <ul className="flex flex-wrap justify-center gap-2 px-6 pb-8">
            {SAY.map((s) => (
              <li key={s}>
                <button type="button" onClick={() => open(s)} className={cn(chipOff, "h-auto py-2 text-left")}>
                  “{s}”
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {dues.length > 0 && (
        <Section title="Promises" hint="Money you said you will pay or collect" onAdd={() => setAdding("due")}>
          <ul className="grid gap-3 md:grid-cols-2">
            <AnimatePresence initial={false}>
              {dues.map((t) => {
                const days = daysUntil(t.date);
                const { day, month } = dateParts(t.date);
                const receive = t.direction === "receive";
                return (
                  <Ticket key={t.id}>
                    <div
                      className={cn(
                        "flex w-20 shrink-0 flex-col items-center justify-center border-r-2 border-dashed border-border py-4",
                        days < 0 ? "bg-expense-soft text-expense" : receive ? "bg-income-soft" : "bg-secondary",
                      )}
                    >
                      <span className="display text-4xl">{day}</span>
                      <span className="text-xs font-medium tracking-[0.12em] uppercase">{month}</span>
                    </div>
                    <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{t.title}</p>
                        <p className={cn("mt-0.5 text-sm", days <= 1 ? "font-medium text-expense" : "text-muted-foreground")}>
                          {dueLabel(days)}
                        </p>
                        <p className={cn("mt-2 inline-flex items-center gap-1 text-lg font-semibold", receive ? "text-income" : "text-foreground")}>
                          {receive ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                          {inr(t.amount)}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            settleTrack(t.id);
                            toast.success(`${t.title}: added to today's entries`);
                          }}
                          className={cn(chipOn, "gap-1.5")}
                        >
                          <Check className="h-4 w-4" /> {receive ? "Received" : "Paid"}
                        </button>
                        <Remove item={t} />
                      </div>
                    </div>
                  </Ticket>
                );
              })}
            </AnimatePresence>
          </ul>
        </Section>
      )}

      {emis.length > 0 && (
        <Section title="EMIs and loans" hint="One tap each month keeps the count" onAdd={() => setAdding("emi")}>
          <ul className="grid gap-3 md:grid-cols-2">
            <AnimatePresence initial={false}>
              {emis.map((t) => {
                const days = daysUntil(t.date);
                return (
                  <motion.li
                    key={t.id}
                    layout
                    exit={{ opacity: 0, scale: 0.95 }}
                    className={cn(card, "p-5")}
                  >
                    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3">
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-lavender/35">
                        <Repeat className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium">{t.title}</p>
                        <p className="text-sm text-muted-foreground">
                          {inr(t.amount)} a month · next {shortDate(t.date)}
                        </p>
                      </div>
                      <Remove item={t} />
                    </div>
                    {t.months > 0 ? (
                      <>
                        <div
                          role="img"
                          aria-label={`${t.paid} of ${t.months} instalments paid`}
                          className="mt-5 flex flex-wrap gap-1"
                        >
                          {Array.from({ length: t.months }, (_, i) => (
                            <motion.span
                              key={i}
                              initial={false}
                              animate={{ scaleY: i < t.paid ? 1 : 0.45 }}
                              className={cn(
                                "h-6 w-2 origin-bottom rounded-full",
                                i < t.paid ? "bg-indigo" : i === t.paid ? "bg-peach" : "bg-border",
                              )}
                            />
                          ))}
                        </div>
                        <p className="mt-2 text-sm text-muted-foreground">
                          {t.paid} of {t.months} paid · {inr(emiRemaining(t))} left
                        </p>
                      </>
                    ) : (
                      <p className="mt-5 text-sm text-muted-foreground">
                        {t.paid === 0 ? "No instalments paid yet" : `${t.paid} paid so far`} · no end date set
                      </p>
                    )}
                    <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-4">
                      <span className={cn("text-sm", days <= 1 ? "font-medium text-expense" : "text-muted-foreground")}>
                        {dueLabel(days)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          payEmi(t.id);
                          toast.success(`${t.title}: this month paid`);
                        }}
                        className={cn(chipOn, "gap-1.5")}
                      >
                        <Check className="h-4 w-4" /> Pay this month
                      </button>
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        </Section>
      )}

      {goals.length > 0 && (
        <Section title="Goals" hint="Watch the jar fill up" onAdd={() => setAdding("goal")}>
          <ul className="grid gap-3 md:grid-cols-2">
            <AnimatePresence initial={false}>
              {goals.map((t) => {
                const pct = goalPercent(t);
                return (
                  <motion.li
                    key={t.id}
                    layout
                    exit={{ opacity: 0, scale: 0.95 }}
                    className={cn(card, "grid grid-cols-[auto_minmax(0,1fr)] gap-5 p-5")}
                  >
                    <div
                      role="img"
                      aria-label={`${pct}% saved`}
                      className="relative h-40 w-24 overflow-hidden rounded-t-xl rounded-b-[2rem] border-2 border-foreground/80 bg-secondary"
                    >
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: `${pct}%` }}
                        transition={{ type: "spring", stiffness: 60, damping: 14 }}
                        className="absolute inset-x-0 bottom-0 bg-linear-to-t from-amber to-peach"
                      />
                      <span className="display absolute inset-0 flex items-center justify-center text-3xl">{pct}%</span>
                    </div>
                    <div className="flex min-w-0 flex-col">
                      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                        <p className="truncate font-medium">{t.title}</p>
                        <Remove item={t} />
                      </div>
                      <p className="display text-3xl">{inr(t.paid)}</p>
                      <p className="text-sm text-muted-foreground">
                        of {inr(t.amount)} by {shortDate(t.date)}
                      </p>
                      <p className="mt-2 text-sm">
                        <span className="font-semibold">{inr(goalPerMonth(t))}</span> a month gets you there
                      </p>
                      <div className="mt-auto flex flex-wrap gap-1.5 pt-3">
                        {[500, 1000, 5000].map((n) => (
                          <button
                            key={n}
                            type="button"
                            aria-label={`Add ${inr(n)} to ${t.title}`}
                            onClick={() => {
                              addToGoal(t.id, n);
                              if (t.paid + n >= t.amount) toast.success(`${t.title}: goal reached!`);
                            }}
                            className={cn(chipOff, "h-8 px-3")}
                          >
                            +{compactInr(n)}
                          </button>
                        ))}
                      </div>
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        </Section>
      )}

      {/* Payment Reminders — Voice Agent section */}
      {reminders.length > 0 && (
        <Section title="Payment Reminders" hint={`${reminders.length} customers owe you money · ${cloneReady ? "Your voice clone is active" : "Set up voice clone to call in your voice"}`}>
          <ul className={cn(card, "divide-y divide-border")}>
            {reminders.map((r) => (
              <li key={r.party_name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-5 py-4">
                <div>
                  <p className="font-semibold">{r.party_name}</p>
                  <p className="text-sm text-muted-foreground">
                    {inr(r.total_amount)} · {r.max_days_overdue} days overdue · {r.phone}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!!triggeringCall}
                  onClick={() => triggerCall(r.party_name, r.phone)}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors",
                    triggeringCall === r.party_name
                      ? "bg-muted text-muted-foreground"
                      : "bg-primary text-primary-foreground hover:bg-primary/90"
                  )}
                >
                  <Phone className="h-4 w-4" />
                  {triggeringCall === r.party_name ? "Calling…" : "Call Now"}
                </button>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {done.length > 0 && (
        <Section title="Done" hint="Settled, paid off or reached">
          <ul className={cn(card, "divide-y divide-border")}>
            {done.map((t) => (
              <li key={t.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-3 px-5 py-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-income-soft text-income">
                  <Check className="h-4 w-4" />
                </span>
                <p className="truncate text-muted-foreground line-through">{t.title}</p>
                <p className="font-medium">{inr(t.kind === "emi" ? t.amount * t.paid : t.amount)}</p>
                <Remove item={t} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      <AddDialog kind={adding} onKind={setAdding} />
    </>
  );
}

function Section({
  title,
  hint,
  onAdd,
  children,
}: {
  title: string;
  hint: string;
  onAdd?: () => void;
  children: React.ReactNode;
}) {
  return (
    <Reveal className="mt-10">
      <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
        <div className="min-w-0">
          <h2 className="display text-3xl">{title}</h2>
          <p className="text-sm text-muted-foreground">{hint}</p>
        </div>
        {onAdd && (
          <button
            type="button"
            onClick={onAdd}
            aria-label={`Add to ${title}`}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-input bg-card transition-colors hover:border-foreground"
          >
            <Plus className="h-4 w-4" />
          </button>
        )}
      </div>
      {children}
    </Reveal>
  );
}

function Ticket({ children }: { children: React.ReactNode }) {
  return (
    <motion.li layout exit={{ opacity: 0, x: 40 }} className={cn(card, "flex overflow-hidden")}>
      {children}
    </motion.li>
  );
}

function Remove({ item }: { item: TrackItem }) {
  return (
    <button
      type="button"
      onClick={() => deleteTrack(item.id)}
      aria-label={`Remove ${item.title}`}
      className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-expense-soft hover:text-expense"
    >
      <Trash2 className="h-4 w-4" />
    </button>
  );
}

const KINDS: [TrackKind, string][] = [
  ["due", "Payment due"],
  ["emi", "Monthly EMI"],
  ["goal", "Savings goal"],
];

function AddDialog({ kind, onKind }: { kind: TrackKind | null; onKind: (k: TrackKind | null) => void }) {
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [party, setParty] = useState("");
  const [date, setDate] = useState("");
  const [months, setMonths] = useState("");
  const [saved, setSaved] = useState("");
  const [receive, setReceive] = useState(false);
  const [error, setError] = useState("");

  const close = () => {
    onKind(null);
    setTitle("");
    setAmount("");
    setParty("");
    setDate("");
    setMonths("");
    setSaved("");
    setReceive(false);
    setError("");
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!kind) return;
    const value = Number(amount);
    if (!title.trim() || !(value > 0) || !date) {
      setError("Add a name, an amount and a date.");
      return;
    }
    addTrack({
      kind,
      title: title.trim().slice(0, 60),
      amount: value,
      direction: kind === "due" && receive ? "receive" : "pay",
      party: kind === "due" && party.trim() ? party.trim().slice(0, 60) : null,
      date,
      months: kind === "emi" ? Math.max(0, Math.round(Number(months) || 0)) : 0,
      paid: kind === "goal" ? Math.min(value, Math.max(0, Number(saved) || 0)) : 0,
    });
    toast.success("Added to Track");
    close();
  };

  const label = "text-xs font-medium text-muted-foreground";
  return (
    <Dialog open={kind !== null} onOpenChange={(next) => !next && close()}>
      <DialogContent className="max-h-[92dvh] gap-0 overflow-y-auto rounded-3xl border-border bg-background p-6 sm:max-w-lg sm:rounded-3xl sm:p-9">
        <DialogHeader className="text-left">
          <p className="eyebrow">Add to Track</p>
          <DialogTitle className="display text-4xl">What's coming up?</DialogTitle>
          <DialogDescription className="text-base text-muted-foreground">
            Or tap record and just say it with a date.
          </DialogDescription>
        </DialogHeader>
        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Kind">
          {KINDS.map(([k, text]) => (
            <button key={k} type="button" aria-pressed={kind === k} onClick={() => onKind(k)} className={kind === k ? chipOn : chipOff}>
              {k === "goal" && <Target className="mr-1.5 h-4 w-4" />}
              {text}
            </button>
          ))}
        </div>
        <form onSubmit={submit} className="mt-5 grid gap-3 sm:grid-cols-2">
          <label className={cn(label, "sm:col-span-2")}>
            {kind === "goal" ? "Saving for" : kind === "emi" ? "Loan or EMI name" : "What is it for"}
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={60}
              placeholder={kind === "goal" ? "Emergency fund" : kind === "emi" ? "Bike loan" : "Rent to landlord"}
              className="mt-1 h-10 text-base text-foreground"
            />
          </label>
          <label className={label}>
            {kind === "goal" ? "Target (₹)" : kind === "emi" ? "Each month (₹)" : "Amount (₹)"}
            <Input
              type="number"
              inputMode="decimal"
              min={0}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0"
              className="mt-1 h-10 text-base font-semibold text-foreground"
            />
          </label>
          <label className={label}>
            {kind === "goal" ? "Reach it by" : kind === "emi" ? "Next instalment on" : "Due on"}
            <Input
              type="date"
              min={dayKey(new Date())}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1 h-10 text-foreground"
            />
          </label>
          {kind === "due" && (
            <>
              <label className={label}>
                Person (optional)
                <Input value={party} onChange={(e) => setParty(e.target.value)} maxLength={60} className="mt-1 h-10 text-foreground" />
              </label>
              <div className={label}>
                Direction
                <div className="mt-1 inline-flex rounded-full bg-muted p-1" role="group" aria-label="Direction">
                  {[false, true].map((r) => (
                    <button
                      key={String(r)}
                      type="button"
                      aria-pressed={receive === r}
                      onClick={() => setReceive(r)}
                      className={cn(
                        "h-8 rounded-full px-3 text-sm font-medium transition-colors",
                        receive === r ? "bg-foreground text-background" : "text-muted-foreground",
                      )}
                    >
                      {r ? "I collect" : "I pay"}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
          {kind === "emi" && (
            <label className={label}>
              Months left (optional)
              <Input type="number" inputMode="numeric" min={0} max={480} value={months} onChange={(e) => setMonths(e.target.value)} className="mt-1 h-10 text-foreground" />
            </label>
          )}
          {kind === "goal" && (
            <label className={label}>
              Saved so far (₹)
              <Input type="number" inputMode="decimal" min={0} value={saved} onChange={(e) => setSaved(e.target.value)} className="mt-1 h-10 text-foreground" />
            </label>
          )}
          {error && (
            <p role="alert" className="text-sm text-expense sm:col-span-2">
              {error}
            </p>
          )}
          <div className="mt-2 flex justify-end sm:col-span-2">
            <button type="submit" className={btnPrimary}>
              <Check className="h-4 w-4" /> Add to Track
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
