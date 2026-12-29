import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowUp, Sparkles, Volume2, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { VoiceOrb } from "@/components/app/VoiceOrb";
import { Input } from "@/components/ui/input";
import { direct, directReady } from "@/lib/api";
import { SERVER_URL } from "@/lib/server-address";
import { answer, detectIntent, exampleQuestions, type Intent } from "@/lib/assistant";
import { getLanguage } from "@/lib/languages";
import { speak } from "@/lib/speech";
import { getUser, useLedger } from "@/lib/store";
import { useVoiceCapture } from "@/lib/voice";

export interface Origin {
  x: number;
  y: number;
}

interface Exchange {
  id: number;
  question: string;
  reply: string;
  audio?: string;
  /** Answered from the entries here, because the server could not be reached. */
  local: boolean;
}

interface ServerAnswer {
  question?: string;
  answer?: string;
  audio?: string | null;
}

/** wallet.ai: a full-screen voice layer over the app that answers money questions by voice and text. */
export function WalletAI({
  open,
  origin,
  onOpenChange,
}: {
  open: boolean;
  origin: Origin;
  onOpenChange: (open: boolean) => void;
}) {
  const reduce = useReducedMotion();
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <DialogPrimitive.Portal forceMount>
            <DialogPrimitive.Content forceMount asChild>
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 12 }}
                transition={{ duration: reduce ? 0.15 : 0.28, ease: [0.25, 0.46, 0.45, 0.94] }}
                className="voice-veil fixed inset-0 z-50 outline-hidden"
                style={{ willChange: "opacity, transform" }}
              >
                {/* Scroll inside, not on the overlay itself — prevents scrollbar shift */}
                <div className="h-full overflow-y-auto">
                  <Assistant />
                </div>
              </motion.div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </DialogPrimitive.Root>
  );
}

function Assistant() {
  const { transactions, tracks, language } = useLedger();
  const lang = getLanguage(language);
  const [history, setHistory] = useState<Exchange[]>([]);
  const [thinking, setThinking] = useState(false);
  const [typed, setTyped] = useState("");
  const [note, setNote] = useState("");
  const [connected, setConnected] = useState<boolean | null>(null);
  const player = useRef<HTMLAudioElement | null>(null);
  const alive = useRef(true);
  const latest = history[history.length - 1];
  const earlier = history[history.length - 2];

  useEffect(() => {
    alive.current = true;
    void directReady().then((up) => alive.current && setConnected(up));
    return () => {
      alive.current = false;
      player.current?.pause();
      window.speechSynthesis?.cancel();
    };
  }, []);

  const play = (x: Pick<Exchange, "audio" | "reply">) => {
    player.current?.pause();
    if (!x.audio) {
      speak(x.reply);
      return;
    }
    const audio = new Audio(`data:audio/wav;base64,${x.audio}`);
    player.current = audio;
    audio.play().catch(() => setNote("Tap the speaker to hear the answer."));
  };

  const add = (x: Omit<Exchange, "id">) => {
    if (!alive.current) return;
    setHistory((list) => [...list, { ...x, id: list.length + 1 }]);
    play(x);
  };

  /** Show text immediately, then fetch audio in background */
  const addWithLazyAudio = (question: string, reply: string, langCode: string) => {
    const entry: Omit<Exchange, "id"> = { question, reply, local: false };
    add(entry);  // show text right away
    // fetch audio in background
    void direct<{ audio?: string }>("/api/agent/speak", "POST", {
      text: reply,
      language_code: langCode,
    }).then((d) => {
      if (!alive.current || !d.audio) return;
      player.current?.pause();
      const audio = new Audio(`data:audio/wav;base64,${d.audio}`);
      player.current = audio;
      audio.play().catch(() => {});
    }).catch(() => {});
  };

  const past = () => history.slice(-4).map((h) => ({ question: h.question, answer: h.reply }));

  const fallback = (question: string, intent?: Intent) =>
    add({ question, reply: answer(intent ?? detectIntent(question), transactions, new Date(), tracks), local: true });

  const send = async (question: string, intent?: Intent) => {
    const text = question.trim();
    if (!text || thinking) return;
    voice.cancel();
    setNote("");
    setThinking(true);
    try {
      const data = await direct<ServerAnswer>("/api/agent/ask", "POST", {
        question: text,
        transactions,
        tracks,
        language_code: lang.speech,
        conversation_history: past(),
      });
      if (!data.answer) throw new Error("No answer");
      if (data.audio) {
        add({ question: text, reply: data.answer, local: false, audio: data.audio });
      } else {
        // Text ready, audio still generating — show immediately, fetch audio async
        addWithLazyAudio(text, data.answer, data.language_code ?? lang.speech);
      }
    } catch {
      fallback(text, intent);
    } finally {
      if (alive.current) setThinking(false);
    }
  };

  const voice = useVoiceCapture(lang.speech, {
    onText: (text) => void send(text),
    onError: setNote,
    onAudio: async (blob, _chunks, _duration) => {
      setThinking(true);
      try {
        const form = new FormData();
        form.append("file", blob, blob.type.includes("mp4") ? "question.mp4" : "question.webm");
        form.append("transactions", JSON.stringify(transactions));
        form.append("tracks", JSON.stringify(tracks));
        form.append("language_code", "auto"); // let Dictate auto-detect language from voice
        form.append("conversation_history", JSON.stringify(past()));
        const user = getUser();
        const res = await fetch(`${SERVER_URL}/api/agent/ask-voice`, {
          method: "POST",
          headers: { "ngrok-skip-browser-warning": "1", ...(user ? { "X-User": user } : {}) },
          body: form,
        });
        if (!res.ok) throw new Error(`ask-voice ${res.status}`);
        const data = await res.json() as ServerAnswer;
        if (!data.answer) throw new Error("No answer");
        add({
          question: data.question || "Your question",
          reply: data.answer,
          local: false,
          ...(data.audio ? { audio: data.audio } : {}),
        });
      } catch {
        if (alive.current)
          setNote("wallet.ai couldn't answer that. Try again, or type your question.");
      } finally {
        if (alive.current) setThinking(false);
      }
    },
  });

  const start = () => {
    player.current?.pause();
    window.speechSynthesis?.cancel();
    setNote("");
    void voice.start();
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void send(typed);
    setTyped("");
  };

  const status = thinking
    ? "Thinking…"
    : voice.listening
      ? "Listening… tap to stop"
      : "Tap and ask";

  return (
    <div className="mx-auto flex min-h-full max-w-5xl flex-col px-5 py-6 sm:px-8 sm:py-9">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
        <div className="min-w-0">
          <DialogPrimitive.Title className="display flex items-center gap-2.5 text-4xl sm:text-5xl">
            <Sparkles className="h-7 w-7 shrink-0 text-indigo" /> wallet.ai
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="mt-1.5 text-sm text-foreground/75">
            {connected === false
              ? "Answering in English from the entries on this device"
              : `Sarvam 105B thinks, Mayura translates, Bulbul speaks ${lang.label}`}
          </DialogPrimitive.Description>
        </div>
        <DialogPrimitive.Close
          aria-label="Close wallet.ai"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-input bg-card transition-colors hover:border-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          <X className="h-5 w-5" />
        </DialogPrimitive.Close>
      </div>

      <div className="my-auto grid items-center gap-6 py-6 md:grid-cols-[auto_minmax(0,1fr)] md:gap-12">
        <motion.div
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: "spring", stiffness: 180, damping: 16, delay: 0.2 }}
          className="flex flex-col items-center"
        >
          <VoiceOrb
            listening={voice.listening}
            stream={voice.stream}
            thinking={thinking}
            disabled={thinking}
            label="Ask by voice"
            onToggle={voice.listening ? voice.stop : start}
            className="sm:w-80"
          />
          <p className="text-lg font-medium" aria-live="polite">
            {status}
          </p>
          {note && (
            <p role="alert" className="mt-2 max-w-xs text-center text-sm text-expense">
              {note}
            </p>
          )}
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 32 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 160, damping: 20, delay: 0.3 }}
          className="min-w-0"
        >
          <div
            aria-live="polite"
            className="flex min-h-60 flex-col justify-center rounded-3xl border border-border bg-card p-6 shadow-lift sm:min-h-72 sm:p-9"
          >
            <AnimatePresence mode="wait" initial={false}>
              {thinking ? (
                <motion.div
                  key="thinking"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  <span aria-hidden className="flex gap-2.5">
                    {[0, 1, 2].map((i) => (
                      <motion.span
                        key={i}
                        className="h-3.5 w-3.5 rounded-full bg-indigo"
                        animate={{ y: [0, -12, 0], opacity: [0.4, 1, 0.4] }}
                        transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.14 }}
                      />
                    ))}
                  </span>
                  <p className="mt-5 text-muted-foreground">Going through your entries</p>
                </motion.div>
              ) : voice.listening ? (
                <motion.p
                  key="live"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="display text-3xl leading-tight sm:text-4xl"
                >
                  {voice.live || `Go ahead, ask in ${lang.label}.`}
                </motion.p>
              ) : latest ? (
                <motion.div
                  key={latest.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                    <p className="pt-1.5 text-muted-foreground">“{latest.question}”</p>
                    <Replay onClick={() => play(latest)} />
                  </div>
                  <Typed text={latest.reply} />
                  {latest.local && connected !== false && (
                    <p className="mt-4 text-sm text-muted-foreground">
                      wallet.ai couldn't be reached, so this came from the entries on this device.
                    </p>
                  )}
                </motion.div>
              ) : (
                <motion.p
                  key="empty"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="display text-4xl sm:text-5xl"
                >
                  Ask your money anything.
                </motion.p>
              )}
            </AnimatePresence>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {exampleQuestions(lang.code).map((q, i) => (
              <motion.button
                key={q.intent}
                type="button"
                disabled={thinking}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.45 + i * 0.07 }}
                onClick={() => void send(q.text, q.intent)}
                className="rounded-full border border-border bg-card px-4 py-2 text-left text-sm font-medium transition-colors hover:border-indigo hover:text-indigo disabled:opacity-50"
              >
                {q.text}
              </motion.button>
            ))}
          </div>

          <form
            onSubmit={submit}
            className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"
          >
            <Input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              aria-label="Type a question"
              placeholder="Or type your question"
              maxLength={200}
              className="h-12 rounded-full bg-card px-5 text-base"
            />
            <button
              type="submit"
              aria-label="Send question"
              disabled={!typed.trim() || thinking}
              className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground transition-opacity disabled:opacity-35"
            >
              <ArrowUp className="h-5 w-5" />
            </button>
          </form>

          {earlier && (
            <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 border-t border-border pt-4">
              <div className="min-w-0">
                <p className="truncate text-sm text-foreground/70">
                  Before that: “{earlier.question}”
                </p>
                <p className="mt-1">{earlier.reply}</p>
              </div>
              <Replay onClick={() => play(earlier)} />
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}

function Replay({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Hear this answer again"
      className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-soft text-indigo transition-colors hover:bg-indigo hover:text-indigo-foreground"
    >
      <Volume2 className="h-4 w-4" />
    </button>
  );
}

/** The answer, appearing word by word as if spoken. */
function Typed({ text }: { text: string }) {
  const reduce = useReducedMotion();
  const words = text.split(/\s+/);
  return (
    <p
      data-testid="wallet-answer"
      className="mt-3 text-xl leading-relaxed font-medium sm:text-2xl sm:leading-relaxed"
    >
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {words.map((word, i) => (
          <motion.span
            key={i}
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.12, delay: 0.1 + i * 0.075 }}
          >
            {word}{" "}
          </motion.span>
        ))}
      </span>
    </p>
  );
}
