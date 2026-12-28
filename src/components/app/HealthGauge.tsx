import { motion, useReducedMotion } from "motion/react";
import { CountUp } from "@/components/site/CountUp";
import type { HealthScore, HealthTone } from "@/lib/ledger";
import { cn } from "@/lib/utils";

const R = 82;
const C = 100;
const SWEEP = 250;
const START = 90 + (360 - SWEEP) / 2;

const spot = (score: number, radius = R) => {
  const a = ((START + (score / 10) * SWEEP) * Math.PI) / 180;
  return { x: C + Math.cos(a) * radius, y: C + Math.sin(a) * radius };
};

function arc(from: number, to: number): string {
  const a = spot(from);
  const b = spot(to);
  const large = ((to - from) / 10) * SWEEP > 180 ? 1 : 0;
  return `M${a.x.toFixed(2)} ${a.y.toFixed(2)}A${R} ${R} 0 ${large} 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)}`;
}

const ZONES: { from: number; to: number; tone: string }[] = [
  { from: 0, to: 3.85, tone: "stroke-expense" },
  { from: 4.15, to: 5.85, tone: "stroke-amber" },
  { from: 6.15, to: 10, tone: "stroke-income" },
];

const TONES: Record<HealthTone, { stroke: string; text: string }> = {
  excellent: { stroke: "stroke-income", text: "text-income" },
  good: { stroke: "stroke-income", text: "text-income" },
  average: { stroke: "stroke-amber", text: "text-warn" },
  low: { stroke: "stroke-expense", text: "text-expense" },
};

/** Money health out of 10 on a dial: red needs attention, amber average, green doing well. */
export function HealthGauge({ health, source }: { health: HealthScore | null; source: string }) {
  const reduce = useReducedMotion();
  const tone = health ? TONES[health.tone] : null;
  const tip = spot(health?.score ?? 0);
  return (
    <section
      aria-label="Money health score"
      className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 sm:gap-6"
    >
      <div className="relative h-36 w-36 shrink-0 sm:h-44 sm:w-44">
        <svg
          aria-hidden
          viewBox="0 0 200 200"
          className="h-full w-full"
          fill="none"
          strokeLinecap="round"
        >
          {ZONES.map((z) => (
            <path
              key={z.from}
              d={arc(z.from, z.to)}
              strokeWidth="5"
              className={cn(z.tone, "opacity-35")}
            />
          ))}
          {health && health.score > 0 && (
            <motion.path
              key={health.score}
              d={arc(0, health.score)}
              strokeWidth="14"
              className={tone?.stroke}
              initial={reduce ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1.3, delay: 0.25, ease: [0.2, 0.7, 0.2, 1] }}
            />
          )}
          {health && (
            <motion.circle
              cx={tip.x}
              cy={tip.y}
              r="5"
              className="fill-card"
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1.35 }}
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <p
            className={cn(
              "display text-5xl sm:text-6xl",
              tone ? tone.text : "text-muted-foreground",
            )}
          >
            {health ? (
              <CountUp value={health.score} format={(n) => String(Math.round(n * 10) / 10)} />
            ) : (
              "–"
            )}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">out of 10</p>
        </div>
      </div>
      <div className="min-w-0">
        <h2 className="text-sm font-medium text-muted-foreground">Financial health</h2>
        <p className={cn("display mt-1.5 text-3xl", tone?.text)}>
          {health ? health.label : "Not scored yet"}
        </p>
        <p className="mt-2 text-sm text-foreground/80">
          {health ? health.note : "Record what came in this month to see your score."}
        </p>
        <p className="mt-2 text-xs text-muted-foreground">{source}</p>
      </div>
    </section>
  );
}
