import { useCallback, useEffect, useState } from "react";
import { SCRIPTS } from "./scripts";

const TICK = 270;
const THINK = 4;
const HOLD = 11;

export type SpokenPhase = "speaking" | "sorting" | "done";

/**
 * Plays an example sentence: words arrive one by one, then the entries.
 * Shows the finished state on the server and for visitors who prefer less motion.
 */
export function useSpokenScript({ loop, start = true }: { loop: boolean; start?: boolean }) {
  const [index, setIndex] = useState(0);
  const [step, setStep] = useState(Number.MAX_SAFE_INTEGER);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!start || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setStep(0);
    setPlaying(true);
  }, [start]);

  const script = SCRIPTS[index % SCRIPTS.length] ?? SCRIPTS[0]!;
  const words = script.said.split(" ");
  const sorted = words.length + THINK;
  const end = sorted + script.rows.length * 2 + HOLD;

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => setStep((s) => Math.min(s + 1, end)), TICK);
    return () => window.clearInterval(id);
  }, [playing, end]);

  useEffect(() => {
    if (!playing || step < end) return;
    if (loop) {
      setIndex((i) => (i + 1) % SCRIPTS.length);
      setStep(0);
    } else setPlaying(false);
  }, [playing, step, end, loop]);

  const choose = useCallback((next: number) => {
    setIndex(next);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setStep(still ? Number.MAX_SAFE_INTEGER : 0);
    setPlaying(!still);
  }, []);

  const toggle = useCallback(() => setPlaying((p) => !p), []);

  const phase: SpokenPhase = step < words.length ? "speaking" : step < sorted ? "sorting" : "done";
  return {
    index,
    script,
    words,
    phase,
    playing,
    heard: Math.min(step, words.length),
    shown: Math.min(script.rows.length, Math.max(0, Math.ceil((step - sorted + 1) / 2))),
    choose,
    toggle,
  };
}
