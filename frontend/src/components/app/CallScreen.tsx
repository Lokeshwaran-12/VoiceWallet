import { Check, Phone, PhoneOff } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Waveform } from "@/components/site/Waveform";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { direct } from "@/lib/api";
import { inr, initials } from "@/lib/format";
import type { Reminder } from "@/lib/ledger";
import { setPartyPhone, useLedger } from "@/lib/store";
import { btnBase } from "@/lib/ui";
import { cn } from "@/lib/utils";

type Phase = "phone" | "ringing" | "connected" | "setup" | "unreachable";
const RING_MS = 2400;
const PHONE = /^[+\d][\d\s-]{6,16}$/;
const light = `${btnBase} h-12 bg-navy-foreground text-navy hover:-translate-y-0.5`;

/** Places a reminder call through the Samvaad voice agent and shows how it is going. */
export function CallScreen({
  reminder,
  onClose,
}: {
  reminder: Reminder | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={reminder !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="overflow-hidden border-0 bg-navy p-0 text-navy-foreground max-sm:h-dvh max-sm:max-w-none sm:max-w-md sm:rounded-3xl">
        {reminder && <Call key={reminder.name} reminder={reminder} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function Call({ reminder, onClose }: { reminder: Reminder; onClose: () => void }) {
  const { parties } = useLedger();
  const [phase, setPhase] = useState<Phase>(reminder.phone ? "ringing" : "phone");
  const [phone, setPhone] = useState(reminder.phone ?? "");
  const [error, setError] = useState("");
  const placed = useRef(false);

  useEffect(() => {
    // One press places one call, however often this screen renders.
    if (phase !== "ringing" || placed.current) return;
    placed.current = true;
    const rung = new Promise((resolve) => window.setTimeout(resolve, RING_MS));
    const request = direct<{ status?: string; call_id?: string }>("/api/reminder/trigger", "POST", {
      party_name: reminder.name,
      phone,
    })
      .then((d): Phase => (d.call_id || d.status === "initiated" ? "connected" : "setup"))
      .catch((): Phase => "unreachable");
    void Promise.all([request, rung]).then(([result]) => setPhase(result));
  }, [phase, phone, reminder.name]);

  const savePhone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!PHONE.test(phone.trim())) {
      setError("Enter a valid phone number.");
      return;
    }
    const party = parties.find((p) => p.name === reminder.name);
    if (party) setPartyPhone(party.id, phone);
    setPhase("ringing");
  };

  const failed = phase === "setup" || phase === "unreachable";
  const title = {
    phone: `What is ${reminder.name}'s number?`,
    ringing: `Calling ${reminder.name}`,
    connected: `${reminder.name}'s phone is ringing`,
    setup: "The voice agent isn't set up yet",
    unreachable: "The voice agent can't be reached",
  }[phase];
  const note = {
    phone: "The voice agent needs a number to call. It is saved with this person.",
    ringing: "Connecting through Samvaad…",
    connected: `Samvaad is asking about ${inr(reminder.amount)}. You can close this, the call carries on.`,
    setup: "Finish the Samvaad setup on your server, or make this call yourself.",
    unreachable: "No call was placed. You can make this one yourself.",
  }[phase];

  return (
    <div className="flex min-h-[34rem] flex-col items-center justify-center px-7 py-12 text-center">
      <div className="relative flex h-40 w-40 items-center justify-center">
        {(phase === "ringing" || phase === "connected") &&
          [0, 0.65, 1.3].map((delay) => (
            <span
              key={delay}
              aria-hidden
              className={cn(
                "absolute inset-4 animate-ring rounded-full border-2",
                phase === "connected" ? "border-income" : "border-peach",
              )}
              style={{ animationDelay: `${delay}s` }}
            />
          ))}
        <span className="display flex h-28 w-28 items-center justify-center rounded-full bg-peach text-5xl text-navy">
          {initials(reminder.name)}
        </span>
        <AnimatePresence mode="popLayout">
          <motion.span
            key={phase}
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 20 }}
            className={cn(
              "absolute right-3 bottom-3 flex h-12 w-12 items-center justify-center rounded-full border-4 border-navy text-primary-foreground",
              failed ? "bg-expense" : "bg-income",
            )}
          >
            {failed ? (
              <PhoneOff className="h-5 w-5" />
            ) : phase === "connected" ? (
              <Check className="h-5 w-5" />
            ) : (
              <Phone className={cn("h-5 w-5", phase === "ringing" && "animate-ringing")} />
            )}
          </motion.span>
        </AnimatePresence>
      </div>

      <div aria-live="polite">
        <DialogTitle className="display mt-7 text-4xl">{title}</DialogTitle>
        <DialogDescription className="mx-auto mt-3 max-w-xs text-base text-navy-foreground/75">
          {note}
        </DialogDescription>
      </div>
      {phone && phase !== "phone" && (
        <p className="mt-3 tabular-nums text-navy-foreground/75">{phone}</p>
      )}
      {phase === "connected" && <Waveform bars={18} className="mt-6 h-10 text-peach" />}

      <div className="mt-8 flex w-full max-w-xs flex-col gap-2">
        {phase === "phone" && (
          <form onSubmit={savePhone} className="flex flex-col gap-3">
            <input
              type="tel"
              autoFocus
              aria-label="Phone number"
              value={phone}
              maxLength={17}
              placeholder="+91 00000 00000"
              onChange={(e) => {
                setPhone(e.target.value);
                setError("");
              }}
              className="h-12 rounded-lg border border-navy-foreground/30 bg-navy-foreground/10 px-4 text-center text-lg placeholder:text-navy-foreground/50 focus-visible:outline-2 focus-visible:outline-peach"
            />
            {error && (
              <p role="alert" className="text-sm text-peach">
                {error}
              </p>
            )}
            <button type="submit" className={light} disabled={!phone.trim()}>
              <Phone className="h-4 w-4" /> Save and call
            </button>
          </form>
        )}
        {failed && (
          <a href={`tel:${phone.replace(/[\s-]/g, "")}`} className={light}>
            <Phone className="h-4 w-4" /> Call {reminder.name} yourself
          </a>
        )}
        {phase !== "phone" && (
          <button
            type="button"
            onClick={onClose}
            className={`${btnBase} h-12 text-navy-foreground/80 hover:bg-navy-foreground/10 hover:text-navy-foreground`}
          >
            Close
          </button>
        )}
      </div>
    </div>
  );
}
