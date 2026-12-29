import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertCircle, ArrowLeft, Check, Phone, PhoneMissed } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { toast } from "sonner";
import { PartyAvatar } from "@/components/app/PartyAvatar";
import { useTools } from "@/components/app/tools";
import { useRecorder } from "@/components/app/recorder";
import { EmptyState, TransactionRow } from "@/components/app/TransactionRow";
import { CountUp } from "@/components/site/CountUp";
import { Input } from "@/components/ui/input";
import { inr } from "@/lib/format";
import {
  enrichParties,
  formatDateLabel,
  groupByDate,
  owedReminders,
  partyTransactions,
} from "@/lib/ledger";
import { setPartyPhone, useHydrated, useLedger } from "@/lib/store";
import { direct } from "@/lib/api";
import { btnOutline, btnPrimary, card } from "@/lib/ui";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_workspace/parties/$id")({
  head: () => ({
    meta: [
      { title: "Party — VoiceWallet" },
      { name: "description", content: "Money in, money out and pending balance with this person." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PartyDetail,
});

function PartyDetail() {
  const { id } = Route.useParams();
  const { parties, transactions } = useLedger();
  const hydrated = useHydrated();
  const { open } = useRecorder();
  const { call } = useTools();
  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState("");

  const back = (
    <Link
      to="/parties"
      className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="h-4 w-4" /> All parties
    </Link>
  );

  const party = enrichParties(parties, transactions).find((p) => p.id === id);
  if (!party) {
    return (
      <>
        {back}
        <div className={card}>
          {hydrated ? (
            <EmptyState
              title="Party not found"
              hint="It may have been removed, or the link is wrong."
            />
          ) : (
            <div className="h-64 animate-pulse" aria-label="Loading party" />
          )}
        </div>
      </>
    );
  }

  const days = groupByDate(partyTransactions(transactions, party.name));
  const reminder = owedReminders([party], transactions)[0];

  const savePhone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[+\d][\d\s-]{6,16}$/.test(phone.trim())) {
      setPhoneError("Enter a valid phone number.");
      return;
    }
    setPartyPhone(party.id, phone);
    setPhone("");
    setPhoneError("");
    toast.success("Phone number saved");
  };

  return (
    <>
      {back}
      <div className="flex flex-wrap items-center gap-5">
        <PartyAvatar
          name={party.name}
          large
          balance={
            party.to_collect > party.to_pay ? "owes_you" : party.to_pay > 0 ? "you_owe" : "settled"
          }
        />
        <div className="min-w-0 flex-1">
          <h1 className="display truncate text-5xl sm:text-6xl">{party.name}</h1>
          {party.phone ? (
            <a
              href={`tel:${party.phone.replace(/\s/g, "")}`}
              className="mt-2 inline-flex items-center gap-2 text-muted-foreground hover:text-foreground"
            >
              <Phone className="h-4 w-4" /> {party.phone}
            </a>
          ) : (
            <form onSubmit={savePhone} className="mt-3 flex max-w-sm flex-wrap items-start gap-2">
              <div className="min-w-0 flex-1">
                <Input
                  type="tel"
                  aria-label="Phone number"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    setPhoneError("");
                  }}
                  maxLength={17}
                  placeholder="Add phone number"
                  className="h-11 bg-card"
                />
                {phoneError && (
                  <p role="alert" className="mt-1 text-sm text-expense">
                    {phoneError}
                  </p>
                )}
              </div>
              <button type="submit" className={btnOutline} disabled={!phone.trim()}>
                Save
              </button>
            </form>
          )}
        </div>
        {reminder && (
          <button
            type="button"
            onClick={() => call(reminder)}
            className={cn(btnPrimary, "group h-12 rounded-full bg-income")}
          >
            <Phone className="h-4 w-4 group-hover:animate-ringing" /> Remind {party.name}
          </button>
        )}
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl bg-income-soft p-6">
          <p className="text-sm font-medium text-income">Money in</p>
          <p className="display mt-2 text-5xl text-income">
            <CountUp value={party.total_sales} format={inr} />
          </p>
          <p className="mt-1 text-sm text-income/80">
            {party.to_collect > 0
              ? `${inr(party.to_collect)} still to collect`
              : "Nothing to collect"}
          </p>
        </div>
        <div className="rounded-2xl bg-expense-soft p-6">
          <p className="text-sm font-medium text-expense">Money out</p>
          <p className="display mt-2 text-5xl text-expense">
            <CountUp value={party.total_expenses} format={inr} />
          </p>
          <p className="mt-1 text-sm text-expense/80">
            {party.to_pay > 0 ? `${inr(party.to_pay)} still to pay` : "Nothing to pay"}
          </p>
        </div>
      </div>

      <h2 className="display mt-12 text-3xl">Your story with {party.name}</h2>
      {days.length === 0 ? (
        <div className={cn(card, "mt-4")}>
          <EmptyState
            title="No entries yet"
            hint={`Mention ${party.name} by name while recording and the entry will show up here.`}
          >
            <button
              type="button"
              className={btnPrimary}
              onClick={() => open(`Received 500 from ${party.name}`)}
            >
              Record an entry
            </button>
          </EmptyState>
        </div>
      ) : (
        <ol className="relative mt-5 space-y-6 pl-8 sm:pl-10">
          <motion.span
            aria-hidden
            initial={{ scaleY: 0 }}
            animate={{ scaleY: 1 }}
            transition={{ duration: 0.9, ease: "easeOut" }}
            className="absolute top-3 bottom-3 left-[9px] w-0.5 origin-top bg-border sm:left-[11px]"
          />
          {days.map((day) => (
            <li key={day.date} className="relative">
              <span
                aria-hidden
                className={cn(
                  "absolute top-1.5 -left-8 h-5 w-5 rounded-full border-4 border-background sm:-left-10 sm:h-6 sm:w-6",
                  day.items.some((t) => t.status === "unpaid")
                    ? "bg-amber"
                    : day.net >= 0
                      ? "bg-income"
                      : "bg-expense",
                )}
              />
              <h3 className="mb-2 font-medium">{formatDateLabel(day.date)}</h3>
              <ul className={cn(card, "overflow-hidden")}>
                <AnimatePresence>
                  {day.items.map((t, i) => (
                    <TransactionRow key={t.id} transaction={t} index={i} />
                  ))}
                </AnimatePresence>
              </ul>
            </li>
          ))}
        </ol>
      )}

      <PartyCallHistory partyName={party.name} />
    </>
  );
}

function PartyCallHistory({ partyName }: { partyName: string }) {
  const [calls, setCalls] = useState<Array<{
    result: string; called_at: string; debtor_response?: string; total_amount?: number;
  }>>([]);

  useEffect(() => {
    void direct<{ calls?: typeof calls }>("/api/reminders/history", "GET")
      .then((d) => {
        const filtered = (d.calls ?? []).filter(
          (c: { party_name?: string }) =>
            (c.party_name ?? "").toLowerCase() === partyName.toLowerCase(),
        );
        setCalls(filtered);
      })
      .catch(() => {});
  }, [partyName]);

  if (calls.length === 0) return null;

  const icon = (result: string) => {
    if (result === "paid") return <Check className="h-3.5 w-3.5" />;
    if (result === "no_answer") return <PhoneMissed className="h-3.5 w-3.5" />;
    if (result === "dispute") return <AlertCircle className="h-3.5 w-3.5" />;
    return <Phone className="h-3.5 w-3.5" />;
  };
  const label: Record<string, string> = {
    paid: "Paid", pending: "Promised", no_answer: "No answer",
    dispute: "Disputed", failed: "Failed", initiated: "Called",
  };
  const tone: Record<string, string> = {
    paid: "bg-income-soft text-income",
    pending: "bg-warn-soft text-warn",
    no_answer: "bg-secondary text-muted-foreground",
    dispute: "bg-expense-soft text-expense",
  };

  return (
    <div className="mt-10">
      <h2 className="display text-3xl">Call history</h2>
      <ul className="mt-4 space-y-2">
        {calls.map((c, i) => (
          <li key={i} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border bg-card p-4">
            <span className={cn("flex h-8 w-8 items-center justify-center rounded-full", tone[c.result] ?? "bg-secondary text-muted-foreground")}>
              {icon(c.result)}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium">{c.debtor_response || "Call placed"}</p>
              <p className="text-xs text-muted-foreground">
                {new Date(c.called_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
              </p>
            </div>
            <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", tone[c.result] ?? "bg-secondary text-muted-foreground")}>
              {label[c.result] ?? c.result}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
