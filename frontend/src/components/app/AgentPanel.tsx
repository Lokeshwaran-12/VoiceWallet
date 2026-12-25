"use client";
import { AnimatePresence, motion } from "motion/react";
import { X, Mic, Square, Volume2 } from "lucide-react";
import { useRef, useState } from "react";
import { useLedger } from "@/lib/store";
import { getLanguage } from "@/lib/languages";
import { cn } from "@/lib/utils";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

interface QA {
  question: string;
  answer: string;
  audio?: string;
}

type State = "idle" | "recording" | "thinking" | "speaking";

interface Props {
  open: boolean;
  onClose: () => void;
}

export function AgentPanel({ open, onClose }: Props) {
  const { transactions, language } = useLedger();
  const lang = getLanguage(language);
  const [state, setState] = useState<State>("idle");
  const [history, setHistory] = useState<QA[]>([]);
  const [seconds, setSeconds] = useState(0);
  const [message, setMessage] = useState("");

  const mediaRecorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const statusText: Record<State, string> = {
    idle: "Tap the mic to ask a question",
    recording: "Listening… tap to stop",
    thinking: "Thinking…",
    speaking: "Speaking…",
  };

  const exampleQuestions = [
    "Yesterday's total income and expenses?",
    "This month food spending?",
    "Last week travel expenses?",
    "Who owes me money?",
  ];

  const startRecording = async () => {
    setMessage("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, { mimeType: "audio/webm" });
      chunks.current = [];
      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.current.push(e.data); };
      recorder.onstop = handleStop;
      recorder.start();
      mediaRecorder.current = recorder;
      setSeconds(0);
      setState("recording");
      timerRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch {
      setMessage("Microphone access blocked.");
    }
  };

  const stopRecording = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    mediaRecorder.current?.stop();
    mediaRecorder.current?.stream.getTracks().forEach((t) => t.stop());
  };

  const handleStop = async () => {
    setState("thinking");
    try {
      const blob = new Blob(chunks.current, { type: "audio/webm" });
      const form = new FormData();
      form.append("file", blob, "question.webm");
      form.append("transactions", JSON.stringify(transactions));
      form.append("language_code", lang.speech);

      const res = await fetch(`${API_URL}/api/agent/ask-voice`, { method: "POST", body: form });
      if (!res.ok) throw new Error("Agent error");
      const data = await res.json();

      const qa: QA = {
        question: data.question || "...",
        answer: data.answer,
        audio: data.audio,
      };
      setHistory((h) => [qa, ...h]);

      if (data.audio) {
        setState("speaking");
        playAudio(data.audio, () => setState("idle"));
      } else {
        setState("idle");
      }
    } catch (e) {
      setMessage("Something went wrong. Try again.");
      setState("idle");
    }
  };

  const playAudio = (base64: string, onEnd: () => void) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const blob = new Blob([bytes], { type: "audio/mpeg" });
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audioRef.current = audio;
    audio.onended = () => { URL.revokeObjectURL(url); onEnd(); };
    audio.play().catch(() => onEnd());
  };

  const replayAudio = (qa: QA) => {
    if (!qa.audio) return;
    setState("speaking");
    playAudio(qa.audio, () => setState("idle"));
  };

  const handleMicToggle = () => {
    if (state === "recording") stopRecording();
    else if (state === "idle") startRecording();
  };

  const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-40 bg-black/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            className="fixed bottom-0 left-0 right-0 z-50 flex max-h-[85dvh] flex-col rounded-t-3xl bg-background"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 300 }}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <div>
                <p className="font-semibold text-foreground">Ask your wallet</p>
                <p className="text-xs text-muted-foreground">
                  Powered by Sarvam 105B · Bulbul · Dictate
                </p>
              </div>
              <button
                onClick={onClose}
                className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-accent"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Q&A History */}
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
              {history.length === 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Try asking
                  </p>
                  {exampleQuestions.map((q) => (
                    <div
                      key={q}
                      className="rounded-xl border border-border bg-card px-4 py-2.5 text-sm text-muted-foreground"
                    >
                      "{q}"
                    </div>
                  ))}
                </div>
              )}

              {history.map((qa, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-2"
                >
                  {/* Question */}
                  <div className="flex justify-end">
                    <div className="max-w-[80%] rounded-2xl rounded-tr-sm bg-indigo-500 px-4 py-2.5 text-sm text-white">
                      {qa.question}
                    </div>
                  </div>
                  {/* Answer */}
                  <div className="flex items-end gap-2">
                    <div className="max-w-[80%] rounded-2xl rounded-tl-sm bg-muted px-4 py-2.5 text-sm text-foreground">
                      {qa.answer}
                    </div>
                    {qa.audio && (
                      <button
                        onClick={() => replayAudio(qa)}
                        className="mb-1 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-600 hover:bg-indigo-200"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </motion.div>
              ))}

              {state === "thinking" && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <div className="flex gap-1">
                    {[0, 1, 2].map((i) => (
                      <motion.span
                        key={i}
                        className="h-1.5 w-1.5 rounded-full bg-indigo-400"
                        animate={{ y: [0, -4, 0] }}
                        transition={{ repeat: Infinity, duration: 0.8, delay: i * 0.15 }}
                      />
                    ))}
                  </div>
                  Thinking…
                </div>
              )}
            </div>

            {/* Error */}
            {message && (
              <p className="px-6 pb-2 text-sm text-red-500">{message}</p>
            )}

            {/* Mic Controls */}
            <div className="border-t border-border px-6 py-4">
              <div className="flex items-center gap-4">
                <motion.button
                  onClick={handleMicToggle}
                  disabled={state === "thinking" || state === "speaking"}
                  whileTap={{ scale: 0.92 }}
                  className={cn(
                    "flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-full transition-colors",
                    state === "recording"
                      ? "bg-red-500 text-white"
                      : state === "thinking" || state === "speaking"
                        ? "bg-muted text-muted-foreground cursor-not-allowed"
                        : "bg-indigo-500 text-white hover:bg-indigo-600",
                  )}
                >
                  {state === "recording" ? (
                    <Square className="h-5 w-5 fill-current" />
                  ) : (
                    <Mic className="h-5 w-5" />
                  )}
                </motion.button>

                <div className="flex-1">
                  <p className="text-sm font-medium text-foreground">
                    {statusText[state]}
                  </p>
                  {state === "recording" && (
                    <p className="text-xs tabular-nums text-red-500">{clock(seconds)}</p>
                  )}
                  {state !== "recording" && (
                    <p className="text-xs text-muted-foreground">{lang.label}</p>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
