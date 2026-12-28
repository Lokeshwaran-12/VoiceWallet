import { avatarTone, initials, type AvatarTone } from "@/lib/format";
import { cn } from "@/lib/utils";

const TONES: Record<AvatarTone, string> = {
  peach: "bg-peach/30 text-foreground",
  sky: "bg-sky/30 text-foreground",
  lavender: "bg-lavender/30 text-foreground",
  income: "bg-income-soft text-income",
};

export function PartyAvatar({ name, large = false }: { name: string; large?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full font-semibold",
        large ? "h-20 w-20 text-2xl" : "h-11 w-11 text-sm",
        TONES[avatarTone(name)],
      )}
    >
      {initials(name)}
    </span>
  );
}
