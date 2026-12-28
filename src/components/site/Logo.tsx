import { cn } from "@/lib/utils";

export function Logo({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <img
        src="/logo.svg"
        alt="VoiceWallet"
        aria-hidden
        className={cn("h-8 w-8", inverted && "invert")}
      />
      <span className="text-[1.15rem] font-medium tracking-tight">VoiceWallet</span>
    </span>
  );
}
