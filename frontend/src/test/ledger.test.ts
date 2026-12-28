import { describe, expect, it, vi } from "vitest";
import { trustedLines } from "@/lib/ai-queries";
import { answer, detectIntent } from "@/lib/assistant";
import {
  filterTransactions,
  healthScore,
  monthReport,
  monthTotals,
  timestampFor,
  totals,
  enrichParties,
  owedReminders,
} from "@/lib/ledger";
import { toDraft } from "@/lib/extract";
import { parseEntries } from "@/lib/parse";
import { daysUntil, dueLabel, emiRemaining, goalPerMonth, nextMonth } from "@/lib/track";
import type { TrackItem, Transaction } from "@/lib/types";

const now = new Date(2026, 11, 25, 14, 0, 0);
function txn(over: Partial<Transaction>): Transaction {
  return {
    id: Math.random().toString(36).slice(2),
    type: "expense",
    item: "x",
    amount: 100,
    category: "Other",
    payment_method: "Cash",
    party: null,
    original_text: "",
    language: "en",
    timestamp: new Date(2026, 11, 20, 10).toISOString(),
    has_bill: false,
    status: "paid",
    ...over,
  };
}

const data = [
  txn({ type: "income", amount: 8400, party: "Meena" }),
  txn({ type: "income", amount: 2000, party: "Ramesh", status: "unpaid" }),
  txn({ amount: 600, category: "Transport" }),
  txn({ amount: 1400, category: "Stock", party: "meena", status: "unpaid" }),
  txn({ type: "income", amount: 5000, timestamp: new Date(2026, 10, 3).toISOString() }),
];

describe("ledger maths", () => {
  it("net is money received minus money paid", () => {
    expect(totals(data.slice(0, 4))).toEqual({ received: 10400, paid: 2000, net: 8400 });
  });

  it("this month excludes older entries and unpaid shows only unpaid", () => {
    const month = filterTransactions(data, { type: "all", period: "this_month", search: "" }, now);
    expect(month).toHaveLength(4);
    const unpaid = filterTransactions(
      data,
      { type: "unpaid", period: "all_time", search: "" },
      now,
    );
    expect(unpaid.map((t) => t.amount).sort()).toEqual([1400, 2000]);
  });

  it("month report: profit is sales minus expenses, pending split out", () => {
    const r = monthReport(data, now);
    expect(r).not.toBeNull();
    expect(r?.sales).toBe(10400);
    expect(r?.expenses).toBe(2000);
    expect(r?.profit).toBe(8400);
    expect(r?.received).toBe(8400);
    expect(r?.toPay).toBe(1400);
    expect(r?.topCategory).toBe("Stock");
  });

  it("party balances come from unpaid entries with that name", () => {
    const [meena] = enrichParties([{ id: "1", name: "Meena", created_at: "" }], data);
    expect(meena?.total_sales).toBe(8400);
    expect(meena?.to_pay).toBe(1400);
    expect(meena?.to_collect).toBe(0);
  });
});

describe("date range and reminders", () => {
  it("chosen dates include both ends and reach past this month", () => {
    const opts = { type: "all", period: "this_month", search: "" } as const;
    const nov = filterTransactions(data, { ...opts, from: "2026-11-03", to: "2026-11-03" }, now);
    expect(nov.map((t) => t.amount)).toEqual([5000]);
    expect(
      filterTransactions(data, { ...opts, from: "2026-12-20", to: "2026-12-20" }, now),
    ).toHaveLength(4);
  });

  it("reminds about people who owe, counting days from their oldest unpaid entry", () => {
    const people = ["Meena", "Ramesh"].map((name) => ({ id: name, name, created_at: "" }));
    expect(owedReminders(people, data, now)).toEqual([{ name: "Ramesh", amount: 2000, days: 5 }]);
  });
});

describe("turning speech into entries", () => {
  it("splits a sentence into income and expense with the right amounts", () => {
    const out = parseEntries("Sold 12 saris to Meena for 8,400 by UPI and paid 600 for auto");
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({
      type: "income",
      amount: 8400,
      party: "Meena",
      payment_method: "UPI",
      item: "12 saris",
    });
    expect(out[1]).toMatchObject({
      type: "expense",
      amount: 600,
      category: "Transport",
      payment_method: "Cash",
    });
  });

  it("understands Hindi keywords, thousands and credit", () => {
    const out = parseEntries("रमेश से 2 हजार रुपये मिले और चाय पर 120 खर्च हुए");
    expect(out.map((e) => [e.type, e.amount])).toEqual([
      ["income", 2000],
      ["expense", 120],
    ]);
    expect(out[1]?.category).toBe("Food");
    expect(parseEntries("Bought fabric for 9800 on credit")[0]?.status).toBe("unpaid");
  });

  it("returns nothing when no amount is spoken", () => {
    expect(parseEntries("paid for the auto")).toEqual([]);
  });
});

describe("dates spoken with an entry", () => {
  it("yesterday dates the entry one day back and today stays today", () => {
    expect(parseEntries("yesterday food 500", now)[0]).toMatchObject({
      amount: 500,
      category: "Food",
      date: "2026-12-24",
    });
    expect(parseEntries("paid 600 for auto", now)[0]?.date).toBe("2026-12-25");
  });

  it("an entry dated on another day is saved on that day", () => {
    expect(new Date(timestampFor("2026-12-24", now)).getDate()).toBe(24);
    expect(timestampFor("2026-12-25", now)).toBe(now.toISOString());
  });
});

describe("personal and business sentences", () => {
  it("salary is money in and groceries are a food expense", () => {
    const out = parseEntries("Received salary 45,000, spent 1,200 on groceries", now);
    expect(out.map((e) => [e.type, e.amount, e.category])).toEqual([
      ["income", 45000, "Salary"],
      ["expense", 1200, "Food"],
    ]);
  });

  it("auto and chai become two expenses", () => {
    const out = parseEntries("Paid 600 for auto and had chai for 30", now);
    expect(out.map((e) => [e.type, e.amount, e.category])).toEqual([
      ["expense", 600, "Transport"],
      ["expense", 30, "Food"],
    ]);
  });
});

describe("month total and health score", () => {
  it("this month counts only this month's entries", () => {
    expect(monthTotals(data, now).net).toBe(8400);
  });

  it("score bands: 8+ excellent, 6-8 good, 4-6 average, below 4 needs attention", () => {
    const score = (income: number, spent: number) =>
      healthScore([txn({ type: "income", amount: income }), txn({ amount: spent })], now);
    expect(score(1000, 600)).toMatchObject({ score: 9, label: "Excellent" });
    expect(score(1000, 800)).toMatchObject({ score: 7, label: "Good" });
    expect(score(1000, 1000)).toMatchObject({ score: 5, label: "Average" });
    expect(score(1000, 1300)).toMatchObject({ score: 2, label: "Needs attention" });
    expect(healthScore([txn({ amount: 500 })], now)).toBeNull();
  });
});

describe("wallet.ai answers", () => {
  it("drops an insight whose rupee figure is not one of the real totals", () => {
    const facts = "Rent ₹12,000; Stock ₹11,250";
    expect(
      trustedLines("1. Rent is ₹12,000\n2. Rent and stock take ₹10,650\nStock is high", facts),
    ).toEqual(["Rent is ₹12,000", "Stock is high"]);
  });

  it("answers what was spent today from today's entries", () => {
    const today = [
      txn({ amount: 600, timestamp: now.toISOString() }),
      txn({ amount: 30, timestamp: now.toISOString() }),
    ];
    expect(detectIntent("How much did I spend today?")).toBe("today_spent");
    expect(answer("today_spent", today, now)).toContain("₹630");
  });
});

describe("plans for Track", () => {
  it("an EMI day that has passed this month is tracked from next month", () => {
    vi.useFakeTimers({ now });
    const item = { plan: "emi", amount: 4200, date_hint: "this_month_5" };
    expect(toDraft(item, "Bike loan EMI 4,200 every month on the 5th").date).toBe("2027-01-05");
    vi.useRealTimers();
  });

  it("a promise to pay on a coming day goes to Track with that due day", () => {
    const [plan] = parseEntries("I will pay Raju 5,000 on Dec 31", now);
    expect(plan).toMatchObject({
      plan: "due",
      type: "expense",
      amount: 5000,
      party: "Raju",
      date: "2026-12-31",
    });
  });

  it("money already spent stays an ordinary entry", () => {
    expect(parseEntries("paid 600 for auto", now)[0]?.plan).toBeUndefined();
    expect(parseEntries("paid bike EMI 4,200", now)[0]?.plan).toBeUndefined();
  });

  it("a monthly EMI is tracked from its next instalment day", () => {
    const [plan] = parseEntries("Bike loan EMI 4,200 every month on the 5th", now);
    expect(plan).toMatchObject({
      plan: "emi",
      amount: 4200,
      date: "2027-01-05",
      item: "Bike loan EMI",
    });
  });

  it("counts days to a due day and names them", () => {
    expect(daysUntil("2026-12-31", now)).toBe(6);
    expect(dueLabel(6)).toBe("In 6 days");
    expect(dueLabel(0)).toBe("Due today");
    expect(dueLabel(-2)).toBe("2 days overdue");
  });

  it("an EMI moves to the same day next month, or the month's last day", () => {
    expect(nextMonth("2026-12-05")).toBe("2027-01-05");
    expect(nextMonth("2027-01-31")).toBe("2027-02-28");
  });

  it("works out what is left on a loan and what a goal needs each month", () => {
    const base: TrackItem = {
      id: "1",
      kind: "emi",
      title: "Bike",
      amount: 4200,
      direction: "pay",
      party: null,
      date: "2027-01-05",
      months: 24,
      paid: 9,
      done: false,
      created_at: "",
    };
    expect(emiRemaining(base)).toBe(63000);
    const goalItem: TrackItem = {
      ...base,
      kind: "goal",
      amount: 30000,
      paid: 12000,
      date: "2027-03-25",
      months: 0,
    };
    expect(goalPerMonth(goalItem, now)).toBe(6000);
  });
});
