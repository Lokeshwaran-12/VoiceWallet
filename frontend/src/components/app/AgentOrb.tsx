import { motion } from "motion/react";
import { Bot } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  onClick: () => void;
  active?: boolean;
}

export function AgentOrb({ onClick, active = false }: Props) {
  return (
    <motion.button
      onClick={onClick}
      className={cn(
        "fixed bottom-24 right-4 z-50 flex h-14 w-14 items-center justify-center rounded-full shadow-lg",
        active
          ? "bg-indigo-600 text-white"
          : "bg-indigo-500 text-white hover:bg-indigo-600",
      )}
      whileTap={{ scale: 0.92 }}
      whileHover={{ scale: 1.05 }}
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 260, damping: 20 }}
      aria-label="Open financial assistant"
    >
      <Bot className="h-6 w-6" />
      {active && (
        <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-background bg-green-400" />
      )}
    </motion.button>
  );
}
