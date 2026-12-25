import { cn } from "@/lib/utils";

export function Logo({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        aria-hidden
        className={cn(
          "flex h-8 w-8 items-end justify-center gap-[3px] rounded-[9px] pb-[7px]",
          inverted ? "bg-navy-foreground" : "bg-foreground",
        )}
      >
        {[8, 16, 11, 19].map((h, i) => (
          <span
            key={i}
            style={{ height: h }}
            className={cn("w-[3px] rounded-full", i === 3 ? "bg-peach" : inverted ? "bg-navy" : "bg-background")}
          />
        ))}
      </span>
      <span className="text-[1.15rem] font-medium tracking-tight">VoiceWallet</span>
    </span>
  );
}
