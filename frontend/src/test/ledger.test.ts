import { describe, expect, it } from "vitest";
import { filterTransactions, monthReport, totals, enrichParties } from "@/lib/ledger";
import { parseEntries } from "@/lib/parse";
import type { Transaction } from "@/lib/types";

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
    const unpaid = filterTransactions(data, { type: "unpaid", period: "all_time", search: "" }, now);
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

describe("turning speech into entries", () => {
  it("splits a sentence into income and expense with the right amounts", () => {
    const out = parseEntries("Sold 12 saris to Meena for 8,400 by UPI and paid 600 for auto");
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ type: "income", amount: 8400, party: "Meena", payment_method: "UPI", item: "12 saris" });
    expect(out[1]).toMatchObject({ type: "expense", amount: 600, category: "Transport", payment_method: "Cash" });
  });

  it("understands Hindi keywords, thousands and credit", () => {
    const out = parseEntries("रमेश से 2 हजार रुपये मिले और चाय पर 120 खर्च हुए");
    expect(out.map((e) => [e.type, e.amount])).toEqual([["income", 2000], ["expense", 120]]);
    expect(out[1]?.category).toBe("Food");
    expect(parseEntries("Bought fabric for 9800 on credit")[0]?.status).toBe("unpaid");
  });

  it("returns nothing when no amount is spoken", () => {
    expect(parseEntries("paid for the auto")).toEqual([]);
  });
});
