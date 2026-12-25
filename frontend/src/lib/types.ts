export type TxnType = "income" | "expense";
export type TxnStatus = "paid" | "unpaid";

export interface Transaction {
  id: string;
  type: TxnType;
  item: string;
  amount: number;
  category: string;
  payment_method: string;
  party: string | null;
  original_text: string;
  language: string;
  timestamp: string;
  has_bill: boolean;
  status: TxnStatus;
}

export interface Party {
  id: string;
  name: string;
  phone?: string;
  created_at: string;
}

export interface DraftEntry {
  key: string;
  type: TxnType;
  item: string;
  amount: number;
  category: string;
  payment_method: string;
  party: string;
  status: TxnStatus;
  original_text: string;
  resolved_timestamp?: string; // date resolved from speech (e.g. "yesterday" → actual ISO)
}

export const CATEGORIES = [
  "Sales",
  "Stock",
  "Food",
  "Transport",
  "Rent",
  "Utilities",
  "Wages",
  "Shopping",
  "Bills",
  "Entertainment",
  "Salary",
  "Vehicle",
  "Family",
  "Other",
] as const;

export const PAYMENT_METHODS = ["Cash", "UPI", "Card", "Bank"] as const;
