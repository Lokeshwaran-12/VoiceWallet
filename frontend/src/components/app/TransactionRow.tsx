import { ArrowDownLeft, ArrowUpRight, Trash2 } from "lucide-react";
import { motion } from "motion/react";
import { toast } from "sonner";
import { inr, timeLabel } from "@/lib/format";
import { deleteTransaction, markPaid, restoreTransaction } from "@/lib/store";
import type { Transaction } from "@/lib/types";
import { cn } from "@/lib/utils";

export function TransactionRow({ transaction: t }: { transaction: Transaction }) {
  const income = t.type === "income";
  const meta = [t.category, t.payment_method, t.party, timeLabel(t.timestamp)].filter(Boolean).join(" · ");

  const remove = () => {
    const removed = deleteTransaction(t.id);
    if (!removed) return;
    toast(`Deleted "${removed.item}"`, {
      action: { label: "Undo", onClick: () => restoreTransaction(removed) },
    });
  };

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.25 }}
      className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-b border-border px-4 py-3.5 last:border-b-0 sm:gap-4 sm:px-6"
    >
      <span
        className={cn(
          "flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
          income ? "bg-income-soft text-income" : "bg-expense-soft text-expense",
        )}
      >
        {income ? <ArrowDownLeft className="h-[18px] w-[18px]" /> : <ArrowUpRight className="h-[18px] w-[18px]" />}
      </span>
      <div className="min-w-0">
        <p className="truncate font-medium">{t.item}</p>
        <p className="truncate text-sm text-muted-foreground">{meta}</p>
        {t.status === "unpaid" && (
          <span className="mt-1.5 inline-flex items-center gap-2">
            <span className="rounded-full bg-warn-soft px-2 py-0.5 text-xs font-medium text-warn">
              {income ? "To collect" : "To pay"}
            </span>
            <button
              type="button"
              onClick={() => {
                markPaid(t.id);
                toast.success(`"${t.item}" marked as settled`);
              }}
              className="text-xs font-medium underline underline-offset-4 hover:text-income"
            >
              Mark settled
            </button>
          </span>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        <p
          className={cn("text-right font-semibold", income ? "text-income" : "text-expense")}
          style={{ fontVariantNumeric: "tabular-nums" }}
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
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <p className="display text-3xl">{title}</p>
      <p className="mt-2 max-w-sm text-muted-foreground">{hint}</p>
      {children && <div className="mt-6 flex flex-wrap justify-center gap-3">{children}</div>}
    </div>
  );
}
