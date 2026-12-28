import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Mic,
  Plus,
  Repeat,
  Target,
  Trash2,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { PageHeading } from "@/components/app/AppShell";
import { Matka } from "@/components/app/Matka";
import { useRecorder } from "@/components/app/recorder";
import { ReminderCard } from "@/components/app/Reminders";
import { Road } from "@/components/app/Road";
import { CountUp } from "@/components/site/CountUp";
import { Reveal } from "@/components/site/Reveal";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useVoiceClone } from "@/lib/ai-queries";
import { compactInr, inr } from "@/lib/format";
import { dayKey, owedReminders } from "@/lib/ledger";
import { buildSample } from "@/lib/sample";
import {
  addToGoal,
  addTrack,
  deleteTrack,
  payEmi,
  replaceLedger,
  settleTrack,
  useHydrated,
  useLedger,
} from "@/lib/store";
import {
  daysUntil,
  dueLabel,
  emiRemaining,
  goalPerMonth,
  goalPercent,
  road,
  trackSummary,
} from "@/lib/track";
import type { TrackItem, TrackKind } from "@/lib/types";
import { btnBase, btnOutline, btnPrimary, card, chipOff, chipOn } from "@/lib/ui";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_workspace/track")({
  head: () => ({
    meta: [
      { title: "Track — VoiceWallet" },
      {
        name: "description",
        content: "Payments coming up, monthly EMIs and savings goals, laid out on the road ahead.",
      },
      { property: "og:title", content: "Track — VoiceWallet" },
      {
        property: "og:description",
        content: "Payments coming up, monthly EMIs and savings goals, laid out on the road ahead.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TrackPage,
});

const SPAN = 30;
const SAY = {
  due: "I will pay Raju 5,000 on the 31st",
  emi: "Bike loan EMI 4,200 every month on the 5th",
  goal: "I want to save 50,000 for a bike by June 30",
};

const shortDate = (key: string | undefined) => {
  if (!key || typeof key !== "string") return "—";
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
};
const dateParts = (key: string | undefined) => {
  if (!key || typeof key !== "string") return { day: "", month: "" };
  const [day = "", month = ""] = shortDate(key).split(" ");
  return { day, month };
};

function TrackPage() {
  const { tracks, transactions, parties } = useLedger();
  const hydrated = useHydrated();
  const { open } = useRecorder();
  const [adding, setAdding] = useState<TrackKind | null>(null);
  const clone = useVoiceClone();
  const reminders = hydrated ? owedReminders(parties, transactions) : [];

  const live = tracks.filter((t) => !t.done);
  const dues = live
    .filter((t) => t.kind === "due" && t.date)
    .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
  const emis = live
    .filter((t) => t.kind === "emi" && t.date)
    .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
  const goals = live.filter((t) => t.kind === "goal");
  const done = tracks.filter((t) => t.done);
  const summary = trackSummary(tracks);
  const stops = hydrated ? road(tracks, new Date(), SPAN) : [];
  const next = stops[0];

  const loadSample = () => {
    const sample = buildSample();
    if (transactions.length === 0)
      replaceLedger(sample.transactions, sample.parties, sample.tracks);
    else replaceLedger(transactions, parties, sample.tracks);
    toast.success("Example plans loaded");
  };

  const goTo = (id: string) => {
    const el = document.getElementById(`track-${id}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    el?.animate(
      [{ transform: "scale(1)" }, { transform: "scale(1.025)" }, { transform: "scale(1)" }],
      {
        duration: 500,
        delay: 350,
      },
    );
  };

  return (
    <>
      <PageHeading eyebrow="What your money has promised" title="Track">
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btnOutline} onClick={() => open(SAY.due)}>
            <Mic className="h-4 w-4" /> Say it
          </button>
          <button type="button" className={btnPrimary} onClick={() => setAdding("due")}>
            <Plus className="h-4 w-4" /> Add to Track
          </button>
        </div>
      </PageHeading>

      <Reveal>
        <section
          aria-label="The next 30 days"
          className="overflow-hidden rounded-3xl bg-navy text-navy-foreground"
        >
          <div className="grid gap-6 p-7 sm:p-9 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
            <div className="min-w-0">
              <p className="text-navy-foreground/80">The road ahead, next {SPAN} days</p>
              <h2 className="display mt-3 text-4xl sm:text-5xl">
                {next
                  ? `${next.item.title}, ${dueLabel(next.days).toLowerCase()}.`
                  : "Nothing coming up."}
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
                  <dt className="mt-1 text-xs text-navy-foreground/80">{label}</dt>
                </div>
              ))}
            </dl>
          </div>

          <Road stops={stops} span={SPAN} onStop={goTo} />
          {hydrated && live.length === 0 && (
            <div className="flex flex-wrap items-center gap-3 border-t border-navy-foreground/15 px-7 py-5 sm:px-9">
              <p className="text-navy-foreground/80">
                The road is clear. Want to see it with stops?
              </p>
              <button
                type="button"
                onClick={loadSample}
                className={cn(btnBase, "h-11 bg-navy-foreground text-navy hover:-translate-y-0.5")}
              >
                Load example plans
              </button>
            </div>
          )}
        </section>
      </Reveal>

      {hydrated && (
        <Section
          title="Due payments"
          hint="Money you said you will pay or collect"
          onAdd={() => setAdding("due")}
        >
          {dues.length === 0 && <SayIt text={SAY.due} onSay={open} icon={ArrowUpRight} />}
          <ul className="grid gap-3 md:grid-cols-2">
            <AnimatePresence>
              {dues.map((t) => {
                const days = daysUntil(t.date);
                const { day, month } = dateParts(t.date);
                const receive = t.direction === "receive";
                return (
                  <Ticket key={t.id} id={t.id}>
                    <div
                      className={cn(
                        "flex w-20 shrink-0 flex-col items-center justify-center border-r-2 border-dashed border-border py-4",
                        days < 0
                          ? "bg-expense-soft text-expense"
                          : receive
                            ? "bg-income-soft"
                            : "bg-secondary",
                      )}
                    >
                      <span className="display text-4xl">{day}</span>
                      <span className="text-xs font-medium tracking-[0.12em] uppercase">
                        {month}
                      </span>
                    </div>
                    <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{t.title}</p>
                        <p
                          className={cn(
                            "mt-0.5 text-sm",
                            days <= 1 ? "font-medium text-expense" : "text-muted-foreground",
                          )}
                        >
                          {dueLabel(days)}
                        </p>
                        <p
                          className={cn(
                            "mt-2 inline-flex items-center gap-1 text-lg font-semibold",
                            receive ? "text-income" : "text-foreground",
                          )}
                        >
                          {receive ? (
                            <ArrowDownLeft className="h-4 w-4" />
                          ) : (
                            <ArrowUpRight className="h-4 w-4" />
                          )}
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

      {hydrated && (
        <Section
          title="Monthly EMIs"
          hint="One tap each month keeps the count"
          onAdd={() => setAdding("emi")}
        >
          {emis.length === 0 && <SayIt text={SAY.emi} onSay={open} icon={Repeat} />}
          <ul className="grid gap-3 md:grid-cols-2">
            <AnimatePresence>
              {emis.map((t) => {
                const days = daysUntil(t.date);
                return (
                  <motion.li
                    key={t.id}
                    id={`track-${t.id}`}
                    layout
                    initial={{ opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className={cn(card, "p-5")}
                  >
                    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3">
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-indigo-soft text-indigo">
                        <Repeat className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium">{t.title}</p>
                        <p>
                          <span className="display text-3xl text-indigo">{inr(t.amount)}</span>{" "}
                          <span className="text-sm text-muted-foreground">
                            a month, next on {shortDate(t.date)}
                          </span>
                        </p>
                      </div>
                      <Remove item={t} />
                    </div>
                    {t.months > 0 ? (
                      <>
                        <div
                          role="img"
                          aria-label={`${t.paid} of ${t.months} months paid`}
                          className="mt-5 flex h-3 gap-0.5"
                        >
                          {Array.from({ length: t.months }, (_, i) => (
                            <span
                              key={i}
                              className="min-w-0 flex-1 overflow-hidden bg-indigo-soft first:rounded-l-full last:rounded-r-full"
                            >
                              {i < t.paid && (
                                <motion.span
                                  initial={{ scaleX: 0 }}
                                  animate={{ scaleX: 1 }}
                                  transition={{ duration: 0.18, delay: 0.2 + i * 0.04 }}
                                  className="block h-full origin-left bg-indigo"
                                />
                              )}
                            </span>
                          ))}
                        </div>
                        <p className="mt-2 text-sm text-muted-foreground">
                          <span className="font-semibold text-foreground">
                            {t.paid} of {t.months} months paid
                          </span>
                          , {t.months - t.paid} to go, {inr(emiRemaining(t))} left
                        </p>
                      </>
                    ) : (
                      <p className="mt-5 text-sm text-muted-foreground">
                        {t.paid === 0 ? "No instalments paid yet" : `${t.paid} paid so far`} · no
                        end date set
                      </p>
                    )}
                    <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-4">
                      <span
                        className={cn(
                          "text-sm",
                          days <= 1 ? "font-medium text-expense" : "text-muted-foreground",
                        )}
                      >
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

      {hydrated && (
        <Section title="Savings goals" hint="Watch the pot fill up" onAdd={() => setAdding("goal")}>
          {goals.length === 0 && <SayIt text={SAY.goal} onSay={open} icon={Target} />}
          <ul className="grid gap-3 md:grid-cols-2">
            <AnimatePresence>
              {goals.map((t) => {
                const pct = goalPercent(t);
                return (
                  <motion.li
                    key={t.id}
                    id={`track-${t.id}`}
                    layout
                    initial={{ opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className={cn(card, "grid grid-cols-[auto_minmax(0,1fr)] gap-4 p-5 sm:gap-6")}
                  >
                    <Matka percent={pct} className="h-36 w-36 self-center sm:h-44 sm:w-44" />
                    <div className="flex min-w-0 flex-col">
                      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                        <p className="truncate font-medium">{t.title}</p>
                        <Remove item={t} />
                      </div>
                      <p className="display text-3xl">{inr(t.paid)}</p>
                      <p className="text-sm text-muted-foreground">
                        saved of {inr(t.amount)} by {shortDate(t.date)}
                      </p>
                      <p className="mt-2 text-sm">
                        <span className="font-semibold">{inr(goalPerMonth(t))}</span> a month gets
                        you there
                      </p>
                      <div className="mt-auto flex flex-wrap gap-1.5 pt-3">
                        {[500, 1000, 5000].map((n) => (
                          <button
                            key={n}
                            type="button"
                            aria-label={`Add ${inr(n)} to ${t.title}`}
                            onClick={() => {
                              addToGoal(t.id, n);
                              if (t.paid + n >= t.amount)
                                toast.success(`${t.title}: goal reached!`);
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

      {hydrated && (
        <Section
          title="Who owes you"
          hint={
            reminders.length === 0
              ? "People with unpaid entries appear here"
              : clone.data
                ? "Samvaad calls them for you, in your own cloned voice"
                : "Samvaad, the voice agent, calls them for you"
          }
        >
          {reminders.length === 0 ? (
            <SayIt
              text="Sold a sari to Meena for 2,000 on credit"
              onSay={open}
              icon={ArrowDownLeft}
            />
          ) : (
            <ul className="grid gap-3 md:grid-cols-2">
              {reminders.map((r, i) => (
                <ReminderCard key={r.name} reminder={r} index={i} />
              ))}
            </ul>
          )}
        </Section>
      )}

      {done.length > 0 && (
        <Section title="Done" hint="Settled, paid off or reached">
          <ul className={cn(card, "divide-y divide-border")}>
            {done.map((t) => (
              <li
                key={t.id}
                className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-3 px-5 py-3"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-income-soft text-income">
                  <Check className="h-4 w-4" />
                </span>
                <p className="truncate text-muted-foreground line-through">{t.title}</p>
                <p className="font-medium">
                  {inr(t.kind === "emi" ? t.amount * t.paid : t.amount)}
                </p>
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
  children: ReactNode;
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

/** An empty section: shows the sentence that would fill it. */
function SayIt({
  text,
  onSay,
  icon: Icon,
}: {
  text: string;
  onSay: (text: string) => void;
  icon: typeof Target;
}) {
  return (
    <button
      type="button"
      onClick={() => onSay(text)}
      className="group grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-2xl border-2 border-dashed border-input p-5 text-left transition-colors hover:border-foreground hover:bg-card"
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary">
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0">
        <span className="block text-sm text-muted-foreground">Nothing here yet. Try saying</span>
        <span className="display block text-2xl leading-snug">“{text}”</span>
      </span>
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-peach text-navy transition-transform group-hover:scale-110">
        <Mic className="h-5 w-5" />
      </span>
    </button>
  );
}

function Ticket({ id, children }: { id: string; children: ReactNode }) {
  return (
    <motion.li
      id={`track-${id}`}
      layout
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 40 }}
      className={cn(card, "flex overflow-hidden")}
    >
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

function AddDialog({
  kind,
  onKind,
}: {
  kind: TrackKind | null;
  onKind: (k: TrackKind | null) => void;
}) {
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
          <DialogTitle className="display text-4xl">What's coming up?</DialogTitle>
          <DialogDescription className="text-base text-muted-foreground">
            Or tap record and just say it with a date.
          </DialogDescription>
        </DialogHeader>
        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Kind">
          {KINDS.map(([k, text]) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => onKind(k)}
              className={kind === k ? chipOn : chipOff}
            >
              {k === "goal" && <Target className="mr-1.5 h-4 w-4" />}
              {text}
            </button>
          ))}
        </div>
        <form onSubmit={submit} className="mt-5 grid gap-3 sm:grid-cols-2">
          <label className={cn(label, "sm:col-span-2")}>
            {kind === "goal"
              ? "Saving for"
              : kind === "emi"
                ? "Loan or EMI name"
                : "What is it for"}
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={60}
              placeholder={
                kind === "goal"
                  ? "Emergency fund"
                  : kind === "emi"
                    ? "Bike loan"
                    : "Rent to landlord"
              }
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
                <Input
                  value={party}
                  onChange={(e) => setParty(e.target.value)}
                  maxLength={60}
                  className="mt-1 h-10 text-foreground"
                />
              </label>
              <div className={label}>
                Direction
                <div
                  className="mt-1 inline-flex rounded-full bg-muted p-1"
                  role="group"
                  aria-label="Direction"
                >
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
              <Input
                type="number"
                inputMode="numeric"
                min={0}
                max={480}
                value={months}
                onChange={(e) => setMonths(e.target.value)}
                className="mt-1 h-10 text-foreground"
              />
            </label>
          )}
          {kind === "goal" && (
            <label className={label}>
              Saved so far (₹)
              <Input
                type="number"
                inputMode="decimal"
                min={0}
                value={saved}
                onChange={(e) => setSaved(e.target.value)}
                className="mt-1 h-10 text-foreground"
              />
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
