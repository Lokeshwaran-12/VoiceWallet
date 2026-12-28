import { dayKey } from "./ledger";
import type { Party, TrackItem, Transaction, TxnStatus, TxnType } from "./types";

type Row = [
  daysAgo: number,
  hour: number,
  type: TxnType,
  item: string,
  amount: number,
  category: string,
  payment: string,
  party: string | null,
  status: TxnStatus,
  said?: string,
];

const ROWS: Row[] = [
  [
    0,
    8,
    "expense",
    "Groceries",
    1200,
    "Food",
    "UPI",
    null,
    "paid",
    "Paid 1,200 for groceries by UPI",
  ],
  [0, 9, "expense", "Chai", 30, "Food", "Cash", null, "paid", "चाय पर 30 रुपये खर्च हुए"],
  [
    0,
    10,
    "income",
    "12 cotton saris",
    8400,
    "Sales",
    "UPI",
    "Meena",
    "paid",
    "Sold 12 cotton saris to Meena for 8,400",
  ],
  [
    0,
    11,
    "expense",
    "Auto to market",
    600,
    "Transport",
    "Cash",
    null,
    "paid",
    "ஆட்டோவுக்கு 600 ரூபாய் கொடுத்தேன்",
  ],
  [1, 9, "income", "Salary", 45000, "Salary", "Bank", null, "paid"],
  [
    1,
    12,
    "income",
    "Blouse pieces",
    2000,
    "Sales",
    "Cash",
    "Ramesh",
    "unpaid",
    "रमेश ने 2,000 का कपड़ा उधार लिया",
  ],
  [
    1,
    16,
    "expense",
    "Thread and buttons",
    1450,
    "Stock",
    "UPI",
    "Kumar Traders",
    "paid",
    "Bought thread and buttons from Kumar Traders for 1,450",
  ],
  [
    2,
    10,
    "income",
    "Wedding order advance",
    15000,
    "Sales",
    "Bank",
    "Meena",
    "paid",
    "Got 15,000 advance from Meena for the wedding order",
  ],
  [
    3,
    15,
    "expense",
    "Electricity bill",
    850,
    "Utilities",
    "UPI",
    null,
    "paid",
    "కరెంట్ బిల్లు 850 కట్టాను",
  ],
  [4, 11, "income", "Dupattas", 3200, "Sales", "UPI", null, "paid"],
  [
    5,
    18,
    "expense",
    "Fabric rolls",
    9800,
    "Stock",
    "Bank",
    "Kumar Traders",
    "unpaid",
    "Took fabric rolls from Kumar Traders for 9,800 on credit",
  ],
  [6, 13, "income", "Tailoring work", 1800, "Sales", "Cash", "Ramesh", "paid"],
  [
    8,
    10,
    "expense",
    "Helper wages",
    3500,
    "Wages",
    "Cash",
    null,
    "paid",
    "Paid helper 3,500 wages",
  ],
  [9, 12, "income", "Festival sale", 11200, "Sales", "UPI", null, "paid"],
  [
    11,
    9,
    "expense",
    "House rent",
    12000,
    "Rent",
    "Bank",
    null,
    "paid",
    "Paid house rent 12,000 by bank",
  ],
  [
    13,
    17,
    "income",
    "School uniforms",
    7600,
    "Sales",
    "Cash",
    "Meena",
    "unpaid",
    "Sold school uniforms to Meena for 7,600 on credit",
  ],
  [15, 11, "expense", "Petrol", 500, "Transport", "UPI", null, "paid"],
  [18, 14, "income", "Curtain stitching", 2400, "Sales", "UPI", null, "paid"],
];

/** Example personal and business data, dated relative to now, for trying the app out. */
export function buildSample(now = new Date()): {
  transactions: Transaction[];
  parties: Party[];
  tracks: TrackItem[];
} {
  const transactions = ROWS.map(
    ([daysAgo, hour, type, item, amount, category, payment, party, status, said]) => {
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
        original_text: said ?? "",
        language: "en",
        timestamp: d.toISOString(),
        has_bill: false,
        status,
      } satisfies Transaction;
    },
  );
  const created = now.toISOString();
  const parties: Party[] = [
    { id: crypto.randomUUID(), name: "Meena", phone: "+91 00000 00001", created_at: created },
    { id: crypto.randomUUID(), name: "Ramesh", phone: "+91 00000 00002", created_at: created },
    { id: crypto.randomUUID(), name: "Kumar Traders", created_at: created },
  ];
  const ahead = (days: number) =>
    dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days));
  const track = (
    over: Partial<TrackItem> & Pick<TrackItem, "kind" | "title" | "amount" | "date">,
  ): TrackItem => ({
    id: crypto.randomUUID(),
    direction: "pay",
    party: null,
    months: 0,
    paid: 0,
    done: false,
    created_at: created,
    ...over,
  });
  const tracks: TrackItem[] = [
    track({
      kind: "due",
      title: "Collect from Ramesh",
      amount: 2000,
      date: ahead(2),
      direction: "receive",
      party: "Ramesh",
    }),
    track({
      kind: "due",
      title: "Pay Kumar Traders",
      amount: 9800,
      date: ahead(5),
      party: "Kumar Traders",
    }),
    track({
      kind: "emi",
      title: "Bike loan EMI",
      amount: 4200,
      date: ahead(9),
      months: 24,
      paid: 9,
    }),
    track({ kind: "due", title: "School fees", amount: 18000, date: ahead(16) }),
    track({ kind: "emi", title: "Phone EMI", amount: 1850, date: ahead(21), months: 12, paid: 4 }),
    track({ kind: "goal", title: "Emergency fund", amount: 100000, date: ahead(180), paid: 38000 }),
    track({ kind: "goal", title: "Goa trip", amount: 30000, date: ahead(75), paid: 12000 }),
  ];
  return { transactions, parties, tracks };
}
