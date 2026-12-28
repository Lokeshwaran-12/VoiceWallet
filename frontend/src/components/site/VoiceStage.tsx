import { Mic, Pause, Play } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Waveform } from "@/components/site/Waveform";
import { categoryLook } from "@/lib/categories";
import { inr } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { SpokenRow } from "./scripts";
import { useSpokenScript } from "./useSpokenScript";

/** The hero demonstration: someone speaks, and their words turn into entries. */
export function VoiceStage() {
  const { script, words, heard, shown, phase, playing, toggle } = useSpokenScript({ loop: true });
  const speaking = phase === "speaking";
  return (
    <section
      aria-label="Example of speaking an expense"
      className="relative grid overflow-hidden rounded-[2rem] bg-navy text-left text-navy-foreground shadow-lift md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]"
    >
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-4 p-5 sm:gap-6 sm:p-8">
        <span className="relative flex h-14 w-14 items-center justify-center sm:h-20 sm:w-20">
          {speaking &&
            playing &&
            [0, 1].map((d) => (
              <span
                key={d}
                aria-hidden
                className="absolute inset-0 animate-ring rounded-full bg-peach"
                style={{ animationDelay: `${d}s` }}
              />
            ))}
          <span className="relative flex h-full w-full items-center justify-center rounded-full bg-peach text-navy">
            <Mic className="h-6 w-6 sm:h-8 sm:w-8" strokeWidth={1.8} />
          </span>
        </span>
        <div className="min-w-0">
          <div className="flex h-10 items-center gap-4">
            <p className="shrink-0 font-medium">
              {speaking
                ? `Speaking in ${script.english}…`
                : phase === "sorting"
                  ? "Understanding…"
                  : `Heard in ${script.english}`}
            </p>
            <Waveform
              bars={20}
              active={speaking && playing}
              className="h-8 min-w-0 overflow-hidden text-peach max-sm:hidden"
            />
          </div>
          <p
            lang={script.code}
            className="mt-3 min-h-[6.5rem] text-xl leading-relaxed sm:text-2xl sm:leading-relaxed"
          >
            <span className="sr-only">{script.said}</span>
            <span aria-hidden>
              {words.map((w, i) => (
                <motion.span
                  key={`${script.code}-${i}`}
                  initial={false}
                  animate={{ opacity: i < heard ? 1 : 0, y: i < heard ? 0 : 8 }}
                  transition={{ duration: 0.25 }}
                  className="inline-block whitespace-pre"
                >
                  {w}{" "}
                </motion.span>
              ))}
            </span>
          </p>
        </div>
      </div>

      <ul className="min-h-[15.5rem] space-y-2.5 bg-navy-foreground/8 p-5 sm:p-6">
        <AnimatePresence mode="popLayout">
          {script.rows.slice(0, shown).map((row, i) => (
            <EntrySlip key={`${script.code}-${row.item}`} row={row} index={i} />
          ))}
          {shown === 0 && (
            <motion.li
              key="waiting"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex h-full min-h-[12rem] items-center justify-center text-navy-foreground/70"
            >
              {phase === "sorting" ? (
                <span className="sheen-text text-lg">Picking out each entry…</span>
              ) : (
                "Entries land here"
              )}
            </motion.li>
          )}
        </AnimatePresence>
      </ul>

      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? "Pause the example" : "Play the example"}
        className="absolute bottom-3 left-3 flex h-10 w-10 items-center justify-center rounded-full text-navy-foreground/75 transition-colors hover:bg-navy-foreground/15 hover:text-navy-foreground"
      >
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
      </button>
    </section>
  );
}

export function EntrySlip({
  row,
  index,
  small = false,
}: {
  row: SpokenRow;
  index: number;
  small?: boolean;
}) {
  const look = categoryLook(row.category);
  const income = row.type === "income";
  return (
    <motion.li
      layout
      initial={{ opacity: 0, x: -50, rotate: -3 }}
      animate={{ opacity: 1, x: 0, rotate: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.15 } }}
      transition={{ type: "spring", stiffness: 240, damping: 20 }}
      data-index={index}
      className={cn(
        "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-card text-card-foreground shadow-soft",
        small ? "p-2.5" : "p-3",
      )}
    >
      <span
        className={cn(
          "flex items-center justify-center rounded-xl",
          look.tile,
          small ? "h-9 w-9" : "h-11 w-11",
        )}
      >
        <look.icon className="h-[18px] w-[18px]" strokeWidth={1.8} />
      </span>
      <div className="min-w-0">
        <p className={cn("truncate font-medium", small && "text-sm")}>{row.item}</p>
        <p className="truncate text-xs text-muted-foreground">{row.meta}</p>
      </div>
      <p
        className={cn(
          "font-semibold tabular-nums",
          small ? "text-sm" : "text-lg",
          income ? "text-income" : "text-expense",
        )}
      >
        {income ? "+" : "−"}
        {inr(row.amount)}
      </p>
    </motion.li>
  );
}
