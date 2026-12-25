import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, Check, Plus, Trash2 } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { VoiceOrb } from "@/components/app/VoiceOrb";
import { getLanguage } from "@/lib/languages";
import { blankEntry } from "@/lib/parse";
import { saveEntries, useLedger } from "@/lib/store";
import { CATEGORIES, PAYMENT_METHODS, type DraftEntry } from "@/lib/types";
import { btnGhost, btnOutline, btnPrimary } from "@/lib/ui";
import { inr } from "@/lib/format";
import { cn } from "@/lib/utils";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

async function transcribeAudio(blob: Blob): Promise<{ transcript: string; language_code: string }> {
  const form = new FormData();
  form.append("file", blob, "recording.webm");
  const res = await fetch(`${API_URL}/api/transcribe`, { method: "POST", body: form });
  if (!res.ok) throw new Error(`Saaras error ${res.status}`);
  return res.json();
}

interface DraftEntryWithValidation extends DraftEntry {
  needs_review?: boolean;
  suspicion_score?: number;
}

// Resolve date_hint using LOCAL browser time (avoids server UTC vs user timezone issue)
function resolveDateHint(hint: string | null | undefined): string {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);

  if (!hint || hint === "today") return now.toISOString();

  if (hint === "yesterday") {
    today.setDate(today.getDate() - 1);
    return today.toISOString();
  }
  if (hint === "day_before_yesterday") {
    today.setDate(today.getDate() - 2);
    return today.toISOString();
  }
  if (hint === "last_week") {
    today.setDate(today.getDate() - 7);
    return today.toISOString();
  }

  const daysAgo = hint.match(/^(\d+)_days_ago$/);
  if (daysAgo) {
    today.setDate(today.getDate() - parseInt(daysAgo[1]!));
    return today.toISOString();
  }

  const thisMonth = hint.match(/^this_month_(\d+)$/);
  if (thisMonth) {
    const d = new Date(today.getFullYear(), today.getMonth(), parseInt(thisMonth[1]!), 12, 0, 0);
    return d.toISOString();
  }

  const specific = hint.match(/^(\d{4})_(\d{1,2})_(\d{1,2})$/);
  if (specific) {
    const d = new Date(parseInt(specific[1]!), parseInt(specific[2]!) - 1, parseInt(specific[3]!), 12, 0, 0);
    return d.toISOString();
  }

  return now.toISOString();
}

function dateLabel(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
  const dStr = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const yesterday = new Date(now); yesterday.setDate(yesterday.getDate() - 1);
  const yStr = `${yesterday.getFullYear()}-${yesterday.getMonth()}-${yesterday.getDate()}`;
  if (dStr === todayStr) return "Today";
  if (dStr === yStr) return "Yesterday";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

async function extractFromBackend(transcript: string, language_code: string): Promise<DraftEntryWithValidation[]> {
  const res = await fetch(`${API_URL}/api/extract`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ transcript, language_code }),
  });
  if (!res.ok) throw new Error(`Extract error ${res.status}`);
  const data = await res.json();
  let counter = Date.now();
  return (data.items ?? []).map((item: Record<string, unknown>) => {
    const validation = item.validation as Record<string, unknown> | null;
    return {
      key: `draft-${counter++}`,
      type: (item.type === "income" ? "income" : "expense") as "income" | "expense",
      item: String(item.item ?? ""),
      amount: Number(item.amount) || 0,
      category: String(item.category ?? "Other"),
      payment_method: String(item.payment_method ?? "Cash"),
      party: String(item.party ?? ""),
      status: "paid" as const,
      original_text: String(item.original_text ?? transcript),
      resolved_timestamp: resolveDateHint(item.date_hint as string ?? null),
      needs_review: validation ? Boolean(validation.needs_review) : false,
      suspicion_score: validation ? Number(validation.suspicion_score) : 0,
    };
  });
}

type RecordingState = "idle" | "recording" | "transcribing" | "extracting";

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

const RecorderContext = createContext<{ open: (prefill?: string) => void } | null>(null);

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
  const [recordingState, setRecordingState] = useState<RecordingState>("idle");
  const [message, setMessage] = useState("");
  const [entries, setEntries] = useState<DraftEntry[]>([]);
  const [seconds, setSeconds] = useState(0);

  const mediaRecorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);

  const isRecording = recordingState === "recording";
  const isBusy = recordingState === "transcribing" || recordingState === "extracting";
  const heard = Boolean(transcript.trim());

  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [isRecording]);

  const open = useCallback((prefill?: string) => {
    setStep("speak");
    setTranscript(prefill ?? "");
    setMessage("");
    setEntries([]);
    setSeconds(0);
    setRecordingState("idle");
    setIsOpen(true);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      mediaRecorder.current?.stop();
      mediaRecorder.current = null;
      setRecordingState("idle");
    }
  }, [isOpen]);

  const startRecording = async () => {
    setMessage("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, { mimeType: "audio/webm" });
      chunks.current = [];
      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.current.push(e.data); };
      recorder.onstop = handleRecordingStop;
      recorder.start();
      mediaRecorder.current = recorder;
      setSeconds(0);
      setRecordingState("recording");
    } catch {
      setMessage("Microphone access is blocked. Allow it in your browser, or type the entry below.");
    }
  };

  const stopRecording = () => {
    mediaRecorder.current?.stop();
    mediaRecorder.current?.stream.getTracks().forEach((t) => t.stop());
  };

  const handleRecordingStop = async () => {
    setRecordingState("transcribing");
    setMessage("");
    try {
      const blob = new Blob(chunks.current, { type: "audio/webm" });
      const { transcript: text, language_code } = await transcribeAudio(blob);
      if (!text.trim()) {
        setMessage("We didn't hear anything. Tap the mic and try again.");
        setRecordingState("idle");
        return;
      }
      setTranscript(text);
      setRecordingState("extracting");
      const found = await extractFromBackend(text, language_code);
      if (found.length === 0) {
        setMessage('We couldn\'t find an amount. Say or type it with the number, like "paid 600 for auto".');
        setRecordingState("idle");
        return;
      }
      setEntries(found);
      setStep("confirm");
      setRecordingState("idle");
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Something went wrong.";
      if (msg.includes("400") || msg.includes("Saaras")) {
        setMessage("Audio not recognized. Speak clearly and try again.");
      } else if (msg.includes("network") || msg.includes("fetch")) {
        setMessage("Cannot reach server. Check your connection.");
      } else if (msg.includes("500")) {
        setMessage("Server error. Try again in a moment.");
      } else {
        setMessage("Something went wrong. Try again or type the entry below.");
      }
      setRecordingState("idle");
    }
  };

  const handleToggle = () => {
    if (isRecording) stopRecording();
    else if (!isBusy) startRecording();
  };

  const handleManualExtract = async () => {
    const text = transcript.trim();
    if (!text) return;
    setRecordingState("extracting");
    setMessage("");
    try {
      const found = await extractFromBackend(text, lang.code);
      if (found.length === 0) {
        setMessage('We couldn\'t find an amount. Say or type it with the number, like "paid 600 for auto".');
        return;
      }
      setEntries(found);
      setStep("confirm");
    } catch {
      setMessage("Something went wrong. Try again.");
    } finally {
      setRecordingState("idle");
    }
  };

  const statusText = () => {
    if (recordingState === "transcribing") return "Transcribing with Saaras…";
    if (recordingState === "extracting") return "Extracting with Gemini…";
    if (isRecording) return "Recording… tap to stop";
    if (heard) return "Tap to record again";
    return "Tap the button and start talking";
  };

  const update = (key: string, patch: Partial<DraftEntry>) =>
    setEntries((list) => list.map((e) => (e.key === key ? { ...e, ...patch } : e)));

  const valid = entries.filter((e) => Number(e.amount) > 0);

  const save = () => {
    const count = saveEntries(valid, lang.code);
    if (count === 0) return;
    toast.success(count === 1 ? "1 entry saved" : `${count} entries saved`);
    setIsOpen(false);
  };

  const value = useMemo(() => ({ open }), [open]);

  return (
    <RecorderContext.Provider value={value}>
      {children}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-h-[92dvh] gap-0 overflow-y-auto rounded-3xl border-border bg-background p-0 sm:max-w-2xl">
          <AnimatePresence mode="wait" initial={false}>
            {step === "speak" ? (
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
                  <DialogTitle className="display text-4xl sm:text-5xl">Say what moved.</DialogTitle>
                  <DialogDescription className="text-base text-muted-foreground">
                    Mention the amount, what it was for, and who it was with.
                  </DialogDescription>
                </DialogHeader>

                <div className="mt-6 rounded-3xl bg-navy px-5 pb-7 pt-4 text-navy-foreground sm:px-8">
                  <div className="flex items-center justify-between gap-3 text-xs font-medium uppercase tracking-[0.14em]">
                    <span className="inline-flex items-center gap-2">
                      <span
                        aria-hidden
                        className={cn(
                          "h-2.5 w-2.5 rounded-full",
                          isRecording ? "animate-pulse bg-expense" :
                          isBusy ? "animate-pulse bg-peach" :
                          "bg-navy-foreground/35",
                        )}
                      />
                      {isRecording ? "Recording" : isBusy ? "Processing" : heard ? "Paused" : "Ready"}
                      {isRecording && (
                        <span className="tabular-nums text-navy-foreground/60">{clock(seconds)}</span>
                      )}
                    </span>
                    <span className="text-navy-foreground/60">{lang.label}</span>
                  </div>

                  <VoiceOrb
                    listening={isRecording || isBusy}
                    disabled={isBusy}
                    onToggle={handleToggle}
                  />

                  <p className="text-center text-sm text-navy-foreground/70" aria-live="polite">
                    {statusText()}
                  </p>

                  <div className="mx-auto mt-4 flex min-h-20 max-w-md items-center justify-center text-center">
                    {isBusy ? (
                      <p className="display text-xl text-navy-foreground/70">
                        {recordingState === "transcribing" ? "Sending to Saaras v4…" : "Extracting with Gemini…"}
                      </p>
                    ) : heard ? (
                      <p className="display text-2xl leading-snug sm:text-[1.75rem]">
                        {transcript}
                      </p>
                    ) : !isRecording ? (
                      <p className="text-sm text-navy-foreground/55">
                        Try saying
                        <span className="display mt-1 block text-xl text-navy-foreground/85">
                          "Sold 12 saris to Meena for 8,400 by UPI"
                        </span>
                      </p>
                    ) : (
                      <p className="display text-xl text-navy-foreground/55">
                        Listening…
                      </p>
                    )}
                  </div>
                </div>

                {!isRecording && !isBusy && (
                  <div className="mt-5">
                    <label htmlFor="transcript" className="text-sm font-medium">
                      {heard ? "What we heard" : "Or type it"}
                    </label>
                    <Textarea
                      id="transcript"
                      value={transcript}
                      onChange={(e) => setTranscript(e.target.value)}
                      rows={2}
                      placeholder="Sold 12 saris to Meena for 8,400 by UPI and paid 600 for auto"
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
                      setEntries([blankEntry()]);
                      setStep("confirm");
                    }}
                    disabled={isBusy || isRecording}
                  >
                    Enter by hand
                  </button>
                  <button
                    type="button"
                    className={btnPrimary}
                    disabled={!heard || isBusy || isRecording}
                    onClick={handleManualExtract}
                  >
                    {recordingState === "extracting" ? "Extracting…" : "Review entries"}
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="confirm"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 16 }}
                transition={{ duration: 0.22 }}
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
                      className={cn(
                        "rounded-2xl border bg-card p-4",
                        (entry as DraftEntryWithValidation).needs_review
                          ? "border-amber-400 bg-amber-50"
                          : "border-border"
                      )}
                    >
                      {(entry as DraftEntryWithValidation).needs_review && (
                        <div className="mb-3 flex items-center gap-2 rounded-lg bg-amber-100 px-3 py-1.5 text-xs font-medium text-amber-800">
                          <span>⚠</span>
                          Prism flagged this — please verify before saving
                        </div>
                      )}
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
                                  category: t === "income" ? "Sales" : entry.category === "Sales" ? "Other" : entry.category,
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

                      {/* Date selector */}
                      <div className="mt-3">
                        <p className="text-xs font-medium text-muted-foreground mb-1">Date</p>
                        <div className="flex gap-2 flex-wrap">
                          {["Today", "Yesterday"].map((label) => {
                            const ts = label === "Today"
                              ? resolveDateHint("today")
                              : resolveDateHint("yesterday");
                            const entryLabel = dateLabel(entry.resolved_timestamp ?? new Date().toISOString());
                            const isActive = entryLabel === label;
                            return (
                              <button
                                key={label}
                                type="button"
                                onClick={() => update(entry.key, { resolved_timestamp: ts })}
                                className={cn(
                                  "h-8 rounded-lg px-3 text-xs font-medium border transition-colors",
                                  isActive
                                    ? "border-foreground bg-foreground text-background"
                                    : "border-input bg-card text-muted-foreground hover:border-foreground"
                                )}
                              >
                                {label}
                              </button>
                            );
                          })}
                          <input
                            type="date"
                            value={(entry.resolved_timestamp ?? new Date().toISOString()).split("T")[0]}
                            onChange={(e) => {
                              if (e.target.value) {
                                update(entry.key, {
                                  resolved_timestamp: new Date(e.target.value + "T12:00:00").toISOString()
                                });
                              }
                            }}
                            className="h-8 rounded-lg border border-input bg-card px-2 text-xs text-muted-foreground hover:border-foreground"
                          />
                        </div>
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
                                <SelectItem key={c} value={c}>{c}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </label>
                        <label className="text-xs font-medium text-muted-foreground">
                          Paid by
                          <Select value={entry.payment_method} onValueChange={(v) => update(entry.key, { payment_method: v })}>
                            <SelectTrigger className="mt-1 h-10 w-full text-foreground">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {PAYMENT_METHODS.map((c) => (
                                <SelectItem key={c} value={c}>{c}</SelectItem>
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
