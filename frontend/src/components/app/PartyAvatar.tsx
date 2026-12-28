import { avatarTone, initials, type AvatarTone } from "@/lib/format";
import { cn } from "@/lib/utils";

const TONES: Record<AvatarTone, string> = {
  peach: "bg-peach/30 text-foreground",
  sky: "bg-sky/30 text-foreground",
  lavender: "bg-lavender/30 text-foreground",
  income: "bg-income-soft text-income",
};

export type Balance = "owes_you" | "you_owe" | "settled";

const RINGS: Record<Balance, string> = {
  owes_you: "bg-income-soft text-income ring-2 ring-income ring-offset-2 ring-offset-card",
  you_owe: "bg-expense-soft text-expense ring-2 ring-expense ring-offset-2 ring-offset-card",
  settled: "",
};

export function PartyAvatar({
  name,
  large = false,
  balance = "settled",
  urgent = false,
}: {
  name: string;
  large?: boolean;
  /** Green when they owe you, red when you owe them. */
  balance?: Balance;
  /** Adds a pulsing red dot. */
  urgent?: boolean;
}) {
  return (
    <span aria-hidden className="relative shrink-0">
      <span
        className={cn(
          "flex items-center justify-center rounded-full font-semibold",
          large ? "h-20 w-20 text-2xl" : "h-12 w-12 text-sm",
          TONES[avatarTone(name)],
          RINGS[balance],
        )}
      >
        {initials(name)}
      </span>
      {urgent && (
        <span className="absolute -top-0.5 -right-0.5 h-3.5 w-3.5 animate-urgent rounded-full border-2 border-card bg-expense" />
      )}
    </span>
  );
}
