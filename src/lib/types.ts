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

export type TrackKind = "due" | "emi" | "goal";

/** Something still to come: a payment due, a monthly EMI or a savings goal. */
export interface TrackItem {
  id: string;
  kind: TrackKind;
  title: string;
  /** due: what is owed. emi: the monthly instalment. goal: the target. */
  amount: number;
  direction: "pay" | "receive";
  party: string | null;
  /** due: due day. emi: next instalment day. goal: target day. As YYYY-MM-DD. */
  date: string;
  /** emi: instalments in total, 0 when there is no end date. */
  months: number;
  /** emi: instalments paid. goal: amount saved so far. */
  paid: number;
  done: boolean;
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
  /** Local day the money moved, or is due, as YYYY-MM-DD. */
  date: string;
  /** Set when the sentence is about the future: it goes to Track instead of the ledger. */
  plan?: TrackKind;
}

export const CATEGORIES = [
  "Sales",
  "Salary",
  "Income",
  "Stock",
  "Food",
  "Transport",
  "Rent",
  "Utilities",
  "Wages",
  "Other",
] as const;

export const PAYMENT_METHODS = ["Cash", "UPI", "Card", "Bank"] as const;
