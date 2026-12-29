import { Check, ChevronDown, Phone, PhoneOff } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Waveform } from "@/components/site/Waveform";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SERVER_URL } from "@/lib/server-address";
import { getUser } from "@/lib/store";
import { inr, initials } from "@/lib/format";
import { getLanguage, LANGUAGES } from "@/lib/languages";
import type { Reminder } from "@/lib/ledger";
import { setPartyPhone, useLedger } from "@/lib/store";
import { btnBase } from "@/lib/ui";
import { cn } from "@/lib/utils";

type Phase = "confirm" | "ringing" | "connected" | "outcome" | "setup" | "unreachable";
const RING_MS = 2500;
const PHONE = /^[+\d][\d\s-]{6,16}$/;

/** Ensure phone is in E.164 format for Samvaad (+91XXXXXXXXXX) */
function toE164(phone: string): string {
  const digits = phone.replace(/[\s\-()]/g, "");
  if (digits.startsWith("+")) return digits;
  if (digits.startsWith("91") && digits.length === 12) return `+${digits}`;
  if (digits.length === 10) return `+91${digits}`;
  return digits;
}
const light = `${btnBase} h-12 bg-navy-foreground text-navy hover:-translate-y-0.5`;

interface CallResult {
  status: string;
  call_id?: string;
  outcome?: string;
  message?: string;
}

export function CallScreen({ reminder, onClose }: { reminder: Reminder | null; onClose: () => void }) {
  return (
    <Dialog open={reminder !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="overflow-hidden border-0 bg-navy p-0 text-navy-foreground max-sm:h-dvh max-sm:max-w-none sm:max-w-md sm:rounded-3xl">
        {reminder && <Call key={reminder.name} reminder={reminder} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function Call({ reminder, onClose }: { reminder: Reminder; onClose: () => void }) {
  const { parties, language } = useLedger();
  const defaultLang = getLanguage(language);
  const [phase, setPhase] = useState<Phase>("confirm");
  const [phone, setPhone] = useState(reminder.phone ?? "");
  const [callLang, setCallLang] = useState(defaultLang.speech);
  const [showLangPicker, setShowLangPicker] = useState(false);
  const [phoneError, setPhoneError] = useState("");
  const [result, setResult] = useState<CallResult | null>(null);
  const placed = useRef(false);

  // Place the call when ringing phase starts
  useEffect(() => {
    if (phase !== "ringing" || placed.current) return;
    placed.current = true;

    const rung = new Promise<void>((res) => window.setTimeout(res, RING_MS));

    const triggerCall = async (): Promise<Phase> => {
      try {
        const user = getUser();
        const res = await fetch(`${SERVER_URL}/api/reminder/trigger`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "ngrok-skip-browser-warning": "1",
            ...(user ? { "X-User": user } : {}),
          },
          body: JSON.stringify({
            party_name: reminder.name,
            phone: toE164(phone.trim()),
            language: callLang,
            // Always pass amount so backend skips unpaid-dues DB lookup
            amount: reminder.amount > 0 ? reminder.amount : 100,
            message: `${reminder.name} owes ${inr(reminder.amount)}`,
          }),
        });
        const data = await res.json() as CallResult & { detail?: string };
        setResult(data);
        if (data.call_id || data.status === "initiated") return "connected";
        if (data.status === "setup_required") return "setup";
        if (res.status === 409) {
          // Already called today — log and proceed (backend fixed to allow, but handle gracefully)
          return "unreachable";
        }
        return "unreachable";
      } catch {
        return "unreachable";
      }
    };

    void Promise.all([triggerCall(), rung]).then(([p]) => setPhase(p));
  }, [phase, phone, callLang, reminder.name, reminder.amount]);

  const confirmCall = (e: React.FormEvent) => {
    e.preventDefault();
    if (!PHONE.test(phone.trim())) {
      setPhoneError("Enter a valid number, e.g. +91 98765 43210");
      return;
    }
    const party = parties.find((p) => p.name === reminder.name);
    if (party) setPartyPhone(party.id, phone.trim());
    setPhase("ringing");
  };

  const failed = phase === "setup" || phase === "unreachable";
  const selectedLang = getLanguage(callLang);

  return (
    <div className="flex min-h-[36rem] flex-col items-center justify-center px-7 py-10 text-center">
      {/* Avatar */}
      <div className="relative flex h-36 w-36 items-center justify-center">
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
        <span className="display flex h-24 w-24 items-center justify-center rounded-full bg-peach text-5xl text-navy">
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
              "absolute right-2 bottom-2 flex h-10 w-10 items-center justify-center rounded-full border-4 border-navy text-primary-foreground",
              failed ? "bg-expense" : phase === "connected" ? "bg-income" : "bg-peach text-navy",
            )}
          >
            {failed ? <PhoneOff className="h-4 w-4" /> :
             phase === "connected" ? <Check className="h-4 w-4" /> :
             <Phone className={cn("h-4 w-4", phase === "ringing" && "animate-ringing")} />}
          </motion.span>
        </AnimatePresence>
      </div>

      {/* Title */}
      <div aria-live="polite" className="mt-6">
        <DialogTitle className="display text-3xl">
          {phase === "confirm" ? `Call ${reminder.name}` :
           phase === "ringing" ? `Calling ${reminder.name}…` :
           phase === "connected" ? "Call placed" :
           phase === "setup" ? "Agent not configured" :
           phase === "unreachable" ? "Could not reach agent" : ""}
        </DialogTitle>
        <DialogDescription className="mx-auto mt-2 max-w-xs text-sm text-navy-foreground/70">
          {phase === "confirm" ? `Samvaad will call in ${selectedLang.label} and remind about ${inr(reminder.amount)}` :
           phase === "ringing" ? "Connecting via Samvaad…" :
           phase === "connected" ? `${reminder.name} is being reminded about ${inr(reminder.amount)}. You can close this.` :
           phase === "setup" ? "Check your Samvaad configuration on the server." :
           phase === "unreachable" ? "No call was placed. Call them yourself or try again." : ""}
        </DialogDescription>
      </div>

      {phase === "connected" && <Waveform bars={18} className="mt-5 h-9 text-peach" />}

      {/* Confirm screen */}
      <AnimatePresence mode="wait">
        {phase === "confirm" && (
          <motion.form
            key="confirm"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onSubmit={confirmCall}
            className="mt-7 flex w-full max-w-xs flex-col gap-3"
          >
            {/* Amount pill */}
            <div className="rounded-2xl bg-peach/20 px-4 py-2.5 text-sm text-navy-foreground/80">
              Reminder: <span className="font-semibold text-peach">{inr(reminder.amount)}</span> owed by {reminder.name}
            </div>

            {/* Phone number */}
            <div>
              <input
                type="tel"
                autoFocus
                aria-label="Phone number"
                value={phone}
                maxLength={17}
                placeholder="+91 00000 00000"
                onChange={(e) => { setPhone(e.target.value); setPhoneError(""); }}
                className="h-12 w-full rounded-xl border border-navy-foreground/30 bg-navy-foreground/10 px-4 text-center text-base placeholder:text-navy-foreground/40 focus-visible:outline-2 focus-visible:outline-peach"
              />
              {phoneError && <p role="alert" className="mt-1 text-xs text-peach">{phoneError}</p>}
            </div>

            {/* Language selector */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowLangPicker((v) => !v)}
                className="flex h-11 w-full items-center justify-between rounded-xl border border-navy-foreground/30 bg-navy-foreground/10 px-4 text-sm"
              >
                <span className="flex items-center gap-2">
                  <span>{selectedLang.script}</span>
                  <span>Call in {selectedLang.label}</span>
                </span>
                <ChevronDown className="h-4 w-4 text-navy-foreground/50" />
              </button>
              {showLangPicker && (
                <div className="absolute inset-x-0 top-12 z-10 max-h-48 overflow-y-auto rounded-xl border border-navy-foreground/20 bg-navy shadow-lg">
                  {LANGUAGES.map((l) => (
                    <button
                      key={l.code}
                      type="button"
                      onClick={() => { setCallLang(l.speech); setShowLangPicker(false); }}
                      className={cn(
                        "flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-navy-foreground/10",
                        l.speech === callLang && "text-peach",
                      )}
                    >
                      <span>{l.script}</span>
                      <span>{l.label}</span>
                      {l.speech === callLang && <Check className="ml-auto h-3.5 w-3.5" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button type="submit" className={light} disabled={!phone.trim()}>
              <Phone className="h-4 w-4" /> Place call
            </button>
            <button type="button" onClick={onClose}
              className={`${btnBase} h-11 text-sm text-navy-foreground/70 hover:bg-navy-foreground/10`}>
              Cancel
            </button>
          </motion.form>
        )}

        {/* Failed state */}
        {failed && (
          <motion.div
            key="failed"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-7 flex w-full max-w-xs flex-col gap-2"
          >
            {phone && (
              <a href={`tel:${phone.replace(/[\s-]/g, "")}`} className={light}>
                <Phone className="h-4 w-4" /> Call {reminder.name} yourself
              </a>
            )}
            <button type="button" onClick={() => { placed.current = false; setPhase("confirm"); }}
              className={`${btnBase} h-11 text-navy-foreground/70 hover:bg-navy-foreground/10`}>
              Try again
            </button>
            <button type="button" onClick={onClose}
              className={`${btnBase} h-11 text-sm text-navy-foreground/50 hover:bg-navy-foreground/10`}>
              Close
            </button>
          </motion.div>
        )}

        {/* Connected / ringing close */}
        {(phase === "connected" || phase === "ringing") && (
          <motion.div
            key="calling"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-7 w-full max-w-xs"
          >
            <p className="mb-3 tabular-nums text-sm text-navy-foreground/60">{phone}</p>
            <button type="button" onClick={onClose}
              className={`${btnBase} h-12 w-full text-navy-foreground/80 hover:bg-navy-foreground/10`}>
              Close — call carries on
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
