import { useCallback, useEffect, useRef, useState } from "react";
import { serverReady } from "./api";
import { getRecognition, type Recognition } from "./speech";

const BLOCKED = "Microphone access is blocked. Allow it in your browser, or type instead.";
const UNHEARD = "We didn't hear anything. Tap the mic and try again, or type instead.";
const NO_SPEECH = "This browser can't turn speech into words. Type instead.";

interface Handlers {
  /** A finished recording to send to the server. */
  onAudio: (blob: Blob) => void;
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

    if (await serverReady()) {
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
        rec.ondataavailable = (e) => {
          if (e.data.size > 0) chunks.push(e.data);
        };
        rec.onstop = () => {
          if (!current()) return;
          release();
          const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
          if (blob.size < 1024) latest.current.onError(UNHEARD);
          else latest.current.onAudio(blob);
        };
        recorder.current = rec;
        rec.start();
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
    const listener = new Ctor();
    listener.lang = speechLang;
    listener.continuous = true;
    listener.interimResults = true;
    let words = "";
    let failure = "";
    listener.onresult = (e) => {
      words = Array.from(e.results, (r) => r[0].transcript)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      if (current()) setLive(words);
    };
    listener.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") failure = BLOCKED;
      else if (e.error !== "aborted" && e.error !== "no-speech") failure = NO_SPEECH;
    };
    listener.onend = () => {
      if (!current()) return;
      release();
      if (words) latest.current.onText(words);
      else latest.current.onError(failure || UNHEARD);
    };
    recognition.current = listener;
    try {
      listener.start();
    } catch {
      release();
      latest.current.onError(NO_SPEECH);
    }
  }, [release, speechLang]);

  return { listening, live, stream, start, stop, cancel };
}
