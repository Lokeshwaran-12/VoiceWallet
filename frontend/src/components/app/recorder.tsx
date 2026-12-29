import { ArrowLeft, ArrowRight, Check, Plus } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { EntryCard } from "@/components/app/EntryCard";
import { VoiceOrb } from "@/components/app/VoiceOrb";
import { Waveform } from "@/components/site/Waveform";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { serverReady } from "@/lib/api";
import { extractEntries, transcribe } from "@/lib/extract";
import { inr } from "@/lib/format";
import { getLanguage } from "@/lib/languages";
import { blankEntry, parseEntries } from "@/lib/parse";
import { saveEntries, savePlans, useLedger } from "@/lib/store";
import type { DraftEntry } from "@/lib/types";
import { btnGhost, btnOutline, btnPrimary } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { useVoiceCapture } from "@/lib/voice";

const NO_AMOUNT =
  'We couldn\'t find an amount. Say or type it with the number, like "paid 600 for auto".';
const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

interface RecorderApi {
  /** Opens the recorder on the speak step. */
  open: (prefill?: string) => void;
  /** Opens straight on the confirm step with entries found elsewhere, such as a scanned receipt. */
  review: (entries: DraftEntry[]) => void;
}
const RecorderContext = createContext<RecorderApi | null>(null);

export function useRecorder() {
  const ctx = useContext(RecorderContext);
  if (!ctx) throw new Error("useRecorder must be used inside RecorderProvider");
  return ctx;
}

type Stage = "transcribing" | "extracting" | "reading";
const STAGE_TEXT: Record<Stage, string> = {
  transcribing: "Listening…",
  extracting: "Understanding your entries…",
  reading: "Picking out each entry…",
};

export function RecorderProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [start, setStart] = useState<{ id: number; prefill: string; entries: DraftEntry[] }>({
    id: 0,
    prefill: "",
    entries: [],
  });

  const begin = useCallback((prefill: string, entries: DraftEntry[]) => {
    setStart((s) => ({ id: s.id + 1, prefill, entries }));
    setIsOpen(true);
  }, []);
  const value = useMemo<RecorderApi>(
    () => ({
      open: (prefill) => begin(prefill ?? "", []),
      review: (found) => begin("", found.length > 0 ? found : [blankEntry()]),
    }),
    [begin],
  );

  return (
    <RecorderContext.Provider value={value}>
      {children}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="block max-h-[92dvh] gap-0 overflow-x-hidden overflow-y-auto border-border bg-background p-0 max-sm:top-auto max-sm:bottom-0 max-sm:translate-y-0 max-sm:rounded-t-3xl sm:max-w-2xl sm:rounded-3xl">
          <Recorder
            key={start.id}
            prefill={start.prefill}
            found={start.entries}
            onDone={() => setIsOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </RecorderContext.Provider>
  );
}

const slide = {
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -14 },
  transition: { duration: 0.22 },
};

function Recorder({
  prefill,
  found,
  onDone,
}: {
  prefill: string;
  found: DraftEntry[];
  onDone: () => void;
}) {
  const { language } = useLedger();
  const lang = getLanguage(language);
  const [step, setStep] = useState<"speak" | "confirm">(found.length > 0 ? "confirm" : "speak");
  const [entries, setEntries] = useState(found);
  const [transcript, setTranscript] = useState(prefill);
  const [message, setMessage] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [stage, setStage] = useState<Stage | null>(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const fail = (text: string) => {
    setMessage(text);
    setStage(null);
  };

  /** Splits a sentence into entries: Gemini first, the reader on this device if it can't answer. */
  const extract = async (sentence: string, speech: string) => {
    const text = sentence.trim();
    if (!text) return fail(NO_AMOUNT);
    setMessage("");
    let list: DraftEntry[] | null = null;
    if (await serverReady()) {
      setStage("extracting");
      list = await extractEntries(text, speech).catch(() => null);
    }
    if (!alive.current) return;
    if (!list) {
      setStage("reading");
      await wait(700);
      list = parseEntries(text);
    }
    if (!alive.current) return;
    if (list.length === 0) return fail(NO_AMOUNT);
    setEntries(list);
    setStage(null);
    setStep("confirm");
  };

  const voice = useVoiceCapture(lang.speech, {
    onError: fail,
    onText: (text) => {
      setTranscript(text);
      void extract(text, lang.speech);
    },
    onAudio: async (blob, chunks, durationMs) => {
      setStage("transcribing");
      try {
        const heard = await transcribe(blob, chunks, durationMs);
        if (!alive.current) return;
        if (!heard.text) return fail("We didn't hear anything. Tap the mic and try again.");
        setTranscript(heard.text);
        await extract(heard.text, heard.language);
      } catch {
        if (alive.current)
          fail("That recording couldn't be read. Try again, or type the entry below.");
      }
    },
  });
  const { listening } = voice;

  useEffect(() => {
    if (!listening) return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [listening]);

  const record = () => {
    setMessage("");
    setSeconds(0);
    setTranscript("");
    void voice.start();
  };

  const valid = entries.filter((e) => Number(e.amount) > 0);
  const total = valid.reduce((s, e) => s + Number(e.amount), 0);

  const save = () => {
    const planned = savePlans(valid);
    const count = saveEntries(
      valid.filter((e) => !e.plan),
      lang.code,
    );
    if (count + planned === 0) return;
    if (count > 0) toast.success(count === 1 ? "1 entry saved" : `${count} entries saved`);
    if (planned > 0)
      toast.success(planned === 1 ? "Added to Track" : `${planned} plans added to Track`);
    onDone();
  };

  const words = listening ? voice.live : transcript;

  return (
    <AnimatePresence mode="wait" initial={false}>
      {stage ? (
        <motion.div key="working" {...slide} className="p-5 sm:p-8">
          <DialogHeader className="pr-8 text-left">
            <DialogTitle className="display text-4xl sm:text-5xl">Writing it down</DialogTitle>
            <DialogDescription className="text-base text-muted-foreground">
              You check everything before it is saved.
            </DialogDescription>
          </DialogHeader>
          <Working stage={stage} transcript={transcript} />
        </motion.div>
      ) : step === "speak" ? (
        <motion.div key="speak" {...slide} className="p-5 sm:p-8">
          <DialogHeader className="pr-8 text-left">
            <DialogTitle className="display text-4xl sm:text-5xl">
              Say what you spent or earned
            </DialogTitle>
            <DialogDescription className="text-base text-muted-foreground">
              The amount, what it was for, and who it was with.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-5 overflow-hidden rounded-3xl bg-navy px-5 pt-4 pb-6 text-navy-foreground">
            <div className="flex items-center justify-between text-sm">
              <span className="inline-flex items-center gap-2">
                <span
                  aria-hidden
                  className={cn(
                    "h-2.5 w-2.5 rounded-full",
                    listening ? "animate-pulse bg-expense" : "bg-navy-foreground/35",
                  )}
                />
                {listening ? "Recording" : "Ready"}
                <span className="text-navy-foreground/70 tabular-nums">{clock(seconds)}</span>
              </span>
              <span className="text-navy-foreground/80">{lang.native}</span>
            </div>
            <VoiceOrb
              listening={listening}
              stream={voice.stream}
              onToggle={listening ? voice.stop : record}
            />
            <p className="text-center font-medium" aria-live="polite">
              {listening
                ? "Tap when you're done"
                : transcript
                  ? "Tap to say it again"
                  : "Tap and speak"}
            </p>
            <p className="display mx-auto mt-3 flex min-h-16 max-w-md items-center justify-center text-center text-2xl leading-snug">
              {words ? (
                <span>
                  {words.split(" ").map((w, i) => (
                    <motion.span key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                      {w}{" "}
                    </motion.span>
                  ))}
                </span>
              ) : (
                <span className="text-navy-foreground/70">
                  “Paid 600 for auto and had chai for 30”
                </span>
              )}
            </p>
          </div>

          {!listening && (
            <div className="mt-5">
              <label htmlFor="transcript" className="text-sm font-medium">
                {transcript ? "Fix anything that was misheard" : "Or type it"}
              </label>
              <Textarea
                id="transcript"
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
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

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              className={btnGhost}
              onClick={() => {
                voice.cancel();
                setEntries([blankEntry()]);
                setStep("confirm");
              }}
            >
              Enter by hand
            </button>
            <button
              type="button"
              className={btnPrimary}
              disabled={!listening && !transcript.trim()}
              onClick={() => (listening ? voice.stop() : void extract(transcript, lang.speech))}
            >
              Review entries <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </motion.div>
      ) : (
        <motion.div key="confirm" {...slide} className="p-5 pb-0 sm:p-8 sm:pb-0">
          <DialogHeader className="pr-8 text-left">
            <DialogTitle className="display text-4xl sm:text-5xl">
              {entries.length === 1 ? "One entry to check" : `${entries.length} entries to check`}
            </DialogTitle>
            <DialogDescription className="text-base text-muted-foreground">
              Fix anything that looks off. Nothing is saved until you confirm.
            </DialogDescription>
          </DialogHeader>

          <ul className="mt-5 space-y-3">
            <AnimatePresence>
              {entries.map((entry, i) => (
                <EntryCard
                  key={entry.key}
                  entry={entry}
                  index={i}
                  onChange={(patch) =>
                    setEntries((list) =>
                      list.map((e) => (e.key === entry.key ? { ...e, ...patch } : e)),
                    )
                  }
                  onRemove={() => setEntries((list) => list.filter((e) => e.key !== entry.key))}
                />
              ))}
            </AnimatePresence>
          </ul>
          <button
            type="button"
            onClick={() => setEntries((list) => [...list, blankEntry()])}
            className={cn(btnGhost, "mt-3")}
          >
            <Plus className="h-4 w-4" /> Add another entry
          </button>

          <div className="sticky bottom-0 -mx-5 mt-4 flex items-center justify-between gap-3 border-t border-border bg-background px-5 py-4 sm:-mx-8 sm:px-8">
            <button type="button" className={btnOutline} onClick={() => setStep("speak")}>
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
            <button
              type="button"
              className={btnPrimary}
              disabled={valid.length === 0}
              onClick={save}
            >
              <Check className="h-4 w-4" />
              {valid.length === 0
                ? "Add an amount to save"
                : `Save ${valid.length === 1 ? "entry" : `${valid.length} entries`} · ${inr(total)}`}
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Working({ stage, transcript }: { stage: Stage; transcript: string }) {
  const hearing = stage === "transcribing";
  return (
    <div
      role="status"
      className="mt-5 flex min-h-96 flex-col items-center justify-center gap-7 rounded-3xl bg-navy px-6 py-10 text-navy-foreground"
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={hearing ? "hear" : "sort"}
          {...slide}
          className="flex w-full max-w-sm flex-col items-center gap-7"
        >
          {hearing ? (
            <div className="relative overflow-hidden rounded-2xl px-6 py-4">
              <Waveform bars={24} className="h-20 text-peach" />
              <span aria-hidden className="sheen absolute inset-0" />
            </div>
          ) : (
            <div aria-hidden className="w-full space-y-3">
              {[0, 1, 2].map((i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -24 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.16, type: "spring", stiffness: 260, damping: 24 }}
                  className="relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 overflow-hidden rounded-2xl bg-navy-foreground/10 p-3"
                >
                  <span className="h-10 w-10 rounded-xl bg-lavender/50" />
                  <span className="space-y-2">
                    <span
                      className="block h-2.5 rounded-full bg-navy-foreground/35"
                      style={{ width: `${80 - i * 16}%` }}
                    />
                    <span className="block h-2 w-2/5 rounded-full bg-navy-foreground/20" />
                  </span>
                  <span className="h-3.5 w-14 rounded-full bg-peach/60" />
                  <span
                    className="sheen absolute inset-0"
                    style={{ animationDelay: `${i * 0.18}s` }}
                  />
                </motion.div>
              ))}
            </div>
          )}
          <p className="sheen-text text-xl font-medium">{STAGE_TEXT[stage]}</p>
        </motion.div>
      </AnimatePresence>
      {transcript.trim() && (
        <p className="max-w-sm text-center text-navy-foreground/75">“{transcript.trim()}”</p>
      )}
    </div>
  );
}
