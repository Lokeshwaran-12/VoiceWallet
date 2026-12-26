import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertCircle, ChevronRight, Plus, Search } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { PageHeading } from "@/components/app/AppShell";
import { EmptyState } from "@/components/app/TransactionRow";
import { PartyAvatar } from "@/components/app/PartyAvatar";
import { CountUp } from "@/components/site/CountUp";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { inr } from "@/lib/format";
import { enrichParties } from "@/lib/ledger";
import { addParty, useLedger } from "@/lib/store";
import { btnPrimary, card, chipOff, chipOn } from "@/lib/ui";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_workspace/parties/")({
  validateSearch: z.object({
    filter: z.string().optional(),
    q: z.string().optional(),
  }),
  head: () => ({
    meta: [
      { title: "Parties — VoiceWallet" },
      { name: "description", content: "Friends, family, customers and suppliers, with what is still to collect and to pay." },
      { property: "og:title", content: "Parties — VoiceWallet" },
      { property: "og:description", content: "Friends, family, customers and suppliers, with what is still to collect and to pay." },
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

  const parties = enrichParties(raw, transactions);
  const filter: Filter = TABS.find((t) => t.key === search.filter)?.key ?? "all";
  const q = (search.q ?? "").trim().toLowerCase();
  const setFilter = (key: Filter) =>
    navigate({ to: ".", search: (prev) => ({ ...prev, filter: key === "all" ? undefined : key }), replace: true });

  const filtered = parties.filter((p) => {
    if (filter === "to_collect" && p.to_collect <= 0) return false;
    if (filter === "to_pay" && p.to_pay <= 0) return false;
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
      <PageHeading eyebrow={`${parties.length} ${parties.length === 1 ? "party" : "parties"}`} title="Parties">
        <button type="button" className={btnPrimary} onClick={() => setAdding(true)}>
          <Plus className="h-4 w-4" /> Add party
        </button>
      </PageHeading>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className={cn(card, "p-6")}>
          <p className="text-sm font-medium text-income">Money to collect</p>
          <p className="display mt-2 text-5xl text-income">
            <CountUp value={toCollect} format={inr} />
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            from {parties.filter((p) => p.to_collect > 0).length} parties
          </p>
        </div>
        <div className={cn(card, "p-6")}>
          <p className="text-sm font-medium text-expense">Money to pay</p>
          <p className="display mt-2 text-5xl text-expense">
            <CountUp value={toPay} format={inr} />
          </p>
          <p className="mt-1 text-sm text-muted-foreground">to {parties.filter((p) => p.to_pay > 0).length} parties</p>
        </div>
      </div>

      {noPhone > 0 && (
        <button
          type="button"
          onClick={() => setFilter("no_phone")}
          className="mt-4 flex w-full items-center gap-3 rounded-2xl bg-warn-soft px-5 py-3.5 text-left text-sm font-medium text-warn transition-transform hover:translate-x-0.5"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span className="min-w-0 flex-1">
            {noPhone} {noPhone === 1 ? "party needs" : "parties need"} a phone number
          </span>
          <ChevronRight className="h-4 w-4 shrink-0" />
        </button>
      )}

      <div className="mt-8 grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Search parties"
            value={search.q ?? ""}
            onChange={(e) =>
              navigate({ to: ".", search: (prev) => ({ ...prev, q: e.target.value || undefined }), replace: true })
            }
            placeholder="Search name or phone"
            className="h-12 rounded-xl bg-card pl-11 text-base"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter parties">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              aria-pressed={filter === tab.key}
              onClick={() => setFilter(tab.key)}
              className={filter === tab.key ? chipOn : chipOff}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5">
        <p className="mb-2 px-1 text-sm text-muted-foreground">
          {filtered.length} {filtered.length === 1 ? "party" : "parties"} · most recently active first
        </p>
        <div className={cn(card, "overflow-hidden")}>
          {filtered.length === 0 ? (
            <EmptyState
              title="No parties found"
              hint={
                parties.length === 0
                  ? "Add anyone you share money with, or just mention their name while recording."
                  : "Nothing matches this filter."
              }
            >
              <button type="button" className={btnPrimary} onClick={() => setAdding(true)}>
                <Plus className="h-4 w-4" /> Add party
              </button>
            </EmptyState>
          ) : (
            <ul>
              {filtered.map((p) => (
                <li key={p.id} className="border-b border-border last:border-b-0">
                  <Link
                    to="/parties/$id"
                    params={{ id: p.id }}
                    className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 px-4 py-4 transition-colors hover:bg-accent/60 sm:px-6"
                  >
                    <PartyAvatar name={p.name} />
                    <div className="min-w-0">
                      <p className="truncate font-medium">{p.name}</p>
                      <p className="truncate text-sm text-muted-foreground">
                        {p.phone ?? "No phone number"} · {p.count} {p.count === 1 ? "entry" : "entries"}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 text-right text-sm">
                      <div>
                        {p.to_collect > 0 && <p className="font-semibold text-income">{inr(p.to_collect)} to collect</p>}
                        {p.to_pay > 0 && <p className="font-semibold text-expense">{inr(p.to_pay)} to pay</p>}
                        {p.to_collect === 0 && p.to_pay === 0 && <p className="text-muted-foreground">Settled</p>}
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1" />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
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
            <DialogDescription>A friend, landlord, customer or supplier you deal with.</DialogDescription>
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
