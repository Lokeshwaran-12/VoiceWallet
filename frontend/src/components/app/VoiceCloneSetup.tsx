import { CheckCircle2, Mic, Square, Trash2, Volume2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRef, useState } from "react";
import { direct } from "@/lib/api";
import { getLanguage } from "@/lib/languages";
import { useLedger } from "@/lib/store";
import { card } from "@/lib/ui";
import { cn } from "@/lib/utils";

type Phase = "idle" | "recording" | "uploading" | "done" | "error";

interface CloneStatus {
  ready: boolean;
  voice_id?: string;
  owner_name?: string;
  language?: string;
  created_at?: string;
}

export function VoiceCloneSetup() {
  const { language } = useLedger();
  const lang = getLanguage(language);
  const [phase, setPhase] = useState<Phase>("idle");
  const [status, setStatus] = useState<CloneStatus | null>(null);
  const [error, setError] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [testAudio, setTestAudio] = useState<string | null>(null);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const playerRef = useRef<HTMLAudioElement | null>(null);

  // Fetch current status on mount
  const checkStatus = async () => {
    try {
      const data = await direct<CloneStatus>("/api/voice-clone/status", "GET");
      setStatus(data);
    } catch {
      setStatus({ ready: false });
    }
  };

  if (status === null) {
    void checkStatus();
    return null;
  }

  const startRecording = async () => {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream, { mimeType: "audio/webm" });
      chunksRef.current = [];
      rec.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      rec.start(200);
      mediaRef.current = rec;
      setPhase("recording");
      setSeconds(0);
      timerRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch {
      setError("Microphone access denied. Allow mic and try again.");
    }
  };

  const stopAndUpload = async () => {
    if (!ownerName.trim()) { setError("Enter your name first."); return; }
    const rec = mediaRef.current;
    if (!rec) return;
    if (timerRef.current) clearInterval(timerRef.current);

    await new Promise<void>((res) => {
      rec.onstop = () => res();
      rec.stop();
      rec.stream.getTracks().forEach((t) => t.stop());
    });

    if (seconds < 8) {
      setError("Too short — record at least 10 seconds of clear speech.");
      setPhase("idle");
      return;
    }

    setPhase("uploading");
    const blob = new Blob(chunksRef.current, { type: "audio/webm" });
    const form = new FormData();
    form.append("file", blob, "voice_sample.webm");
    form.append("owner_name", ownerName.trim());
    form.append("language", lang.speech);

    try {
      const res = await fetch(`${import.meta.env["VITE_API_URL"] || "http://localhost:8000"}/api/voice-clone/create`, {
        method: "POST",
        body: form,
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || "Clone creation failed");
      }
      await checkStatus();
      setPhase("done");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Clone creation failed. Try again.");
      setPhase("idle");
    }
  };

  const deleteClone = async () => {
    try {
      await direct("/api/voice-clone/delete", "DELETE");
      setStatus({ ready: false });
      setPhase("idle");
      setTestAudio(null);
    } catch {
      setError("Could not delete clone.");
    }
  };

  const testClone = async () => {
    try {
      const data = await direct<{ audio?: string }>("/api/voice-clone/test", "POST", {
        text: "Hello, I am calling about a pending payment. Please call me back.",
        language: lang.speech,
      });
      if (data.audio) {
        playerRef.current?.pause();
        const audio = new Audio(`data:audio/wav;base64,${data.audio}`);
        playerRef.current = audio;
        void audio.play();
        setTestAudio(data.audio);
      }
    } catch {
      setError("Could not play test audio.");
    }
  };

  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  return (
    <div className={cn(card, "p-6 space-y-4")}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-lg">Voice Clone</p>
          <p className="text-sm text-muted-foreground mt-0.5">
            {status.ready
              ? `Calls go out in ${status.owner_name}'s voice`
              : "Record 10–15 seconds so the AI calls in your voice"}
          </p>
        </div>
        {status.ready && (
          <span className="flex items-center gap-1.5 rounded-full bg-income-soft px-3 py-1 text-xs font-semibold text-income">
            <CheckCircle2 className="h-3.5 w-3.5" /> Active
          </span>
        )}
      </div>

      <AnimatePresence mode="wait">
        {status.ready ? (
          <motion.div
            key="active"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-wrap gap-2"
          >
            <button
              type="button"
              onClick={() => void testClone()}
              className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium hover:border-indigo hover:text-indigo transition-colors"
            >
              <Volume2 className="h-4 w-4" /> Hear cloned voice
            </button>
            <button
              type="button"
              onClick={() => void deleteClone()}
              className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium text-expense hover:border-expense transition-colors"
            >
              <Trash2 className="h-4 w-4" /> Remove clone
            </button>
          </motion.div>
        ) : (
          <motion.div key="setup" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3">
            <input
              type="text"
              placeholder="Your name (e.g. Lokesh)"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              className="h-10 w-full rounded-lg border border-border bg-secondary px-4 text-sm focus-visible:outline-2 focus-visible:outline-ring"
            />
            <div className="flex items-center gap-2">
              {phase === "idle" && (
                <button
                  type="button"
                  onClick={() => void startRecording()}
                  disabled={!ownerName.trim()}
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-income px-5 text-sm font-medium text-primary-foreground disabled:opacity-40"
                >
                  <Mic className="h-4 w-4" /> Start recording
                </button>
              )}
              {phase === "recording" && (
                <>
                  <span className="flex h-2.5 w-2.5 rounded-full bg-expense animate-pulse" />
                  <span className="tabular-nums text-sm font-medium">{fmt(seconds)}</span>
                  <span className="text-sm text-muted-foreground">Recording… speak naturally</span>
                  <button
                    type="button"
                    onClick={() => void stopAndUpload()}
                    className="ml-auto inline-flex h-10 items-center gap-2 rounded-full bg-expense px-5 text-sm font-medium text-white"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" /> Stop & save
                  </button>
                </>
              )}
              {phase === "uploading" && (
                <span className="text-sm text-muted-foreground animate-pulse">Creating voice clone…</span>
              )}
              {phase === "done" && (
                <span className="flex items-center gap-2 text-sm text-income font-medium">
                  <CheckCircle2 className="h-4 w-4" /> Clone created!
                </span>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {error && <p className="text-sm text-expense">{error}</p>}
      {testAudio && status.ready && (
        <p className="text-xs text-muted-foreground">Playing sample call in cloned voice…</p>
      )}
    </div>
  );
}
