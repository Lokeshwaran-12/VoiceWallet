import type { DraftEntry } from "./types";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

export const RECEIPT_READER_CONNECTED = true;

/**
 * Reads a receipt/document into draft entries via Sarvam Document AI.
 * Sends the file to our backend which uses Document AI → Gemini extraction.
 */
export async function readReceipt(file: File): Promise<DraftEntry[]> {
  const form = new FormData();
  form.append("file", file, file.name || "receipt");

  const res = await fetch(`${API_URL}/api/scan-receipt`, {
    method: "POST",
    body: form,
  });

  if (!res.ok) {
    throw new Error(`Document AI error ${res.status}`);
  }

  const data = await res.json();
  let counter = Date.now();

  return (data.items ?? []).map((item: Record<string, unknown>) => ({
    key: `receipt-${counter++}`,
    type: (item.type === "income" ? "income" : "expense") as "income" | "expense",
    item: String(item.item ?? ""),
    amount: Number(item.amount) || 0,
    category: String(item.category ?? "Other"),
    payment_method: String(item.payment_method ?? "Cash"),
    party: String(item.party ?? ""),
    status: "paid" as const,
    original_text: String(item.original_text ?? ""),
    date: new Date().toISOString().split("T")[0],
  }));
}
