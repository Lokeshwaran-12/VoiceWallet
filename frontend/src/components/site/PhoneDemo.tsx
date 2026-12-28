import { BarChart3, History, House, Mic, Target, Users } from "lucide-react";
import { AnimatePresence, motion, useInView } from "motion/react";
import { useRef } from "react";
import { PillTabs } from "@/components/app/Tabs";
import { CountUp } from "@/components/site/CountUp";
import { Kolam } from "@/components/site/Kolam";
import { Reveal } from "@/components/site/Reveal";
import { Waveform } from "@/components/site/Waveform";
import { inr } from "@/lib/format";
import { cn } from "@/lib/utils";
import { SCRIPTS } from "./scripts";
import { useSpokenScript } from "./useSpokenScript";
import { EntrySlip } from "./VoiceStage";

const NAV = [House, History, Target, Users, BarChart3];

/** A phone running the app, playing one spoken entry from start to finish. */
export function PhoneDemo() {
  const phone = useRef<HTMLDivElement>(null);
  const seen = useInView(phone, { once: true, amount: 0.5 });
  const { index, script, words, heard, shown, phase, choose } = useSpokenScript({
    loop: false,
    start: seen,
  });
  const net = script.rows
    .slice(0, shown)
    .reduce((s, r) => s + (r.type === "income" ? r.amount : -r.amount), 0);
  const speaking = phase === "speaking";

  return (
    <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 sm:px-8 lg:grid-cols-2">
      <Reveal>
        <h2 className="display text-5xl sm:text-7xl">One sentence in. The day is done.</h2>
        <p className="mt-6 max-w-md text-lg text-muted-foreground">
          Mix a sale, a bill and a cup of chai in one breath. Pick a language and watch the phone
          sort it out.
        </p>
        <PillTabs
          label="Example language"
          className="mt-8"
          options={SCRIPTS.map((s) => ({ key: s.code, label: s.native }))}
          value={script.code}
          onChange={(code) => choose(SCRIPTS.findIndex((s) => s.code === code))}
        />
      </Reveal>

      <div className="relative mx-auto">
        <Kolam
          size={9}
          className="absolute top-1/2 left-1/2 w-[36rem] max-w-none -translate-1/2 text-peach/70"
        />
        <motion.div
          ref={phone}
          initial={{ opacity: 0, y: 60, rotate: 3 }}
          whileInView={{ opacity: 1, y: 0, rotate: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ type: "spring", stiffness: 70, damping: 15 }}
          className="relative w-[19.5rem] rounded-[3rem] bg-navy p-2.5 shadow-lift"
        >
          <div className="flex h-[38rem] flex-col overflow-hidden rounded-[2.5rem] bg-background">
            <div className="flex items-end justify-between px-6 pt-6">
              <div>
                <p className="text-xs text-muted-foreground">Net today</p>
                <p className={cn("display text-4xl", net < 0 ? "text-expense" : "text-income")}>
                  {net < 0 ? "−" : ""}
                  <CountUp value={Math.abs(net)} format={inr} />
                </p>
              </div>
              <span className="rounded-full border border-border bg-card px-3 py-1 text-sm">
                {script.native}
              </span>
            </div>

            <div className="mx-3 mt-4 rounded-3xl bg-navy px-5 py-5 text-center text-navy-foreground">
              <span className="relative mx-auto flex h-20 w-20 items-center justify-center">
                {speaking &&
                  [0, 1].map((d) => (
                    <span
                      key={d}
                      className="absolute inset-0 animate-ring rounded-full bg-peach"
                      style={{ animationDelay: `${d}s` }}
                    />
                  ))}
                <span className="relative flex h-full w-full items-center justify-center rounded-full bg-peach text-navy">
                  <Mic className="h-8 w-8" strokeWidth={1.7} />
                </span>
              </span>
              <Waveform
                bars={24}
                active={speaking}
                className="mt-3 h-7 justify-center text-peach"
              />
              <p
                lang={script.code}
                className="mt-3 flex min-h-[4.6rem] items-start justify-center text-sm leading-relaxed"
              >
                {phase === "sorting" ? (
                  <span className="sheen-text">Picking out each entry…</span>
                ) : (
                  words.slice(0, heard).join(" ")
                )}
              </p>
            </div>

            <ul className="mx-3 mt-3 flex-1 space-y-2">
              <AnimatePresence mode="popLayout">
                {script.rows.slice(0, shown).map((row, i) => (
                  <EntrySlip key={`${index}-${row.item}`} row={row} index={i} small />
                ))}
              </AnimatePresence>
            </ul>

            <div
              aria-hidden
              className="mx-3 mb-3 flex items-center justify-around rounded-2xl border border-border bg-card py-3"
            >
              {NAV.map((Icon, i) => (
                <Icon key={i} className={cn("h-5 w-5", i > 0 && "text-muted-foreground")} />
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
