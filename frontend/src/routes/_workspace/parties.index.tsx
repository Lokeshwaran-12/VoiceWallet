import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertCircle, ArrowDownLeft, ArrowUpRight, ChevronRight, Plus, Search } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { PageHeading } from "@/components/app/AppShell";
import { CallLog } from "@/components/app/CallLog";
import { EmptyState } from "@/components/app/TransactionRow";
import { PartyAvatar } from "@/components/app/PartyAvatar";
import { LineTabs } from "@/components/app/Tabs";
import { VoiceCloneSetup } from "@/components/app/VoiceCloneSetup";
import { CountUp } from "@/components/site/CountUp";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { inr } from "@/lib/format";
import { enrichParties, OVERDUE_DAYS, owedReminders } from "@/lib/ledger";
import { addParty, useHydrated, useLedger } from "@/lib/store";
import { btnPrimary, card } from "@/lib/ui";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_workspace/parties/")({
  validateSearch: z.object({
    filter: z.string().optional(),
    q: z.string().optional(),
  }),
  head: () => ({
    meta: [
      { title: "Parties — VoiceWallet" },
      {
        name: "description",
        content:
          "Friends, family, customers and suppliers, with what is still to collect and to pay.",
      },
      { property: "og:title", content: "Parties — VoiceWallet" },
      {
        property: "og:description",
        content:
          "Friends, family, customers and suppliers, with what is still to collect and to pay.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PartiesPage,
});

const TABS = [
  { key: "all", label: "All" },
  { key: "to_collect", label: "To collect" },
  { key: "to_pay", label: "To pay" },
  { key: "overdue", label: "Overdue" },
  { key: "no_phone", label: "No phone" },
] as const;
type Filter = (typeof TABS)[number]["key"];

function PartiesPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { parties: raw, transactions } = useLedger();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");

  const hydrated = useHydrated();
  const parties = enrichParties(raw, transactions);
  const late = new Map(
    owedReminders(raw, transactions)
      .filter((r) => r.days > OVERDUE_DAYS)
      .map((r) => [r.name, r.days]),
  );
  const filter: Filter = TABS.find((t) => t.key === search.filter)?.key ?? "all";
  const q = (search.q ?? "").trim().toLowerCase();
  const setFilter = (key: Filter) =>
    navigate({
      to: ".",
      search: (prev) => ({ ...prev, filter: key === "all" ? undefined : key }),
      replace: true,
    });

  const filtered = parties.filter((p) => {
    if (filter === "to_collect" && p.to_collect <= 0) return false;
    if (filter === "to_pay" && p.to_pay <= 0) return false;
    if (filter === "overdue" && !late.has(p.name)) return false;
    if (filter === "no_phone" && p.phone) return false;
    return q ? p.name.toLowerCase().includes(q) || (p.phone ?? "").includes(q) : true;
  });

  const toCollect = parties.reduce((s, p) => s + p.to_collect, 0);
  const toPay = parties.reduce((s, p) => s + p.to_pay, 0);
  const noPhone = parties.filter((p) => !p.phone).length;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) return;
    if (phone.trim() && !/^[+\d][\d\s-]{6,16}$/.test(phone.trim())) {
      setError("Enter a valid phone number, or leave it empty.");
      return;
    }
    if (addParty(clean, phone) === "exists") {
      setError(`${clean} is already in your parties.`);
      return;
    }
    toast.success(`${clean} added`);
    setAdding(false);
    setName("");
    setPhone("");
    setError("");
  };

  return (
    <>
      <PageHeading eyebrow="Everyone you share money with" title="Parties">
        <button type="button" className={btnPrimary} onClick={() => setAdding(true)}>
          <Plus className="h-4 w-4" /> Add party
        </button>
      </PageHeading>

      <section
        aria-label="Balance"
        className={cn(card, "grid overflow-hidden rounded-3xl sm:grid-cols-2")}
      >
        <Total
          tone="income"
          label="Total to collect"
          value={toCollect}
          note={`from ${count(parties.filter((p) => p.to_collect > 0).length)}`}
        />
        <Total
          tone="expense"
          label="Total to pay"
          value={toPay}
          note={`to ${count(parties.filter((p) => p.to_pay > 0).length)}`}
        />
      </section>

      {noPhone > 0 && filter !== "no_phone" && (
        <button
          type="button"
          onClick={() => setFilter("no_phone")}
          className="mt-4 flex w-full items-center gap-3 rounded-2xl bg-warn-soft px-5 py-3.5 text-left text-sm font-medium text-warn transition-transform hover:translate-x-0.5"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span className="min-w-0 flex-1">
            {noPhone} {noPhone === 1 ? "party needs" : "parties need"} a phone number before the
            voice agent can call
          </span>
          <ChevronRight className="h-4 w-4 shrink-0" />
        </button>
      )}

      <div className="mt-8 grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-end">
        <LineTabs label="Filter parties" options={TABS} value={filter} onChange={setFilter} />
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Search parties"
            value={search.q ?? ""}
            onChange={(e) =>
              navigate({
                to: ".",
                search: (prev) => ({ ...prev, q: e.target.value || undefined }),
                replace: true,
              })
            }
            placeholder="Name or phone"
            className="h-12 rounded-full bg-card pl-11 text-base"
          />
        </div>
      </div>

      <div className="mt-6">
        {!hydrated ? (
          <div
            className="h-72 animate-pulse rounded-3xl bg-secondary"
            aria-label="Loading parties"
          />
        ) : filtered.length === 0 ? (
          <div className={card}>
            <EmptyState
              title={parties.length === 0 ? "Nobody here yet" : "No one matches"}
              hint={
                parties.length === 0
                  ? "Add anyone you share money with, or just mention their name while recording."
                  : filter === "overdue"
                    ? `No one has owed you for more than ${OVERDUE_DAYS} days.`
                    : "Try another filter or search."
              }
            >
              <button type="button" className={btnPrimary} onClick={() => setAdding(true)}>
                <Plus className="h-4 w-4" /> Add party
              </button>
            </EmptyState>
          </div>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            <AnimatePresence mode="popLayout">
              {filtered.map((p, i) => {
                const days = late.get(p.name);
                const owes = p.to_collect > 0 && p.to_collect >= p.to_pay;
                const owed = !owes && p.to_pay > 0;
                return (
                  <motion.li
                    key={p.id}
                    layout
                    initial={{ opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.94 }}
                    transition={{
                      type: "spring",
                      stiffness: 260,
                      damping: 26,
                      delay: Math.min(i, 8) * 0.05,
                    }}
                  >
                    <Link
                      to="/parties/$id"
                      params={{ id: p.id }}
                      className={cn(
                        card,
                        "group block h-full p-5 transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-lift focus-visible:outline-2 focus-visible:outline-ring",
                      )}
                    >
                      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4">
                        <PartyAvatar
                          name={p.name}
                          balance={owes ? "owes_you" : owed ? "you_owe" : "settled"}
                          urgent={days !== undefined}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-lg font-medium">{p.name}</p>
                          <p className="truncate text-sm text-muted-foreground">
                            {p.phone ?? "No phone number"}
                          </p>
                        </div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1" />
                      </div>
                      <div className="mt-5 flex items-end justify-between gap-3">
                        {p.to_collect === 0 && p.to_pay === 0 ? (
                          <p className="display text-3xl text-muted-foreground">All settled</p>
                        ) : (
                          <div>
                            {p.to_collect > 0 && (
                              <Owed label="Owes you" value={p.to_collect} tone="text-income" />
                            )}
                            {p.to_pay > 0 && (
                              <Owed label="You owe" value={p.to_pay} tone="text-expense" />
                            )}
                          </div>
                        )}
                        <p
                          className={cn(
                            "text-right text-sm",
                            days ? "font-semibold text-expense" : "text-muted-foreground",
                          )}
                        >
                          {days
                            ? `${days} days unpaid`
                            : `${p.count} ${p.count === 1 ? "entry" : "entries"}`}
                        </p>
                      </div>
                    </Link>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        )}
      </div>

      <div className="mt-10 grid gap-4 lg:grid-cols-2">
        <VoiceCloneSetup />
        <CallLog />
      </div>

      <Dialog
        open={adding}
        onOpenChange={(o) => {
          setAdding(o);
          if (!o) setError("");
        }}
      >
        <DialogContent className="rounded-3xl bg-background p-7 sm:max-w-md">
          <DialogHeader className="text-left">
            <DialogTitle className="display text-4xl">Add a party</DialogTitle>
            <DialogDescription>
              A friend, landlord, customer or supplier you deal with.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="mt-2 space-y-4">
            <label className="block text-sm font-medium">
              Name
              <Input
                autoFocus
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError("");
                }}
                maxLength={60}
                placeholder="Meena Textiles"
                className="mt-1.5 h-11 bg-card text-base"
              />
            </label>
            <label className="block text-sm font-medium">
              Phone <span className="font-normal text-muted-foreground">(optional)</span>
              <Input
                type="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setError("");
                }}
                maxLength={17}
                placeholder="+91 00000 00000"
                className="mt-1.5 h-11 bg-card text-base"
              />
            </label>
            {error && (
              <p role="alert" className="text-sm text-expense">
                {error}
              </p>
            )}
            <button type="submit" disabled={!name.trim()} className={`${btnPrimary} w-full`}>
              Add party
            </button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

const count = (n: number) => `${n} ${n === 1 ? "party" : "parties"}`;

function Owed({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <p>
      <span className="text-sm text-muted-foreground">{label}</span>{" "}
      <span className={cn("display block text-3xl", tone)}>{inr(value)}</span>
    </p>
  );
}

function Total({
  tone,
  label,
  value,
  note,
}: {
  tone: "income" | "expense";
  label: string;
  value: number;
  note: string;
}) {
  const income = tone === "income";
  const Icon = income ? ArrowDownLeft : ArrowUpRight;
  return (
    <div
      className={cn(
        "p-6 sm:p-8",
        income ? "bg-income-soft text-income" : "bg-expense-soft text-expense",
      )}
    >
      <p className="flex items-center gap-2 font-medium">
        <Icon className="h-5 w-5" /> {label}
      </p>
      <p className="display mt-3 text-6xl sm:text-7xl">
        <CountUp value={value} format={inr} />
      </p>
      <p className="mt-2 text-sm">{note}</p>
    </div>
  );
}
