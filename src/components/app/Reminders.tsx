import { Phone } from "lucide-react";
import { motion } from "motion/react";
import { PartyAvatar } from "@/components/app/PartyAvatar";
import { useTools } from "@/components/app/tools";
import { inr } from "@/lib/format";
import { OVERDUE_DAYS, type Reminder } from "@/lib/ledger";
import { card } from "@/lib/ui";
import { cn } from "@/lib/utils";

const waiting = (days: number) =>
  days === 0 ? "Unpaid since today" : `Unpaid for ${days} ${days === 1 ? "day" : "days"}`;

/** Someone who owes money, how long it has been, and a call button. */
export function ReminderCard({ reminder: r, index }: { reminder: Reminder; index: number }) {
  const { call } = useTools();
  return (
    <motion.li
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 220, damping: 22, delay: 0.08 * index }}
      className={cn(card, "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 p-4 sm:p-5")}
    >
      <PartyAvatar name={r.name} balance="owes_you" urgent />
      <div className="min-w-0">
        <p className="truncate text-sm text-muted-foreground">{r.name} owes you</p>
        <p className="display text-3xl text-income">{inr(r.amount)}</p>
        <p
          className={cn(
            "mt-1 text-sm",
            r.days > OVERDUE_DAYS ? "font-semibold text-expense" : "text-foreground/75",
          )}
        >
          {waiting(r.days)}
        </p>
      </div>
      <button
        type="button"
        onClick={() => call(r)}
        aria-label={`Call ${r.name} now`}
        className="group inline-flex h-12 items-center gap-2 rounded-full bg-income px-4 font-medium text-primary-foreground transition-transform hover:-translate-y-0.5 active:scale-95 sm:px-5"
      >
        <Phone className="h-4 w-4 group-hover:animate-ringing" /> Call now
      </button>
    </motion.li>
  );
}
