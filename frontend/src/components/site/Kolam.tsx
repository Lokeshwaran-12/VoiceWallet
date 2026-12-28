import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

type Cell = readonly [col: number, row: number];

/** Dots of a diamond kolam with `size` dots along its widest row (an odd number). */
function diamond(size: number): Cell[] {
  const half = Math.floor(size / 2);
  const cells: Cell[] = [];
  for (let r = -half; r <= half; r++)
    for (let c = -(half - Math.abs(r)); c <= half - Math.abs(r); c++)
      cells.push([c + half, r + half]);
  return cells;
}

const strip = (length: number): Cell[] => Array.from({ length }, (_, i) => [i, 0] as const);

const UNIT = 40;
const D = Math.SQRT1_2;
/** North, east, south, west: where the line meets the cell and which way it runs there. */
const SIDES = [
  { x: 0, y: -1, open: [D, D], closed: [1, 0] },
  { x: 1, y: 0, open: [-D, D], closed: [0, 1] },
  { x: 0, y: 1, open: [-D, -D], closed: [-1, 0] },
  { x: -1, y: 0, open: [D, -D], closed: [0, -1] },
] as const;

/** One dot's loop. It crosses into every neighbouring dot and curls back where there is none. */
function loop([col, row]: Cell, has: (c: number, r: number) => boolean): string {
  const cx = (col + 0.5) * UNIT;
  const cy = (row + 0.5) * UNIT;
  const at = SIDES.map((s) => {
    const open = has(col + s.x, row + s.y);
    const reach = (open ? 0.5 : 0.4) * UNIT;
    return { open, x: cx + s.x * reach, y: cy + s.y * reach };
  });
  const n = (v: number) => v.toFixed(1);
  let d = "";
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const a = at[i];
    const b = at[j];
    const sa = SIDES[i];
    const sb = SIDES[j];
    if (!a || !b || !sa || !sb) continue;
    const leave = a.open ? sa.open : sa.closed;
    // At an open side the line leaves diagonally into the neighbour; at a closed one it runs along it.
    const ix = b.open ? (sb.x || -sa.x) * D : sb.closed[0];
    const iy = b.open ? (sb.y || -sa.y) * D : sb.closed[1];
    const k = 0.24 * UNIT;
    if (i === 0) d += `M${n(a.x)} ${n(a.y)}`;
    d += `C${n(a.x + leave[0] * k)} ${n(a.y + leave[1] * k)} ${n(b.x - ix * k)} ${n(b.y - iy * k)} ${n(b.x)} ${n(b.y)}`;
  }
  return `${d}Z`;
}

/**
 * A pulli kolam: the dot-and-line drawing made at the doorstep each morning.
 * It draws itself stroke by stroke the first time it is seen.
 */
export function Kolam({
  size = 5,
  shape = "diamond",
  className,
  draw = true,
}: {
  size?: number;
  shape?: "diamond" | "strip";
  className?: string;
  draw?: boolean;
}) {
  const reduce = useReducedMotion();
  const cells = shape === "strip" ? strip(size) : diamond(size);
  const keys = new Set(cells.map(([c, r]) => `${c},${r}`));
  const has = (c: number, r: number) => keys.has(`${c},${r}`);
  const width = size * UNIT;
  const height = shape === "strip" ? UNIT : width;
  const still = reduce || !draw;
  return (
    <svg
      aria-hidden
      viewBox={`-2 -2 ${width + 4} ${height + 4}`}
      fill="none"
      className={cn("pointer-events-none", className)}
    >
      {cells.map((cell, i) => (
        <g key={cell.join()}>
          <circle
            cx={(cell[0] + 0.5) * UNIT}
            cy={(cell[1] + 0.5) * UNIT}
            r="2.4"
            fill="currentColor"
          />
          <motion.path
            d={loop(cell, has)}
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
            initial={still ? false : { pathLength: 0, opacity: 0 }}
            whileInView={{ pathLength: 1, opacity: 1 }}
            viewport={{ once: true }}
            transition={{
              duration: 0.9,
              delay: 0.15 + (i / cells.length) * 1.1,
              ease: "easeInOut",
            }}
          />
        </g>
      ))}
    </svg>
  );
}
