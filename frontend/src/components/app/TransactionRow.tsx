import { Trash2 } from "lucide-react";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { Kolam } from "@/components/site/Kolam";
import { categoryLook } from "@/lib/categories";
import { inr, timeLabel } from "@/lib/format";
import { deleteTransaction, markPaid, restoreTransaction } from "@/lib/store";
import type { Transaction } from "@/lib/types";
import { cn } from "@/lib/utils";

/** One entry: what it was, the words it came from, and the amount. */
export function TransactionRow({
  transaction: t,
  index = 0,
}: {
  transaction: Transaction;
  index?: number;
}) {
  const income = t.type === "income";
  const look = categoryLook(t.category);
  const meta = [t.category, t.payment_method, t.party, timeLabel(t.timestamp)]
    .filter(Boolean)
    .join(" · ");
  const said = t.original_text.trim();

  const remove = () => {
    const removed = deleteTransaction(t.id);
    if (!removed) return;
    toast(`Deleted "${removed.item}"`, {
      action: { label: "Undo", onClick: () => restoreTransaction(removed) },
    });
  };

  return (
    <motion.li
      initial={{ opacity: 0, y: 22 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0, paddingTop: 0, paddingBottom: 0 }}
      transition={{ duration: 0.4, delay: Math.min(index, 8) * 0.06, ease: [0.2, 0.7, 0.2, 1] }}
      className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3.5 border-b border-border px-4 py-4 last:border-b-0 sm:gap-4 sm:px-6"
    >
      <span
        aria-hidden
        className={cn(
          "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition-transform duration-300 group-hover:-rotate-6",
          look.tile,
        )}
      >
        <look.icon className="h-5 w-5" strokeWidth={1.8} />
      </span>
      <div className="min-w-0">
        <p className="truncate font-medium">{t.item}</p>
        {said && <p className="truncate text-sm text-muted-foreground">“{said}”</p>}
        <p className="truncate text-xs text-muted-foreground">{meta}</p>
        {t.status === "unpaid" && (
          <span className="mt-1.5 flex flex-wrap items-center gap-x-2">
            <span className="rounded-full whitespace-nowrap bg-warn-soft px-2 py-0.5 text-xs font-medium text-warn">
              {income ? "To collect" : "To pay"}
            </span>
            <button
              type="button"
              onClick={() => {
                markPaid(t.id);
                toast.success(`"${t.item}" marked as settled`);
              }}
              className="py-1 whitespace-nowrap text-xs font-medium underline underline-offset-4 hover:text-income"
            >
              Mark settled
            </button>
          </span>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        <p
          className={cn(
            "text-right text-lg font-semibold tabular-nums",
            income ? "text-income" : "text-expense",
          )}
        >
          {income ? "+" : "−"}
          {inr(t.amount)}
        </p>
        <button
          type="button"
          onClick={remove}
          aria-label={`Delete ${t.item}`}
          className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-all hover:bg-expense-soft hover:text-expense focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </motion.li>
  );
}

export function EmptyState({
  title,
  hint,
  children,
}: {
  title: string;
  hint: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <Kolam size={5} className="h-32 w-32 text-peach" />
      <p className="display mt-6 text-4xl">{title}</p>
      <p className="mt-3 max-w-sm text-muted-foreground">{hint}</p>
      {children && <div className="mt-6 flex flex-wrap justify-center gap-3">{children}</div>}
    </div>
  );
}
