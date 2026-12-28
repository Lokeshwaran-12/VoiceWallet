import { motion, useReducedMotion } from "motion/react";
import { useId } from "react";
import { cn } from "@/lib/utils";

const POT =
  "M58 34 C22 44 8 72 8 98 C8 134 38 152 80 152 C122 152 152 134 152 98 C152 72 138 44 102 34 Z";
const TOP = 34;
const BOTTOM = 152;
const WAVE = "M0 6 Q20 -2 40 6 T80 6 T120 6 T160 6 T200 6 T240 6 T280 6 T320 6 V160 H0 Z";

/** A clay water pot that fills up as savings come in. */
export function Matka({ percent, className }: { percent: number; className?: string }) {
  const id = useId();
  const reduce = useReducedMotion();
  const level = BOTTOM - ((BOTTOM - TOP) * Math.min(100, Math.max(0, percent))) / 100;
  const full = percent >= 100;
  return (
    <div role="img" aria-label={`${percent}% saved`} className={cn("relative", className)}>
      <svg aria-hidden viewBox="0 0 160 160" className="h-full w-full">
        <defs>
          <clipPath id={id}>
            <path d={POT} />
          </clipPath>
        </defs>
        <path d={POT} className="fill-secondary" />
        <g clipPath={`url(#${id})`}>
          <motion.g
            initial={reduce ? false : { y: BOTTOM + 8 }}
            animate={{ y: full ? TOP - 8 : level - 4 }}
            transition={{ type: "spring", stiffness: 38, damping: 11, delay: 0.2 }}
          >
            <path
              d={WAVE}
              className="animate-tide fill-peach/55"
              style={{ animationDuration: "7s", animationDirection: "reverse" }}
            />
            <path d={WAVE} className="animate-tide fill-peach" transform="translate(0 4)" />
          </motion.g>
          {/* Painted band around the belly of the pot. */}
          <path
            d="M4 74 l8 8 8 -8 8 8 8 -8 8 8 8 -8 8 8 8 -8 8 8 8 -8 8 8 8 -8 8 8 8 -8 8 8 8 -8 8 8 8 -8 8 8"
            className="stroke-foreground/20"
            fill="none"
            strokeWidth="2"
          />
        </g>
        <path d={POT} fill="none" className="stroke-foreground/75" strokeWidth="3" />
        <path
          d="M50 14 H110 C114 14 114 21 110 22 C104 25 102 29 102 34 H58 C58 29 56 25 50 22 C46 21 46 14 50 14 Z"
          className="fill-card stroke-foreground/75"
          strokeWidth="3"
          strokeLinejoin="round"
        />
      </svg>
      <span className="display absolute inset-x-0 top-[56%] text-center text-3xl">{percent}%</span>
    </div>
  );
}
