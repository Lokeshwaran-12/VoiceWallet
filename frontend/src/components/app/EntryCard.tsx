import { CalendarDays, Target, Trash2 } from "lucide-react";
import { motion } from "motion/react";
import { PillTabs } from "@/components/app/Tabs";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { categoryLook } from "@/lib/categories";
import { dayKey } from "@/lib/ledger";
import { CATEGORIES, PAYMENT_METHODS, type DraftEntry, type TrackKind } from "@/lib/types";
import { cn } from "@/lib/utils";

const INCOME_CATEGORIES = ["Sales", "Salary", "Income"];
const PLANS: { key: TrackKind; label: string }[] = [
  { key: "due", label: "Payment due" },
  { key: "emi", label: "Monthly EMI" },
  { key: "goal", label: "Savings goal" },
];
const PLAN_BADGE: Record<TrackKind, string> = { due: "Due", emi: "EMI", goal: "Goal" };
const field = "text-xs font-medium text-muted-foreground";

function yesterday(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return dayKey(d);
}

/** One entry found in the sentence, open for correction before it is saved. */
export function EntryCard({
  entry,
  index,
  onChange,
  onRemove,
}: {
  entry: DraftEntry;
  index: number;
  onChange: (patch: Partial<DraftEntry>) => void;
  onRemove: () => void;
}) {
  const look = categoryLook(entry.category);
  const income = entry.type === "income";
  const today = dayKey(new Date());
  const known: string[] = [...CATEGORIES];
  const categories = known.includes(entry.category) ? known : [entry.category, ...known];
  const day = entry.date === today ? "today" : entry.date === yesterday() ? "yesterday" : null;

  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, y: 70, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: 60 }}
      transition={{ type: "spring", stiffness: 240, damping: 22, delay: 0.09 * index }}
      className={cn(
        "rounded-2xl border bg-card p-4 sm:p-5",
        entry.plan ? "border-2 border-indigo shadow-soft" : "border-border",
      )}
    >
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
        <span
          aria-hidden
          className={cn("flex h-11 w-11 items-center justify-center rounded-2xl", look.tile)}
        >
          <look.icon className="h-5 w-5" strokeWidth={1.8} />
        </span>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {entry.plan ? (
            <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-indigo px-3 text-sm font-medium text-indigo-foreground">
              <Target className="h-4 w-4" /> {PLAN_BADGE[entry.plan]} → Track
            </span>
          ) : (
            <div
              className="inline-flex rounded-full bg-muted p-1"
              role="group"
              aria-label="Entry type"
            >
              {(["income", "expense"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={entry.type === t}
                  onClick={() =>
                    onChange({
                      type: t,
                      category:
                        INCOME_CATEGORIES.includes(entry.category) === (t === "income")
                          ? entry.category
                          : t === "income"
                            ? "Income"
                            : "Other",
                    })
                  }
                  className={cn(
                    "h-8 rounded-full px-3 text-sm font-medium transition-colors sm:px-4",
                    entry.type !== t
                      ? "text-muted-foreground hover:text-foreground"
                      : t === "income"
                        ? "bg-income text-primary-foreground"
                        : "bg-expense text-primary-foreground",
                  )}
                >
                  {t === "income" ? "Money in" : "Money out"}
                </button>
              ))}
            </div>
          )}
        </div>
        <button
          type="button"
          aria-label={`Remove entry ${index + 1}`}
          onClick={onRemove}
          className="flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-expense-soft hover:text-expense"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_8rem] gap-3 sm:grid-cols-[minmax(0,1fr)_10rem]">
        <label className={field}>
          What was it
          <Input
            value={entry.item}
            onChange={(e) => onChange({ item: e.target.value })}
            placeholder="Item or service"
            maxLength={80}
            className="mt-1 h-12 text-base font-medium text-foreground"
          />
        </label>
        <label className={field}>
          Amount (₹)
          <Input
            type="number"
            inputMode="decimal"
            min={0}
            value={entry.amount || ""}
            onChange={(e) => onChange({ amount: Math.max(0, Number(e.target.value)) })}
            placeholder="0"
            className={cn(
              "mt-1 h-12 text-xl font-semibold md:text-xl",
              entry.plan ? "text-indigo" : income ? "text-income" : "text-expense",
            )}
          />
        </label>
      </div>

      {entry.plan && (
        <PillTabs
          label="Track as"
          size="sm"
          className="mt-3"
          options={PLANS}
          value={entry.plan}
          onChange={(plan) => onChange({ plan })}
        />
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Date">
        <span className={cn(field, "inline-flex items-center gap-1.5")}>
          <CalendarDays className="h-4 w-4" />
          {entry.plan === "goal" ? "Reach it by" : entry.plan ? "Due on" : "When"}
        </span>
        {!entry.plan && (
          <PillTabs
            label="Day"
            size="sm"
            options={[
              { key: "today", label: "Today" },
              { key: "yesterday", label: "Yesterday" },
            ]}
            value={day}
            onChange={(k) => onChange({ date: k === "today" ? today : yesterday() })}
          />
        )}
        <Input
          type="date"
          aria-label="Custom date"
          value={entry.date}
          {...(entry.plan ? { min: today } : { max: today })}
          onChange={(e) => e.target.value && onChange({ date: e.target.value })}
          className="h-10 w-auto rounded-full px-4 text-sm text-foreground"
        />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Choice
          label="Category"
          value={entry.category}
          options={categories}
          onChange={(category) => onChange({ category })}
        />
        <Choice
          label="Paid by"
          value={entry.payment_method}
          options={
            (PAYMENT_METHODS as readonly string[]).includes(entry.payment_method)
              ? PAYMENT_METHODS
              : [entry.payment_method, ...PAYMENT_METHODS]
          }
          onChange={(payment_method) => onChange({ payment_method })}
        />
        <label className={field}>
          Person
          <Input
            value={entry.party}
            onChange={(e) => onChange({ party: e.target.value })}
            placeholder="Optional"
            maxLength={60}
            className="mt-1 h-10 text-foreground"
          />
        </label>
        <Choice
          label="Status"
          value={entry.status === "unpaid" ? "Unpaid" : "Settled"}
          options={["Settled", "Unpaid"]}
          onChange={(v) => onChange({ status: v === "Unpaid" ? "unpaid" : "paid" })}
        />
      </div>
    </motion.li>
  );
}

function Choice({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
}) {
  return (
    <label className={field}>
      {label}
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger aria-label={label} className="mt-1 h-10 w-full text-foreground">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o} value={o}>
              {o}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </label>
  );
}
