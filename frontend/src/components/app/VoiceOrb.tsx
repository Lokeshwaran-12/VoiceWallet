import { Mic, Square } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const BARS = 72;
const CENTER = 160;
const INNER = 86;
const MIN_LEN = 3;
const MAX_LEN = 58;

const SPOKES = Array.from({ length: BARS }, (_, i) => {
  const angle = (i / BARS) * Math.PI * 2 - Math.PI / 2;
  return { cos: Math.cos(angle), sin: Math.sin(angle) };
});

const point = (spoke: { cos: number; sin: number }, radius: number) => ({
  x: (CENTER + spoke.cos * radius).toFixed(2),
  y: (CENTER + spoke.sin * radius).toFixed(2),
});

/**
 * Round record button surrounded by a ring of bars that follows the microphone
 * level while listening. Falls back to a gentle generated motion when the
 * microphone level cannot be read (phones, blocked access).
 */
export function VoiceOrb({
  listening,
  disabled,
  onToggle,
}: {
  listening: boolean;
  disabled?: boolean;
  onToggle: () => void;
}) {
  const reduce = useReducedMotion();
  const lines = useRef<(SVGLineElement | null)[]>([]);
  const halo = useRef<HTMLSpanElement | null>(null);
  const analyser = useRef<AnalyserNode | null>(null);

  // Read the real microphone level where the browser lets two readers share the mic.
  useEffect(() => {
    if (!listening || reduce) return;
    if (!navigator.mediaDevices?.getUserMedia) return;
    if (window.matchMedia("(pointer: coarse)").matches) return;
    let cancelled = false;
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;
    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((s) => {
        if (cancelled) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        ctx = new AudioContext();
        const node = ctx.createAnalyser();
        node.fftSize = 128;
        node.smoothingTimeConstant = 0.78;
        ctx.createMediaStreamSource(s).connect(node);
        analyser.current = node;
      })
      .catch(() => {
        // The generated motion below keeps running.
      });
    return () => {
      cancelled = true;
      analyser.current = null;
      stream?.getTracks().forEach((t) => t.stop());
      void ctx?.close();
    };
  }, [listening, reduce]);

  useEffect(() => {
    const setBars = (value: (i: number) => number) => {
      SPOKES.forEach((spoke, i) => {
        const el = lines.current[i];
        if (!el) return;
        const end = point(spoke, INNER + MIN_LEN + value(i) * (MAX_LEN - MIN_LEN));
        el.setAttribute("x2", end.x);
        el.setAttribute("y2", end.y);
      });
    };
    if (!listening || reduce) {
      setBars(() => (listening ? 0.35 : 0));
      if (halo.current) halo.current.style.transform = "";
      return;
    }
    let frame = 0;
    const half = BARS / 2;
    const tick = (now: number) => {
      const node = analyser.current;
      let level = 0;
      if (node) {
        const data = new Uint8Array(node.frequencyBinCount);
        node.getByteFrequencyData(data);
        setBars((i) => {
          const mirrored = i < half ? i : BARS - 1 - i;
          const v = (data[2 + Math.floor((mirrored / half) * 40)] ?? 0) / 255;
          level += v;
          return Math.min(1, v * 1.25);
        });
        level /= BARS;
      } else {
        const t = now / 1000;
        const swell = 0.45 + 0.3 * Math.sin(t * 2.1) + 0.15 * Math.sin(t * 5.3);
        setBars((i) => Math.max(0.06, swell * (0.5 + 0.5 * Math.sin(t * 6 + i * 0.55)) * (0.6 + 0.4 * Math.sin(i * 1.7 + t * 3))));
        level = swell * 0.5;
      }
      if (halo.current) halo.current.style.transform = `scale(${(1 + level * 0.9).toFixed(3)})`;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [listening, reduce]);

  return (
    <div className="relative mx-auto flex aspect-square w-60 items-center justify-center sm:w-72">
      <svg aria-hidden viewBox="0 0 320 320" className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id="orb-bars" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="320" y2="320">
            <stop offset="0" stopColor="var(--peach)" />
            <stop offset="0.5" stopColor="var(--lavender)" />
            <stop offset="1" stopColor="var(--sky)" />
          </linearGradient>
        </defs>
        <circle cx={CENTER} cy={CENTER} r={INNER - 6} fill="none" stroke="currentColor" strokeOpacity="0.12" />
        {SPOKES.map((spoke, i) => {
          const from = point(spoke, INNER);
          const to = point(spoke, INNER + MIN_LEN);
          return (
            <line
              key={i}
              ref={(el) => {
                lines.current[i] = el;
              }}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              stroke="url(#orb-bars)"
              strokeWidth="3.2"
              strokeLinecap="round"
              opacity={listening ? 1 : 0.55}
            />
          );
        })}
      </svg>
      <span
        ref={halo}
        aria-hidden
        className={cn(
          "absolute h-32 w-32 rounded-full blur-2xl transition-[opacity,background-color] duration-500 sm:h-36 sm:w-36",
          listening ? "bg-expense opacity-60" : "bg-lavender opacity-30",
        )}
      />
      <button
        type="button"
        onClick={onToggle}
        disabled={disabled}
        aria-label={listening ? "Stop listening" : "Start listening"}
        className={cn(
          "relative flex h-28 w-28 items-center justify-center rounded-full shadow-lift transition-[transform,background-color,color] duration-300 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-navy-foreground disabled:opacity-40 sm:h-32 sm:w-32",
          listening ? "bg-expense text-primary-foreground" : "bg-background text-foreground",
        )}
      >
        {listening ? <Square className="h-9 w-9 rounded-md fill-current" /> : <Mic className="h-11 w-11" strokeWidth={1.6} />}
      </button>
    </div>
  );
}
