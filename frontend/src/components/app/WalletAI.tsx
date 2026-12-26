import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowUp, Mic, Sparkles, Square, Volume2, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Input } from "@/components/ui/input";
import { answer, detectIntent, exampleQuestions } from "@/lib/assistant";
import { getLanguage } from "@/lib/languages";
import { getRecognition, speak, type Recognition } from "@/lib/speech";
import { useLedger } from "@/lib/store";
import { cn } from "@/lib/utils";

interface Exchange {
  id: number;
  question: string;
  reply: string;
}

/** wallet.ai: a full-screen voice layer over the app that answers money questions by voice and text. */
export function WalletAI({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { transactions, language } = useLedger();
  const lang = getLanguage(language);
  const [history, setHistory] = useState<Exchange[]>([]);
  const [listening, setListening] = useState(false);
  const [live, setLive] = useState("");
  const [typed, setTyped] = useState("");
  const [note, setNote] = useState("");
  const recognition = useRef<Recognition | null>(null);
  const spoken = useRef("");
  const latest = history[history.length - 1];
  const earlier = history.slice(0, -1).reverse();

  useEffect(() => {
    if (open) return;
    recognition.current?.abort();
    recognition.current = null;
    setListening(false);
    setLive("");
    setNote("");
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  }, [open]);

  const ask = (question: string) => {
    const text = question.trim();
    if (!text) return;
    const reply = answer(detectIntent(text), transactions);
    setHistory((list) => [...list, { id: list.length + 1, question: text, reply }]);
    speak(reply);
  };

  const stop = () => recognition.current?.stop();

  const start = () => {
    const Ctor = getRecognition();
    if (!Ctor) {
      setNote("Voice isn't available in this browser. Type your question instead.");
      return;
    }
    setNote("");
    spoken.current = "";
    const rec = new Ctor();
    rec.lang = lang.speech;
    rec.continuous = false;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let text = "";
      for (let i = 0; i < e.results.length; i++) text += e.results[i]?.[0].transcript ?? "";
      spoken.current = text;
      setLive(text);
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed")
        setNote("Microphone access is blocked. Allow it in your browser, or type your question.");
      else if (e.error === "no-speech") setNote("No speech detected. Try again.");
    };
    rec.onend = () => {
      setListening(false);
      setLive("");
      ask(spoken.current);
      spoken.current = "";
    };
    recognition.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setNote("The microphone could not start. Type your question instead.");
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    ask(typed);
    setTyped("");
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="voice-veil fixed inset-0 z-50 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content className="fixed inset-0 z-50 overflow-y-auto outline-hidden data-[state=closed]:animate-out data-[state=closed]:fade-out-0">
          <div className="mx-auto flex min-h-full max-w-5xl flex-col px-5 py-6 sm:px-8 sm:py-10">
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4"
            >
              <div className="min-w-0">
                <DialogPrimitive.Title className="display flex items-center gap-2.5 text-4xl sm:text-5xl">
                  <Sparkles className="h-7 w-7 shrink-0 text-indigo" /> wallet.ai
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="mt-1.5 text-sm text-muted-foreground">
                  Sarvam 105B · Bulbul · Dictate
                </DialogPrimitive.Description>
              </div>
              <DialogPrimitive.Close
                aria-label="Close wallet.ai"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-input bg-card transition-colors hover:border-foreground"
              >
                <X className="h-5 w-5" />
              </DialogPrimitive.Close>
            </motion.div>

            <div className="my-auto grid items-center gap-8 py-8 md:grid-cols-[auto_minmax(0,1fr)] md:gap-12">
              <motion.div
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: "spring", stiffness: 180, damping: 16, delay: 0.05 }}
                className="flex flex-col items-center"
              >
                <button
                  type="button"
                  onClick={listening ? stop : start}
                  aria-label={listening ? "Stop listening" : "Ask by voice"}
                  className="group relative flex aspect-square w-52 items-center justify-center rounded-full transition-transform duration-300 hover:scale-[1.03] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:w-72"
                >
                  {listening &&
                    [0, 1].map((i) => (
                      <span
                        key={i}
                        aria-hidden
                        className="absolute inset-0 animate-ring rounded-full border-2 border-indigo"
                        style={{ animationDelay: `${i}s` }}
                      />
                    ))}
                  <span
                    aria-hidden
                    className={cn(
                      "voice-ring absolute inset-0 rounded-full shadow-lift",
                      listening && "animate-[spin_3.5s_linear_infinite]",
                    )}
                  />
                  <span aria-hidden className="voice-core absolute inset-3 rounded-full" />
                  {listening ? (
                    <Square className="relative h-10 w-10 rounded-md fill-current text-expense" />
                  ) : (
                    <Mic className="relative h-12 w-12 sm:h-14 sm:w-14" />
                  )}
                </button>
                <p className="mt-5 text-lg font-medium" aria-live="polite">
                  {listening ? "Listening… tap to stop" : "Click to Speak"}
                </p>
                {note && (
                  <p role="alert" className="mt-3 max-w-xs text-center text-sm text-expense">
                    {note}
                  </p>
                )}
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 32 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 160, damping: 20, delay: 0.15 }}
                className="min-w-0"
              >
                <div
                  aria-live="polite"
                  className="flex min-h-64 flex-col justify-center rounded-3xl border border-border bg-card p-6 shadow-lift sm:min-h-80 sm:p-10"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {listening ? (
                      <motion.p
                        key="live"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className={cn("display text-3xl leading-tight sm:text-4xl", !live && "voice-text")}
                      >
                        {live || "Go ahead, ask in " + lang.label + "…"}
                      </motion.p>
                    ) : latest ? (
                      <motion.div key={latest.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                        <p className="text-muted-foreground">“{latest.question}”</p>
                        <p data-testid="wallet-answer" className="display mt-4 text-3xl leading-tight sm:text-4xl">
                          {latest.reply.split(" ").map((word, i) => (
                            <motion.span
                              key={i}
                              initial={{ opacity: 0, y: 8 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: 0.1 + i * 0.035 }}
                              className="inline-block whitespace-pre"
                            >
                              {word}{" "}
                            </motion.span>
                          ))}
                        </p>
                        <button
                          type="button"
                          onClick={() => speak(latest.reply)}
                          className="mt-6 inline-flex h-10 items-center gap-2 rounded-full bg-indigo-soft px-4 text-sm font-medium text-indigo transition-colors hover:bg-indigo hover:text-indigo-foreground"
                        >
                          <Volume2 className="h-4 w-4" /> Replay answer
                        </button>
                      </motion.div>
                    ) : (
                      <motion.p
                        key="empty"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="voice-text display self-start text-3xl leading-tight sm:text-5xl"
                      >
                        Speak to see your answer appear here…
                      </motion.p>
                    )}
                  </AnimatePresence>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {exampleQuestions(lang.code).map((q) => (
                    <button
                      key={q.intent}
                      type="button"
                      onClick={() => ask(q.text)}
                      className="rounded-full border border-border bg-card/80 px-4 py-2 text-left text-sm font-medium transition-colors hover:border-indigo hover:text-indigo"
                    >
                      {q.text}
                    </button>
                  ))}
                </div>

                <form onSubmit={submit} className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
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
                    disabled={!typed.trim()}
                    className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground transition-opacity disabled:opacity-35"
                  >
                    <ArrowUp className="h-5 w-5" />
                  </button>
                </form>

                {earlier.length > 0 && (
                  <div className="mt-6">
                    <p className="eyebrow">Asked earlier</p>
                    <ul className="mt-2 divide-y divide-border">
                      {earlier.map((x) => (
                        <li key={x.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm text-muted-foreground">{x.question}</p>
                            <p className="mt-0.5">{x.reply}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => speak(x.reply)}
                            aria-label="Replay this answer"
                            className="flex h-10 w-10 items-center justify-center rounded-full text-indigo transition-colors hover:bg-indigo-soft"
                          >
                            <Volume2 className="h-4 w-4" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </motion.div>
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
