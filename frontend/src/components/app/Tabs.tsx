import { motion } from "motion/react";
import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface Option<K extends string> {
  key: K;
  label: ReactNode;
}

const SLIDE = { type: "spring", stiffness: 420, damping: 34 } as const;

/** Pill filters whose dark fill slides to the chosen one. */
export function PillTabs<K extends string>({
  label,
  options,
  value,
  onChange,
  size = "md",
  className,
}: {
  label: string;
  options: readonly Option<K>[];
  value: K | null;
  onChange: (key: K) => void;
  size?: "sm" | "md";
  className?: string;
}) {
  const id = useId();
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "no-scrollbar inline-flex max-w-full overflow-x-auto rounded-full border border-border bg-card p-1",
        className,
      )}
    >
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          aria-pressed={value === o.key}
          onClick={() => onChange(o.key)}
          className={cn(
            "relative shrink-0 rounded-full font-medium whitespace-nowrap transition-colors duration-200 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
            size === "sm" ? "h-8 px-3.5 text-sm" : "h-10 px-4 text-sm sm:px-5",
            value === o.key ? "text-background" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {value === o.key && (
            <motion.span
              layoutId={id}
              transition={SLIDE}
              className="absolute inset-0 rounded-full bg-foreground"
            />
          )}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

/** Text tabs with an underline that slides to the chosen one. */
export function LineTabs<K extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly Option<K>[];
  value: K;
  onChange: (key: K) => void;
}) {
  const id = useId();
  return (
    <div
      role="group"
      aria-label={label}
      className="no-scrollbar flex gap-1 overflow-x-auto border-b border-border sm:gap-3"
    >
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          aria-pressed={value === o.key}
          onClick={() => onChange(o.key)}
          className={cn(
            "relative h-12 shrink-0 px-3 text-[0.95rem] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
            value === o.key ? "text-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
          {value === o.key && (
            <motion.span
              layoutId={id}
              transition={SLIDE}
              className="absolute inset-x-2 bottom-0 h-[3px] rounded-t-full bg-foreground"
            />
          )}
        </button>
      ))}
    </div>
  );
}
