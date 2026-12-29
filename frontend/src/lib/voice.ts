import { useCallback, useEffect, useRef, useState } from "react";
import { directReady } from "./api";
import { getRecognition, type Recognition } from "./speech";

const BLOCKED = "Microphone access is blocked. Allow it in your browser, or type instead.";
const UNHEARD = "We didn't hear anything. Tap the mic and try again, or type instead.";
const NO_SPEECH = "This browser can't turn speech into words. Type instead.";

interface Handlers {
  /** A finished recording to send to the server. */
  onAudio: (blob: Blob, chunks: Blob[], durationMs: number) => void;
  /** Finished words, heard by the browser itself when the server is not reachable. */
  onText: (text: string) => void;
  onError: (message: string) => void;
}

function recordingType(): string | undefined {
  return ["audio/webm", "audio/mp4"].find((t) => MediaRecorder.isTypeSupported(t));
}

/** One microphone for the whole app: records for the server, or listens on the device without it. */
export function useVoiceCapture(speechLang: string, handlers: Handlers) {
  const [listening, setListening] = useState(false);
  const [live, setLive] = useState("");
  const [stream, setStream] = useState<MediaStream | null>(null);
  const latest = useRef(handlers);
  latest.current = handlers;
  const recorder = useRef<MediaRecorder | null>(null);
  const recognition = useRef<Recognition | null>(null);
  const session = useRef(0);

  const release = useCallback(() => {
    recorder.current?.stream.getTracks().forEach((t) => t.stop());
    recorder.current = null;
    recognition.current = null;
    setStream(null);
    setListening(false);
    setLive("");
  }, []);

  /** Ends the recording and hands over what was said. */
  const stop = useCallback(() => {
    if (recorder.current?.state === "recording") recorder.current.stop();
    recognition.current?.stop();
  }, []);

  /** Ends the recording and throws it away. */
  const cancel = useCallback(() => {
    session.current += 1;
    if (recorder.current?.state === "recording") recorder.current.stop();
    recognition.current?.abort();
    release();
  }, [release]);

  useEffect(() => cancel, [cancel]);

  const start = useCallback(async () => {
    session.current += 1;
    const mine = session.current;
    const current = () => session.current === mine;
    setLive("");
    setListening(true);

    if (await directReady()) {
      if (!current()) return;
      try {
        const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!current()) {
          mic.getTracks().forEach((t) => t.stop());
          return;
        }
        const type = recordingType();
        const rec = new MediaRecorder(mic, type ? { mimeType: type } : {});
        const chunks: Blob[] = [];
        const startedAt = Date.now();
        rec.ondataavailable = (e) => {
          if (e.data.size > 0) chunks.push(e.data);
        };
        rec.onstop = () => {
          if (!current()) return;
          release();
          const mimeType = rec.mimeType || "audio/webm";
          const blob = new Blob(chunks, { type: mimeType });
          const duration = Date.now() - startedAt;
          if (blob.size < 1024 || duration < 800) latest.current.onError(UNHEARD);
          else latest.current.onAudio(blob, chunks, duration);
        };
        recorder.current = rec;
        // MP4 (Safari/iOS) can't be reliably concatenated — no timeslice
        // WebM: 500ms chunks for data safety
        const isMP4 = type?.includes("mp4");
        rec.start(isMP4 ? undefined : 500);
        setStream(mic);
      } catch {
        if (!current()) return;
        release();
        latest.current.onError(BLOCKED);
      }
      return;
    }

    if (!current()) return;
    const Ctor = getRecognition();
    if (!Ctor) {
      release();
      latest.current.onError(NO_SPEECH);
      return;
    }

    let finalWords = "";   // accumulates confirmed segments across pauses
    let failure = "";
    let restarting = false;

    const startListener = () => {
      const listener = new Ctor();
      listener.lang = speechLang;
      listener.continuous = true;
      listener.interimResults = true;

      listener.onresult = (e) => {
        let interim = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          if (e.results[i].isFinal) {
            finalWords += e.results[i][0].transcript + " ";
          } else {
            interim = e.results[i][0].transcript;
          }
        }
        const combined = (finalWords + interim).replace(/\s+/g, " ").trim();
        if (current()) setLive(combined);
      };

      listener.onerror = (e) => {
        if (e.error === "not-allowed" || e.error === "service-not-allowed") failure = BLOCKED;
        else if (e.error === "no-speech") {
          // Browser heard silence — restart to keep listening
          restarting = true;
        } else if (e.error !== "aborted") {
          failure = NO_SPEECH;
        }
      };

      listener.onend = () => {
        if (!current()) return;
        // Auto-restart on silence so the user can pause and continue speaking
        if (restarting && !failure) {
          restarting = false;
          try {
            recognition.current = startListener();
            return;
          } catch {
            // fall through to submit
          }
        }
        release();
        const words = finalWords.replace(/\s+/g, " ").trim();
        if (words) latest.current.onText(words);
        else latest.current.onError(failure || UNHEARD);
      };

      recognition.current = listener;
      try { listener.start(); } catch { release(); latest.current.onError(NO_SPEECH); }
      return listener;
    };

    startListener();
  }, [release, speechLang]);

  return { listening, live, stream, start, stop, cancel };
}
