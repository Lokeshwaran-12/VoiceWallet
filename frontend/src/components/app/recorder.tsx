import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, CalendarDays, Check, Plus, Sparkles, Target, Trash2 } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { VoiceOrb } from "@/components/app/VoiceOrb";
import { Waveform } from "@/components/site/Waveform";
import { dayKey } from "@/lib/ledger";
import { getLanguage } from "@/lib/languages";
import { blankEntry } from "@/lib/parse";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

async function transcribeAudio(blob: Blob): Promise<{ transcript: string; language_code: string }> {
  const form = new FormData();
  form.append("file", blob, "recording.webm");
  const res = await fetch(`${API_URL}/api/transcribe`, { method: "POST", body: form });
  if (!res.ok) throw new Error(`Saaras error ${res.status}`);
  return res.json();
}

async function extractFromBackend(transcript: string, language_code: string): Promise<DraftEntry[]> {
  const res = await fetch(`${API_URL}/api/extract`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ transcript, language_code }),
  });
  if (!res.ok) throw new Error(`Extract error ${res.status}`);
  const data = await res.json();
  let counter = Date.now();
  return (data.items ?? []).map((item: Record<string, unknown>) => ({
    key: `draft-${counter++}`,
    type: (item.type === "income" ? "income" : "expense") as "income" | "expense",
    item: String(item.item ?? ""),
    amount: Number(item.amount) || 0,
    category: String(item.category ?? "Other"),
    payment_method: String(item.payment_method ?? "Cash"),
    party: String(item.party ?? ""),
    status: "paid" as const,
    original_text: String(item.original_text ?? transcript),
    date: item.date_hint ? resolveDateHint(String(item.date_hint)) : undefined,
  }));
}

function resolveDateHint(hint: string): string {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
  if (!hint || hint === "today") return dayKey(now);
  if (hint === "yesterday") { today.setDate(today.getDate() - 1); return dayKey(today); }
  if (hint === "last_week") { today.setDate(today.getDate() - 7); return dayKey(today); }
  const daysAgo = hint.match(/^(\d+)_days_ago$/);
  if (daysAgo) { today.setDate(today.getDate() - parseInt(daysAgo[1]!)); return dayKey(today); }
  const thisMonth = hint.match(/^this_month_(\d+)$/);
  if (thisMonth) return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(parseInt(thisMonth[1]!)).padStart(2,"0")}`;
  return dayKey(now);
}
import { saveEntries, savePlans, useLedger } from "@/lib/store";
import { CATEGORIES, PAYMENT_METHODS, type DraftEntry } from "@/lib/types";
import { btnGhost, btnOutline, btnPrimary } from "@/lib/ui";
import { inr } from "@/lib/format";
import { cn } from "@/lib/utils";

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

interface RecorderApi {
  /** Opens the recorder on the speak step. */
  open: (prefill?: string) => void;
  /** Opens straight on the confirm step with entries found elsewhere, such as a scanned receipt. */
  review: (entries: DraftEntry[]) => void;
}
const RecorderContext = createContext<RecorderApi | null>(null);

const INCOME_CATEGORIES = ["Sales", "Salary", "Income"];
const dayBefore = (now: Date) => {
  const d = new Date(now);
  d.setDate(d.getDate() - 1);
  return dayKey(d);
};

export function useRecorder() {
  const ctx = useContext(RecorderContext);
  if (!ctx) throw new Error("useRecorder must be used inside RecorderProvider");
  return ctx;
}

export function RecorderProvider({ children }: { children: ReactNode }) {
  const { language } = useLedger();
  const lang = getLanguage(language);
  const [isOpen, setIsOpen] = useState(false);
  const [step, setStep] = useState<"speak" | "confirm">("speak");
  const [transcript, setTranscript] = useState("");
  const [interim, setInterim] = useState("");
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(true);
  const [message, setMessage] = useState("");
  const [entries, setEntries] = useState<DraftEntry[]>([]);
  const [seconds, setSeconds] = useState(0);
  const [stage, setStage] = useState<"transcribing" | "extracting" | null>(null);
  const timers = useRef<number[]>([]);
  const mediaRecorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const heard = Boolean(transcript.trim());

  useEffect(() => {
    if (!listening) return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [listening]);

  const stop = useCallback(() => {
    mediaRecorder.current?.stop();
    mediaRecorder.current?.stream.getTracks().forEach((t) => t.stop());
    setListening(false);
  }, []);

  const open = useCallback((prefill?: string) => {
    setStep("speak");
    setTranscript(prefill ?? "");
    setInterim("");
    setMessage("");
    setEntries([]);
    setSeconds(0);
    setStage(null);
    setSupported(Boolean(getRecognition()));
    setIsOpen(true);
  }, []);

  const review = useCallback((found: DraftEntry[]) => {
    setTranscript("");
    setInterim("");
    setMessage("");
    setSeconds(0);
    setStage(null);
    setEntries(found.length > 0 ? found : [blankEntry()]);
    setStep("confirm");
    setIsOpen(true);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      mediaRecorder.current?.stop();
      mediaRecorder.current = null;
      setListening(false);
      timers.current.forEach((id) => window.clearTimeout(id));
      timers.current = [];
      setStage(null);
    }
  }, [isOpen]);

  const start = async () => {
    setMessage("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, { mimeType: "audio/webm" });
      chunks.current = [];
      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.current.push(e.data); };
      recorder.onstop = async () => {
        setStage("transcribing");
        try {
          const blob = new Blob(chunks.current, { type: "audio/webm" });
          const { transcript: text, language_code } = await transcribeAudio(blob);
          if (!text.trim()) { setMessage("We didn't hear anything. Tap the mic and try again."); setStage(null); return; }
          setTranscript(text);
          setStage("extracting");
          const found = await extractFromBackend(text, language_code);
          if (found.length === 0) { setMessage('We couldn\'t find an amount. Say or type it with the number.'); setStage(null); return; }
          setMessage(""); setEntries(found); setStep("confirm"); setStage(null);
        } catch { setMessage("Something went wrong. Try again or type the entry below."); setStage(null); }
      };
      recorder.start();
      mediaRecorder.current = recorder;
      setSeconds(0); setListening(true);
    } catch { setMessage("Microphone access is blocked. Allow it in your browser, or type the entry below."); }
  };

  const extract = () => {
    stop();
    const text = transcript.trim();
    if (!text) { setMessage('We couldn\'t find an amount. Say or type it with the number, like "paid 600 for auto".'); return; }
    setMessage("");
    setStage("extracting");
    extractFromBackend(text, lang.speech).then((found) => {
      if (found.length === 0) { setMessage('We couldn\'t find an amount.'); setStage(null); return; }
      setEntries(found); setStep("confirm"); setStage(null);
    }).catch(() => { setMessage("Something went wrong. Try again."); setStage(null); });
    setStage("transcribing");
    timers.current = [
      window.setTimeout(() => setStage("extracting"), 750),
      window.setTimeout(() => {
        setEntries(found);
        setStep("confirm");
        setStage(null);
      }, 1600),
    ];
  };

  const update = (key: string, patch: Partial<DraftEntry>) =>
    setEntries((list) => list.map((e) => (e.key === key ? { ...e, ...patch } : e)));

  const valid = entries.filter((e) => Number(e.amount) > 0);

  const save = () => {
    const planned = savePlans(valid);
    const count = saveEntries(
      valid.filter((e) => !e.plan),
      lang.code,
    );
    if (count + planned === 0) return;
    if (count > 0) toast.success(count === 1 ? "1 entry saved" : `${count} entries saved`);
    if (planned > 0) toast.success(planned === 1 ? "Added to Track" : `${planned} plans added to Track`);
    setIsOpen(false);
  };

  const value = useMemo(() => ({ open, review }), [open, review]);

  return (
    <RecorderContext.Provider value={value}>
      {children}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-h-[92dvh] gap-0 overflow-y-auto rounded-3xl border-border bg-background p-0 sm:max-w-2xl">
          <AnimatePresence mode="wait" initial={false}>
            {stage ? (
              <motion.div
                key="processing"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.03 }}
                transition={{ duration: 0.22 }}
                className="p-6 sm:p-9"
              >
                <DialogHeader className="text-left">
                  <p className="eyebrow">One moment</p>
                  <DialogTitle className="display text-4xl sm:text-5xl">Writing it down.</DialogTitle>
                  <DialogDescription className="sr-only">Your entry is being read.</DialogDescription>
                </DialogHeader>
                <div
                  role="status"
                  className="mt-6 flex min-h-72 flex-col items-center justify-center gap-6 rounded-3xl bg-navy px-6 py-10 text-navy-foreground"
                >
                  <AnimatePresence mode="wait">
                    {stage === "transcribing" ? (
                      <motion.div
                        key="t"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        className="flex flex-col items-center gap-5"
                      >
                        <Waveform bars={24} className="h-14 text-peach" />
                        <p className="text-lg font-medium">Transcribing with Saaras…</p>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="e"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        className="flex w-full max-w-xs flex-col items-center gap-5"
                      >
                        <div aria-hidden className="w-full space-y-2.5">
                          {[0, 1, 2].map((i) => (
                            <span
                              key={i}
                              className="block h-3 animate-shimmer rounded-full bg-lavender"
                              style={{ animationDelay: `${i * 0.18}s`, width: `${100 - i * 18}%` }}
                            />
                          ))}
                        </div>
                        <p className="inline-flex items-center gap-2 text-lg font-medium">
                          <Sparkles className="h-5 w-5 text-lavender" /> Extracting with Gemini…
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                  <p className="max-w-sm text-center text-sm text-navy-foreground/65">“{`${transcript} ${interim}`.trim()}”</p>
                </div>
              </motion.div>
            ) : step === "speak" ? (
              <motion.div
                key="speak"
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.22 }}
                className="p-6 sm:p-9"
              >
                <DialogHeader className="text-left">
                  <p className="eyebrow">Listening in {lang.label}</p>
                  <DialogTitle className="display text-4xl sm:text-5xl">Say what you spent or earned.</DialogTitle>
                  <DialogDescription className="text-base text-muted-foreground">
                    Mention the amount, what it was for, and who it was with.
                  </DialogDescription>
                </DialogHeader>

                <div className="voice-panel mt-6 rounded-3xl border border-border px-5 pt-4 pb-6 sm:px-7">
                  <div className="flex items-center justify-between gap-3 text-xs font-medium tracking-[0.14em] uppercase">
                    <span className="inline-flex items-center gap-2">
                      <span
                        aria-hidden
                        className={cn("h-2.5 w-2.5 rounded-full", listening ? "animate-pulse bg-expense" : "bg-foreground/30")}
                      />
                      {listening ? "Live" : heard ? "Paused" : "Ready"}
                      <span className="text-muted-foreground tabular-nums">{clock(seconds)}</span>
                    </span>
                    <span className="text-muted-foreground">{lang.label}</span>
                  </div>

                  <div className="mt-2 grid items-center gap-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-6">
                    <div>
                      <VoiceOrb listening={listening} disabled={!supported} onToggle={listening ? stop : start} />
                      <p className="text-center text-sm text-muted-foreground" aria-live="polite">
                        {!supported
                          ? "Voice isn't available here. Type below."
                          : listening
                            ? "Listening… tap to stop"
                            : heard
                              ? "Tap to keep talking"
                              : "Tap to speak"}
                      </p>
                    </div>
                    <div className="flex min-h-32 items-center rounded-2xl border border-border bg-card p-5 shadow-soft sm:min-h-52">
                      {heard ? (
                        <p className="display text-2xl leading-snug">
                          {transcript} <span className="text-muted-foreground">{interim}</span>
                          {listening && (
                            <span
                              aria-hidden
                              className="ml-1 inline-block h-6 w-0.5 translate-y-1 animate-pulse rounded-full bg-peach"
                            />
                          )}
                        </p>
                      ) : (
                        <p>
                          <span className="voice-text display text-2xl leading-snug sm:text-3xl">
                            Speak to see your words appear here…
                          </span>
                          <span className="mt-3 block text-sm text-muted-foreground">
                            Try “Paid 600 for auto and had chai for 30”
                          </span>
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {!listening && (
                  <div className="mt-5">
                    <label htmlFor="transcript" className="text-sm font-medium">
                      {heard ? "What we heard" : "Or type it"}
                    </label>
                    <Textarea
                      id="transcript"
                      value={transcript}
                      onChange={(e) => {
                        setTranscript(e.target.value);
                        setInterim("");
                      }}
                      rows={2}
                      placeholder="Received salary 45,000, spent 1,200 on groceries"
                      className="mt-2 resize-none rounded-xl bg-card text-base"
                    />
                  </div>
                )}
                {message && (
                  <p role="alert" className="mt-3 text-sm text-expense">
                    {message}
                  </p>
                )}

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    className={btnGhost}
                    onClick={() => {
                      stop();
                      setEntries([blankEntry()]);
                      setStep("confirm");
                    }}
                  >
                    Enter by hand
                  </button>
                  <button
                    type="button"
                    className={btnPrimary}
                    disabled={!`${transcript}${interim}`.trim()}
                    onClick={extract}
                  >
                    Review entries
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="confirm"
                initial={{ opacity: 0, y: 24, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: 16 }}
                transition={{ type: "spring", stiffness: 260, damping: 26 }}
                className="p-6 sm:p-9"
              >
                <DialogHeader className="text-left">
                  <p className="eyebrow">Check before saving</p>
                  <DialogTitle className="display text-4xl sm:text-5xl">
                    {entries.length === 1 ? "One entry found." : `${entries.length} entries found.`}
                  </DialogTitle>
                  <DialogDescription className="text-base text-muted-foreground">
                    Fix anything that looks off. Nothing is saved until you confirm.
                  </DialogDescription>
                </DialogHeader>

                <ul className="mt-6 space-y-3">
                  {entries.map((entry, i) => (
                    <motion.li
                      key={entry.key}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.06 * i }}
                      className="rounded-2xl border border-border bg-card p-4"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="inline-flex rounded-full bg-muted p-1" role="group" aria-label="Entry type">
                          {(["income", "expense"] as const).map((t) => (
                            <button
                              key={t}
                              type="button"
                              aria-pressed={entry.type === t}
                              onClick={() =>
                                update(entry.key, {
                                  type: t,
                                  category: INCOME_CATEGORIES.includes(entry.category) === (t === "income") ? entry.category : t === "income" ? "Income" : "Other",
                                })
                              }
                              className={cn(
                                "h-8 rounded-full px-4 text-sm font-medium transition-colors",
                                entry.type === t
                                  ? t === "income"
                                    ? "bg-income text-primary-foreground"
                                    : "bg-expense text-primary-foreground"
                                  : "text-muted-foreground hover:text-foreground",
                              )}
                            >
                              {t === "income" ? "Money in" : "Money out"}
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          aria-label={`Remove entry ${i + 1}`}
                          onClick={() => setEntries((list) => list.filter((e) => e.key !== entry.key))}
                          className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-expense-soft hover:text-expense"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_9rem]">
                        <label className="text-xs font-medium text-muted-foreground">
                          What was it
                          <Input
                            value={entry.item}
                            onChange={(e) => update(entry.key, { item: e.target.value })}
                            placeholder="Item or service"
                            maxLength={80}
                            className="mt-1 h-10 text-base text-foreground"
                          />
                        </label>
                        <label className="text-xs font-medium text-muted-foreground">
                          Amount (₹)
                          <Input
                            type="number"
                            inputMode="decimal"
                            min={0}
                            value={entry.amount || ""}
                            onChange={(e) => update(entry.key, { amount: Math.max(0, Number(e.target.value)) })}
                            placeholder="0"
                            className="mt-1 h-10 text-base font-semibold text-foreground"
                          />
                        </label>
                      </div>

                      {entry.plan && (
                        <div
                          role="group"
                          aria-label="Track as"
                          className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-indigo-soft px-3 py-2"
                        >
                          <span className="mr-1 inline-flex items-center gap-1.5 text-sm font-medium text-indigo">
                            <Target className="h-4 w-4" /> Goes to Track as
                          </span>
                          {(
                            [
                              ["due", "Payment due"],
                              ["emi", "Monthly EMI"],
                              ["goal", "Savings goal"],
                            ] as const
                          ).map(([kind, label]) => (
                            <button
                              key={kind}
                              type="button"
                              aria-pressed={entry.plan === kind}
                              onClick={() => update(entry.key, { plan: kind })}
                              className={cn(
                                "h-8 rounded-full px-3 text-sm font-medium transition-colors",
                                entry.plan === kind ? "bg-indigo text-indigo-foreground" : "text-indigo hover:bg-card",
                              )}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Date">
                        <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                          <CalendarDays className="h-3.5 w-3.5" /> {entry.plan ? "Due on" : "Date"}
                        </span>
                        {!entry.plan &&
                          (
                          [
                            ["Today", dayKey(new Date())],
                            ["Yesterday", dayBefore(new Date())],
                          ] as const
                        ).map(([label, key]) => (
                          <button
                            key={label}
                            type="button"
                            aria-pressed={entry.date === key}
                            onClick={() => update(entry.key, { date: key })}
                            className={cn(
                              "h-9 rounded-full border px-4 text-sm font-medium transition-colors",
                              entry.date === key
                                ? "border-foreground bg-foreground text-background"
                                : "border-border bg-card text-muted-foreground hover:border-foreground hover:text-foreground",
                            )}
                          >
                            {label}
                          </button>
                        ))}
                        <Input
                          type="date"
                          aria-label="Custom date"
                          value={entry.date}
                          {...(entry.plan ? { min: dayKey(new Date()) } : { max: dayKey(new Date()) })}
                          onChange={(e) => e.target.value && update(entry.key, { date: e.target.value })}
                          className="h-9 w-auto text-sm text-foreground"
                        />
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <label className="text-xs font-medium text-muted-foreground">
                          Category
                          <Select value={entry.category} onValueChange={(v) => update(entry.key, { category: v })}>
                            <SelectTrigger className="mt-1 h-10 w-full text-foreground">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {CATEGORIES.map((c) => (
                                <SelectItem key={c} value={c}>
                                  {c}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </label>
                        <label className="text-xs font-medium text-muted-foreground">
                          Paid by
                          <Select
                            value={entry.payment_method}
                            onValueChange={(v) => update(entry.key, { payment_method: v })}
                          >
                            <SelectTrigger className="mt-1 h-10 w-full text-foreground">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {PAYMENT_METHODS.map((c) => (
                                <SelectItem key={c} value={c}>
                                  {c}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </label>
                        <label className="text-xs font-medium text-muted-foreground">
                          Party
                          <Input
                            value={entry.party}
                            onChange={(e) => update(entry.key, { party: e.target.value })}
                            placeholder="Optional"
                            maxLength={60}
                            className="mt-1 h-10 text-foreground"
                          />
                        </label>
                        <label className="text-xs font-medium text-muted-foreground">
                          Status
                          <Select
                            value={entry.status}
                            onValueChange={(v) => update(entry.key, { status: v === "unpaid" ? "unpaid" : "paid" })}
                          >
                            <SelectTrigger className="mt-1 h-10 w-full text-foreground">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="paid">Settled</SelectItem>
                              <SelectItem value="unpaid">Unpaid</SelectItem>
                            </SelectContent>
                          </Select>
                        </label>
                      </div>
                    </motion.li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={() => setEntries((list) => [...list, blankEntry()])}
                  className="mt-3 inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <Plus className="h-4 w-4" /> Add another entry
                </button>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
                  <button type="button" className={btnOutline} onClick={() => setStep("speak")}>
                    <ArrowLeft className="h-4 w-4" /> Back
                  </button>
                  <button type="button" className={btnPrimary} disabled={valid.length === 0} onClick={save}>
                    <Check className="h-4 w-4" />
                    {valid.length === 0
                      ? "Add an amount to save"
                      : `Save ${valid.length === 1 ? "entry" : `${valid.length} entries`} · ${inr(valid.reduce((s, e) => s + Number(e.amount), 0))}`}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </DialogContent>
      </Dialog>
    </RecorderContext.Provider>
  );
}
