import { motion, useReducedMotion } from "motion/react";
import { compactInr } from "@/lib/format";
import type { RoadStop } from "@/lib/track";
import type { TrackItem } from "@/lib/types";
import { cn } from "@/lib/utils";

const HEIGHT = 330;
const MID = HEIGHT / 2;
const LEAD = 130;
const MIN_WIDTH = 1080;
const STONE = 92;

const roadY = (x: number) => MID + Math.sin((x - LEAD) / 118) * 17;

function roadPath(width: number): string {
  let d = "";
  for (let x = -20; x <= width + 20; x += 20) d += `${d ? "L" : "M"}${x} ${roadY(x).toFixed(1)}`;
  return d;
}

function cap(item: TrackItem): string {
  if (item.kind === "goal") return "bg-amber text-amber-foreground";
  if (item.kind === "emi") return "bg-indigo text-indigo-foreground";
  return item.direction === "receive" ? "bg-income text-primary-foreground" : "bg-peach text-navy";
}

const KEY: [string, string][] = [
  ["bg-peach", "To pay"],
  ["bg-income", "To collect"],
  ["bg-indigo", "EMI"],
  ["bg-amber", "Goal date"],
];

/** The auto-rickshaw that stands at today, engine running. */
function Auto() {
  return (
    <svg aria-hidden viewBox="0 0 84 64" className="h-14 w-[4.6rem] animate-idle">
      <path d="M10 26 C12 12 22 8 34 8 H54 C62 8 66 14 70 28 L10 28 Z" className="fill-amber" />
      <path d="M8 28 H70 L77 40 C78 46 77 50 74 50 H8 C5 50 5 46 5 42 Z" className="fill-income" />
      <path d="M48 14 H56 C60 14 62 19 64 28 H48 Z" className="fill-sky" />
      <path d="M16 28 C17 19 21 15 28 15 H43 V46 H16 Z" className="fill-navy" />
      <path d="M20 34 H36 V46 H20 Z" className="fill-peach" />
      <circle cx="74" cy="40" r="2.6" className="fill-navy-foreground" />
      <g className="fill-navy stroke-navy-foreground" strokeWidth="3">
        <circle cx="18" cy="52" r="7.5" />
        <circle cx="64" cy="52" r="7.5" />
      </g>
    </svg>
  );
}

const shortDate = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
};

/** The next days as a road: every payment is a milestone stone at its own distance from today. */
export function Road({
  stops,
  span,
  onStop,
}: {
  stops: RoadStop[];
  span: number;
  onStop: (id: string) => void;
}) {
  const reduce = useReducedMotion();
  // Stones alternate above and below the road, and never sit on top of each other.
  const lastX = [0, 0];
  const placed = stops.map((stop, i) => {
    const side = i % 2;
    const wanted = LEAD + 70 + stop.at * (MIN_WIDTH - LEAD - 150);
    const x = Math.max(wanted, (lastX[side] ?? 0) + STONE + 14);
    lastX[side] = x;
    return { stop, x, above: side === 0 };
  });
  const width = Math.max(MIN_WIDTH, ...placed.map((p) => p.x + STONE));
  // Drawn past the last stone so it also crosses a wide screen.
  const path = roadPath(Math.max(width, 1500));

  return (
    <div>
      <div
        className="no-scrollbar overflow-x-auto overscroll-x-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-peach"
        tabIndex={0}
        role="group"
        aria-label={`Payments over the next ${span} days. Scroll sideways to see more.`}
      >
        <div className="relative overflow-hidden" style={{ minWidth: width, height: HEIGHT }}>
          <svg aria-hidden width="100%" height={HEIGHT} className="absolute inset-0" fill="none">
            <path d={path} strokeWidth="46" className="stroke-navy-foreground/10" />
            <path d={path} strokeWidth="38" className="stroke-navy-foreground/15" />
            <path
              d={path}
              strokeWidth="3"
              strokeDasharray="14 14"
              className="animate-lane stroke-amber"
            />
            {!reduce &&
              [0, 1, 2].map((i) => (
                <circle key={i} r="4.5" className="fill-peach">
                  <animateMotion
                    dur="15s"
                    begin={`${-i * 5}s`}
                    repeatCount="indefinite"
                    path={path}
                  />
                </circle>
              ))}
          </svg>

          <div
            className="absolute flex -translate-x-1/2 flex-col items-center"
            style={{ left: LEAD / 2 + 4, top: roadY(LEAD / 2) - 62 }}
          >
            <Auto />
          </div>
          <span
            className="absolute -translate-x-1/2 rounded-full bg-navy-foreground px-3 py-1 text-xs font-semibold text-navy"
            style={{ left: LEAD / 2 + 4, top: roadY(LEAD / 2) + 32 }}
          >
            Today
          </span>

          <ul>
            {placed.map(({ stop, x, above }, i) => {
              const { item, days } = stop;
              const y = roadY(x);
              const caption = (
                <span className="my-1.5 block truncate text-xs text-navy-foreground/85">
                  {item.title}
                </span>
              );
              return (
                <motion.li
                  key={item.id}
                  initial={reduce ? false : { opacity: 0, y: above ? -26 : 26, scale: 0.7 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{
                    type: "spring",
                    stiffness: 230,
                    damping: 17,
                    delay: 0.25 + i * 0.09,
                  }}
                  className="absolute"
                  style={{
                    left: x - STONE / 2,
                    width: STONE,
                    ...(above ? { bottom: HEIGHT - y + 14 } : { top: y + 14 }),
                  }}
                >
                  <button
                    type="button"
                    onClick={() => onStop(item.id)}
                    className="group block w-full text-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-peach"
                  >
                    {above && caption}
                    <span
                      className={cn(
                        "block overflow-hidden rounded-t-[2.6rem] rounded-b-md bg-navy-foreground text-navy shadow-lift transition-transform duration-200 group-hover:-translate-y-1",
                        days < 0 && "ring-3 ring-expense",
                      )}
                    >
                      <span className={cn("block pt-3 pb-1 text-xs font-semibold", cap(item))}>
                        {days < 0 ? "Overdue" : shortDate(item.date)}
                      </span>
                      <span className="block pt-1 pb-0.5 text-lg leading-tight font-semibold">
                        {compactInr(item.amount)}
                      </span>
                      <span className="block pb-2 text-[0.7rem] text-navy/70">
                        {days < 0
                          ? `${-days} days ago`
                          : days === 0
                            ? "today"
                            : `${days} ${days === 1 ? "day" : "days"}`}
                      </span>
                    </span>
                    {!above && caption}
                  </button>
                </motion.li>
              );
            })}
          </ul>
        </div>
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1 px-7 pb-6 text-xs text-navy-foreground/75 sm:px-9">
        {KEY.map(([dot, label]) => (
          <li key={label} className="inline-flex items-center gap-1.5">
            <span className={cn("h-2.5 w-2.5 rounded-full", dot)} /> {label}
          </li>
        ))}
      </ul>
    </div>
  );
}
