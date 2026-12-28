import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const GLYPHS =
  "अआइकखगचजटडतदनपबमयरलवसह₹அஆஇகசடதநபமயரலவఅఆఇకగచజటతదనపమయರಲವಸಹಅಆಕಗಚಜಟತದನപമയരലവസഹഅആകഗঅআকখগচজটতদনপমગુજરાતીકખગਪੰਜਾਬੀਕਖਗABDEGHKLMNPRSTaeknrsu0123456789";
const CELL = 34;

interface Cell {
  glyph: string;
  phase: number;
  speed: number;
}

/** Decorative field of Indian-script letters that shimmers in soft colour bands. */
export function LetterRain({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const glyphs = Array.from(GLYPHS);
    const pick = () => glyphs[Math.floor(Math.random() * glyphs.length)] ?? "अ";
    const styles = getComputedStyle(document.documentElement);
    const colors = ["--peach", "--sky", "--lavender"].map((v) => styles.getPropertyValue(v).trim());
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let cols = 0;
    let rows = 0;
    let cells: Cell[] = [];
    let raf = 0;
    let last = 0;
    let visible = true;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const { width, height } = canvas.getBoundingClientRect();
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(width / CELL) + 1;
      rows = Math.ceil(height / CELL) + 1;
      cells = Array.from({ length: cols * rows }, () => ({
        glyph: pick(),
        phase: Math.random() * Math.PI * 2,
        speed: 0.4 + Math.random() * 0.9,
      }));
      draw(performance.now());
    };

    const draw = (time: number) => {
      const { width, height } = canvas.getBoundingClientRect();
      ctx.clearRect(0, 0, width, height);
      ctx.font = `500 16px "Geist", system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const t = time / 1000;
      for (let c = 0; c < cols; c++) {
        const band = (c / Math.max(cols - 1, 1)) * (colors.length - 1);
        ctx.fillStyle = colors[Math.round(band)] ?? "currentColor";
        for (let r = 0; r < rows; r++) {
          const cell = cells[c * rows + r];
          if (!cell) continue;
          const wave = Math.sin(cell.phase + t * cell.speed + r * 0.35 - t * 0.6);
          ctx.globalAlpha = 0.18 + 0.72 * Math.max(0, wave);
          ctx.fillText(cell.glyph, c * CELL + CELL / 2, r * CELL + CELL / 2);
        }
      }
      ctx.globalAlpha = 1;
    };

    const tick = (time: number) => {
      raf = requestAnimationFrame(tick);
      if (!visible || time - last < 70) return;
      last = time;
      for (let i = 0; i < 10; i++) {
        const cell = cells[Math.floor(Math.random() * cells.length)];
        if (cell) cell.glyph = pick();
      }
      draw(time);
    };

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true;
    });
    io.observe(canvas);
    resize();
    if (!reduce) raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  return (
    <canvas ref={ref} aria-hidden className={cn("pointer-events-none h-full w-full", className)} />
  );
}
