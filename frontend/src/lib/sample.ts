import type { Party, Transaction, TxnStatus, TxnType } from "./types";

type Row = [daysAgo: number, hour: number, type: TxnType, item: string, amount: number, category: string, payment: string, party: string | null, status: TxnStatus];

const ROWS: Row[] = [
  [0, 9, "expense", "Tea and snacks", 120, "Food", "Cash", null, "paid"],
  [0, 10, "income", "12 cotton saris", 8400, "Sales", "UPI", "Meena", "paid"],
  [0, 11, "expense", "Auto to market", 600, "Transport", "Cash", null, "paid"],
  [1, 12, "income", "Blouse pieces", 2000, "Sales", "Cash", "Ramesh", "unpaid"],
  [1, 16, "expense", "Thread and buttons", 1450, "Stock", "UPI", "Kumar Traders", "paid"],
  [2, 10, "income", "Wedding order advance", 15000, "Sales", "Bank", "Meena", "paid"],
  [3, 15, "expense", "Electricity bill", 850, "Utilities", "UPI", null, "paid"],
  [4, 11, "income", "Dupattas", 3200, "Sales", "UPI", null, "paid"],
  [5, 18, "expense", "Fabric rolls", 9800, "Stock", "Bank", "Kumar Traders", "unpaid"],
  [6, 13, "income", "Tailoring work", 1800, "Sales", "Cash", "Ramesh", "paid"],
  [8, 10, "expense", "Helper wages", 3500, "Wages", "Cash", null, "paid"],
  [9, 12, "income", "Festival sale", 11200, "Sales", "UPI", null, "paid"],
  [11, 9, "expense", "Shop rent", 6000, "Rent", "Bank", null, "paid"],
  [13, 17, "income", "School uniforms", 7600, "Sales", "Cash", "Meena", "unpaid"],
  [15, 11, "expense", "Petrol", 500, "Transport", "UPI", null, "paid"],
  [18, 14, "income", "Curtain stitching", 2400, "Sales", "UPI", null, "paid"],
];

/** Example shop data, dated relative to now, for trying the app out. */
export function buildSample(now = new Date()): { transactions: Transaction[]; parties: Party[] } {
  const transactions = ROWS.map(([daysAgo, hour, type, item, amount, category, payment, party, status]) => {
    const d = new Date(now);
    d.setDate(d.getDate() - daysAgo);
    if (daysAgo > 0) d.setHours(hour, 15, 0, 0);
    else d.setTime(Math.min(now.getTime(), new Date(d).setHours(hour, 15, 0, 0)));
    return {
      id: crypto.randomUUID(),
      type,
      item,
      amount,
      category,
      payment_method: payment,
      party,
      original_text: "",
      language: "en",
      timestamp: d.toISOString(),
      has_bill: false,
      status,
    } satisfies Transaction;
  });
  const created = now.toISOString();
  const parties: Party[] = [
    { id: crypto.randomUUID(), name: "Meena", phone: "+91 98400 12345", created_at: created },
    { id: crypto.randomUUID(), name: "Ramesh", phone: "+91 90030 54321", created_at: created },
    { id: crypto.randomUUID(), name: "Kumar Traders", created_at: created },
  ];
  return { transactions, parties };
}
