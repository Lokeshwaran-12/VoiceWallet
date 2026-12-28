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
  stream,
  thinking = false,
  disabled,
  onToggle,
  className,
  label,
}: {
  listening: boolean;
  /** The open microphone, so the bars can follow the voice. */
  stream: MediaStream | null;
  thinking?: boolean;
  className?: string;
  label?: string;
  disabled?: boolean;
  onToggle: () => void;
}) {
  const reduce = useReducedMotion();
  const lines = useRef<(SVGLineElement | null)[]>([]);
  const halo = useRef<HTMLSpanElement | null>(null);
  const analyser = useRef<AnalyserNode | null>(null);

  // Follow the real voice when the recording itself is in hand.
  useEffect(() => {
    if (!stream || reduce) return;
    const ctx = new AudioContext();
    const node = ctx.createAnalyser();
    node.fftSize = 128;
    node.smoothingTimeConstant = 0.78;
    ctx.createMediaStreamSource(stream).connect(node);
    analyser.current = node;
    return () => {
      analyser.current = null;
      void ctx.close();
    };
  }, [stream, reduce]);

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
    if (reduce) {
      setBars(() => (listening ? 0.35 : 0.08));
      return;
    }
    let frame = 0;
    const half = BARS / 2;
    const tick = (now: number) => {
      const node = analyser.current;
      let level = 0;
      if (thinking) {
        // A single soft crest travels round the ring.
        const head = ((now / 1000) * 0.55) % 1;
        setBars((i) => {
          const gap = Math.abs(((i / BARS - head + 1.5) % 1) - 0.5);
          return Math.max(0.05, 1 - gap * 7) * 0.75;
        });
        level = 0.12;
      } else if (!listening) {
        // Resting breath, so the button looks alive before it is pressed.
        const t = now / 1000;
        setBars((i) => 0.1 + 0.07 * Math.sin(t * 1.6 + i * 0.35));
        level = 0.08 + 0.05 * Math.sin(t * 1.6);
      } else if (node) {
        const data = new Uint8Array(node.frequencyBinCount);
        node.getByteFrequencyData(data);
        setBars((i) => {
          const mirrored = i < half ? i : BARS - 1 - i;
          const v = (data[2 + Math.floor((mirrored / half) * 40)] ?? 0) / 255;
          level += v;
          return Math.min(1, 0.08 + v * 1.4);
        });
        level /= BARS;
      } else {
        const t = now / 1000;
        const swell = 0.45 + 0.3 * Math.sin(t * 2.1) + 0.15 * Math.sin(t * 5.3);
        setBars((i) =>
          Math.max(
            0.06,
            swell *
              (0.5 + 0.5 * Math.sin(t * 6 + i * 0.55)) *
              (0.6 + 0.4 * Math.sin(i * 1.7 + t * 3)),
          ),
        );
        level = swell * 0.5;
      }
      if (halo.current) halo.current.style.transform = `scale(${(1 + level * 0.9).toFixed(3)})`;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [listening, thinking, reduce]);

  return (
    <div
      className={cn(
        "relative mx-auto flex aspect-square w-64 items-center justify-center sm:w-72",
        className,
      )}
    >
      <svg aria-hidden viewBox="0 0 320 320" className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient
            id="orb-bars"
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="0"
            x2="320"
            y2="320"
          >
            <stop offset="0" stopColor="var(--lavender)" />
            <stop
              offset="0.5"
              stopColor="color-mix(in oklab, var(--indigo) 60%, var(--lavender))"
            />
            <stop offset="1" stopColor="var(--peach)" />
          </linearGradient>
        </defs>
        <circle
          cx={CENTER}
          cy={CENTER}
          r={INNER - 6}
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.12"
        />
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
              opacity={listening || thinking ? 1 : 0.7}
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
        aria-label={listening ? "Stop listening" : (label ?? "Start listening")}
        className={cn(
          "relative flex h-28 w-28 items-center justify-center rounded-full shadow-lift transition-[transform,background-color,color] duration-300 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring disabled:opacity-40 sm:h-32 sm:w-32",
          listening ? "bg-expense text-primary-foreground" : "voice-core text-foreground",
        )}
      >
        {listening ? (
          <Square className="h-9 w-9 rounded-md fill-current" />
        ) : (
          <Mic className="h-11 w-11" strokeWidth={1.6} />
        )}
      </button>
    </div>
  );
}
