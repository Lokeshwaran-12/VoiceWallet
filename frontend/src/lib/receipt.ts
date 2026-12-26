import type { DraftEntry } from "./types";

/**
 * Reads a receipt photo into draft entries. This is the single place to call the
 * receipt-reading service (Sarvam Document AI on the owner's server); until that
 * is connected it finds nothing and the user fills the entry in by hand.
 */
export async function readReceipt(_image: File): Promise<DraftEntry[]> {
  return [];
}

export const RECEIPT_READER_CONNECTED = false;
