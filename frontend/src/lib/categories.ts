import {
  ArrowDownLeft,
  Banknote,
  Bus,
  HandCoins,
  House,
  IndianRupee,
  Package,
  ReceiptText,
  Store,
  UtensilsCrossed,
  Zap,
  type LucideIcon,
} from "lucide-react";

export interface CategoryLook {
  icon: LucideIcon;
  /** Tinted tile behind the icon. */
  tile: string;
  /** Solid bar in charts. */
  bar: string;
}

const OTHER: CategoryLook = {
  icon: IndianRupee,
  tile: "bg-secondary text-foreground",
  bar: "bg-foreground/60",
};

const LOOKS: Record<string, CategoryLook> = {
  Sales: { icon: Store, tile: "bg-income-soft text-income", bar: "bg-income" },
  Salary: { icon: Banknote, tile: "bg-income-soft text-income", bar: "bg-income" },
  Income: { icon: ArrowDownLeft, tile: "bg-income-soft text-income", bar: "bg-income" },
  Stock: { icon: Package, tile: "bg-lavender/30 text-indigo", bar: "bg-lavender" },
  Food: { icon: UtensilsCrossed, tile: "bg-peach/30 text-foreground", bar: "bg-peach" },
  Transport: { icon: Bus, tile: "bg-sky/30 text-foreground", bar: "bg-sky" },
  Rent: { icon: House, tile: "bg-teal-soft text-teal", bar: "bg-teal" },
  Utilities: { icon: Zap, tile: "bg-amber/30 text-foreground", bar: "bg-amber" },
  Bills: { icon: ReceiptText, tile: "bg-amber/30 text-foreground", bar: "bg-amber" },
  Wages: { icon: HandCoins, tile: "bg-indigo-soft text-indigo", bar: "bg-indigo" },
};

export function categoryLook(category: string): CategoryLook {
  return LOOKS[category] ?? OTHER;
}
