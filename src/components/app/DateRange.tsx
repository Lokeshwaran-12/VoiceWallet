import { CalendarDays, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import type { DateRange as Range } from "react-day-picker";
import { Calendar } from "@/components/ui/calendar";
import { inr } from "@/lib/format";
import { dayKey, totals } from "@/lib/ledger";
import type { Transaction } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface DayRange {
  from?: string;
  to?: string;
}

const toDate = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
};
const short = (key: string) =>
  toDate(key).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const back = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return dayKey(d);
};

/** Picks a start and end day on a calendar and adds up what moved in between. */
export function DateRange({
  value,
  onChange,
  entries,
}: {
  value: DayRange;
  onChange: (range: DayRange) => void;
  entries: Transaction[];
}) {
  const [open, setOpen] = useState(false);
  const active = Boolean(value.from);
  const { received, paid, net } = totals(entries);
  const selected: Range | undefined = value.from
    ? { from: toDate(value.from), to: value.to ? toDate(value.to) : undefined }
    : undefined;
  const label = !value.from
    ? "Pick dates"
    : value.to && value.to !== value.from
      ? `${short(value.from)} – ${short(value.to)}`
      : short(value.from);

  return (
    <>
      <div
        className={cn(
          "inline-flex h-12 items-center rounded-full border transition-colors",
          active
            ? "border-foreground bg-foreground text-background"
            : "border-border bg-card hover:border-foreground",
        )}
      >
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className={cn(
            "inline-flex h-full items-center gap-2 rounded-full pl-4 text-sm font-medium",
            active ? "pr-2" : "pr-5",
          )}
        >
          <CalendarDays className="h-4 w-4" /> {label}
        </button>
        {active && (
          <button
            type="button"
            aria-label="Clear dates"
            onClick={() => onChange({})}
            className="mr-1.5 flex h-9 w-9 items-center justify-center rounded-full hover:bg-background/15"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 30 }}
            className="w-full overflow-hidden"
          >
            <div className="grid gap-5 rounded-3xl border border-border bg-card p-4 sm:p-6 md:grid-cols-[auto_minmax(0,1fr)]">
              <Calendar
                mode="range"
                selected={selected}
                defaultMonth={value.from ? toDate(value.from) : new Date()}
                disabled={{ after: new Date() }}
                onSelect={(range) =>
                  onChange({
                    ...(range?.from ? { from: dayKey(range.from) } : {}),
                    ...(range?.from ? { to: dayKey(range.to ?? range.from) } : {}),
                  })
                }
                className="mx-auto bg-transparent p-0 [--cell-size:2.6rem]"
              />
              <div className="flex flex-col justify-between gap-5 md:border-l md:border-border md:pl-6">
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ["Last 7 days", 6],
                      ["Last 15 days", 14],
                      ["Last 30 days", 29],
                    ] as const
                  ).map(([text, days]) => (
                    <button
                      key={text}
                      type="button"
                      onClick={() => onChange({ from: back(days), to: back(0) })}
                      className="h-9 rounded-full border border-border px-4 text-sm font-medium text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
                    >
                      {text}
                    </button>
                  ))}
                </div>
                {active ? (
                  <dl className="space-y-2.5">
                    <Line label="Money in" value={`+${inr(received)}`} tone="text-income" />
                    <Line label="Money out" value={`−${inr(paid)}`} tone="text-expense" />
                    <div className="flex items-baseline justify-between gap-3 border-t border-border pt-3">
                      <dt className="font-medium">Net for these days</dt>
                      <dd className="display text-4xl">
                        {net < 0 ? "−" : ""}
                        {inr(net)}
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <p className="display text-3xl text-muted-foreground">
                    Tap a start day, then an end day.
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function Line({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("text-lg font-semibold tabular-nums", tone)}>{value}</dd>
    </div>
  );
}
