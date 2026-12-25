import { cn } from "@/lib/utils";

const HEIGHTS = [38, 62, 84, 52, 96, 70, 44, 88, 60, 100, 72, 48, 90, 58, 78, 40, 94, 66, 50, 82, 56, 74, 42, 64];

export function Waveform({
  active = true,
  bars = 24,
  className,
  barClassName = "bg-current",
}: {
  active?: boolean;
  bars?: number;
  className?: string;
  barClassName?: string;
}) {
  return (
    <span aria-hidden className={cn("flex items-center gap-[3px]", className)}>
      {HEIGHTS.slice(0, bars).map((h, i) => (
        <span
          key={i}
          className={cn("w-[3px] origin-center rounded-full animate-wave", barClassName)}
          style={{
            height: `${h}%`,
            animationDelay: `${(i % 7) * -0.16}s`,
            animationDuration: `${0.9 + (i % 5) * 0.14}s`,
            animationPlayState: active ? "running" : "paused",
            transform: active ? undefined : "scaleY(0.25)",
          }}
        />
      ))}
    </span>
  );
}
