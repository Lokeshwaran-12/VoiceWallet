import type { DraftEntry, TxnType } from "./types";

const DIGIT_SETS = ["०१२३४५६७८९", "০১২৩৪৫৬৭৮৯", "௦௧௨௩௪௫௬௭௮௯", "౦౧౨౩౪౫౬౭౮౯", "೦೧೨೩೪೫೬೭೮೯", "൦൧൨൩൪൫൬൭൮൯", "૦૧૨૩૪૫૬૭૮૯", "੦੧੨੩੪੫੬੭੮੯"];

function normalizeDigits(text: string): string {
  let out = "";
  for (const ch of text) {
    let mapped = ch;
    for (const set of DIGIT_SETS) {
      const i = set.indexOf(ch);
      if (i >= 0) {
        mapped = String(i);
        break;
      }
    }
    out += mapped;
  }
  return out;
}

const CURRENCY = "(?:₹|rs\\.?|inr|rupees?|rupaye|rupay|रुपये|रुपए|रुपया|ரூபாய்|రూపాయలు|రూపాయి|ರೂಪಾಯಿ|രൂപ|টাকা|રૂપિયા|ਰੁਪਏ)";
const MULTIPLIERS: Record<string, number> = {
  k: 1000,
  thousand: 1000,
  hazaar: 1000,
  hazar: 1000,
  हज़ार: 1000,
  हजार: 1000,
  lakh: 100000,
  lakhs: 100000,
  lac: 100000,
  लाख: 100000,
};
const NUMBER = /(\d[\d,]*(?:\.\d+)?)(?:\s*(k\b|thousand|hazaar|hazar|हज़ार|हजार|lakhs?|lac\b|लाख))?/gi;

const INCOME_WORDS = [
  "received", "receive", "got ", "sold", "sale", "sales", "income", "earned", "collected", "salary credited",
  "मिला", "मिले", "मिली", "बेचा", "बेची", "बिक्री", "आमदनी",
  "கிடைத்த", "விற்ற", "வரவு", "வந்தது",
  "వచ్చ", "అమ్మ", "ಬಂತು", "ಮಾರಿ", "കിട്ടി", "വിറ്റു", "পেয়েছি", "বিক্রি", "મળ્યા", "વેચ્યા", "ਮਿਲੇ", "ਵੇਚ",
];
const UNPAID_WORDS = ["credit", "udhaar", "udhar", "owe", "owes", "pending", "unpaid", "pay later", "later", "due", "उधार", "बाकी", "கடன்", "అప్పు", "ಸಾಲ", "കടം", "বাকি", "ઉધાર", "ਉਧਾਰ"];

const CATEGORY_WORDS: [string, string[]][] = [
  ["Food", ["tea", "chai", "coffee", "lunch", "dinner", "breakfast", "food", "snack", "vegetable", "grocer", "milk", "rice", "चाय", "खाना", "दूध", "सब्ज़ी", "सब्जी", "பால்", "சாப்பாடு", "டீ", "పాలు", "భోజనం"]],
  ["Transport", ["auto", "petrol", "diesel", "fuel", "bus", "taxi", "cab", "train", "transport", "delivery", "courier", "पेट्रोल", "ऑटो", "किराया गाड़ी", "பெட்ரோல்", "ஆட்டோ", "పెట్రోల్"]],
  ["Rent", ["rent", "किराया", "வாடகை", "అద్దె", "ಬಾಡಿಗೆ", "വാടക"]],
  ["Utilities", ["electric", "current bill", "power bill", "water bill", "recharge", "internet", "wifi", "phone bill", "gas", "बिजली", "रिचार्ज", "மின்சார", "కరెంట్", "ಕರೆಂಟ್"]],
  ["Wages", ["salary", "wage", "labour", "labor", "helper", "staff", "worker", "मज़दूरी", "मजदूरी", "तनख्वाह", "சம்பளம்", "కూలీ", "జీతం"]],
  ["Stock", ["stock", "goods", "material", "supplier", "wholesale", "inventory", "purchase", "माल", "सामान", "சரக்கு", "సరుకు"]],
];

const PAYMENT_WORDS: [string, string[]][] = [
  ["UPI", ["upi", "gpay", "google pay", "phonepe", "phone pe", "paytm", "bhim", "यूपीआई", "யூபிஐ"]],
  ["Card", ["card", "कार्ड", "கார்டு"]],
  ["Bank", ["bank", "neft", "imps", "transfer", "cheque", "बैंक"]],
];

function has(text: string, words: string[]): boolean {
  return words.some((w) => text.includes(w));
}

interface Found {
  value: number;
  start: number;
  end: number;
}

function findNumbers(segment: string): Found[] {
  const found: Found[] = [];
  for (const m of segment.matchAll(NUMBER)) {
    const raw = (m[1] ?? "").replace(/,/g, "");
    const base = Number.parseFloat(raw);
    if (!Number.isFinite(base)) continue;
    const mult = m[2] ? (MULTIPLIERS[m[2].toLowerCase()] ?? 1) : 1;
    const start = m.index ?? 0;
    found.push({ value: base * mult, start, end: start + m[0].length });
  }
  return found;
}

function pickAmount(segment: string, numbers: Found[]): Found | undefined {
  if (numbers.length <= 1) return numbers[0];
  const before = new RegExp(`(?:${CURRENCY}|\\bfor|\\bof)\\s*$`, "i");
  const after = new RegExp(`^\\s*${CURRENCY}`, "i");
  const marked = numbers.find(
    (n) => before.test(segment.slice(0, n.start)) || after.test(segment.slice(n.end)),
  );
  if (marked) return marked;
  return numbers.reduce((best, n) => (n.value > best.value ? n : best));
}

function findParty(segment: string): string {
  const m = segment.match(/\b(?:from|to)\s+((?:[A-Z][\p{L}.'-]*)(?:\s+[A-Z][\p{L}.'-]*){0,2})/u);
  return m?.[1]?.trim() ?? "";
}

function cleanItem(segment: string, amount: Found, party: string): string {
  let text = segment.slice(0, amount.start) + " " + segment.slice(amount.end);
  if (party) text = text.replace(new RegExp(`\\b(?:from|to)\\s+${party.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`), " ");
  text = text
    .replace(new RegExp(CURRENCY, "gi"), " ")
    .replace(/\b(?:by|via|through|in|on|using)\s+(?:upi|gpay|google pay|phonepe|phone pe|paytm|cash|card|bank(?: transfer)?|credit)\b/gi, " ")
    .replace(/\b(?:she|he|they|i|we)\s+(?:paid|gave)\b/gi, " ")
    .replace(/^\s*(?:i|we)\b/i, " ")
    .replace(/\b(?:paid|pay|spent|spend|bought|buy|sold|sell|received|receive|got|gave|give|earned|collected|today|worth)\b/gi, " ")
    .replace(/\b(?:for|on|of|at|the|a|an|is|was|were|and)\b(?=\s*$)/gi, " ")
    .replace(/^\s*(?:for|on|of|the|a|an|and)\b/gi, " ")
    .replace(/[.,;:।!?]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  text = text.replace(/\s+(?:for|on|of|at)$/i, "").replace(/^(?:for|on|of)\s+/i, "");
  if (!text) return "";
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function splitSegments(text: string): string[] {
  const rough = text
    .split(/\s*(?:[.;।\n]+(?=\s|$)|,\s+(?!\d{3})|\s+and\s+|\s+then\s+|\s+aur\s+|\s+और\s+|\s+மற்றும்\s+|\s+మరియు\s+|\s+ಮತ್ತು\s+)\s*/i)
    .map((s) => s.trim())
    .filter(Boolean);
  const merged: string[] = [];
  for (const part of rough) {
    const last = merged.length - 1;
    const lastPart = merged[last];
    if (lastPart !== undefined && !/\d/.test(part)) merged[last] = `${lastPart} ${part}`;
    else if (lastPart !== undefined && !/\d/.test(lastPart)) merged[last] = `${lastPart} ${part}`;
    else merged.push(part);
  }
  return merged;
}

let counter = 0;

/** Turns a spoken or typed sentence into editable ledger entries. */
export function parseEntries(input: string): DraftEntry[] {
  const text = normalizeDigits(input).trim();
  if (!text) return [];
  const entries: DraftEntry[] = [];
  for (const segment of splitSegments(text)) {
    const amount = pickAmount(segment, findNumbers(segment));
    if (!amount || amount.value <= 0) continue;
    const lower = ` ${segment.toLowerCase()} `;
    const type: TxnType = has(lower, INCOME_WORDS) ? "income" : "expense";
    const party = findParty(segment);
    const matchedCategory = CATEGORY_WORDS.find(([, words]) => has(lower, words))?.[0];
    const category = type === "income" ? "Sales" : (matchedCategory ?? "Other");
    const payment = PAYMENT_WORDS.find(([, words]) => has(lower, words))?.[0] ?? "Cash";
    const item = cleanItem(segment, amount, party);
    counter += 1;
    entries.push({
      key: `draft-${counter}`,
      type,
      item: item || (type === "income" ? "Sale" : category),
      amount: Math.round(amount.value * 100) / 100,
      category,
      payment_method: payment,
      party,
      status: has(lower, UNPAID_WORDS) ? "unpaid" : "paid",
      original_text: segment,
    });
  }
  return entries;
}

export function blankEntry(): DraftEntry {
  counter += 1;
  return {
    key: `draft-${counter}`,
    type: "expense",
    item: "",
    amount: 0,
    category: "Other",
    payment_method: "Cash",
    party: "",
    status: "paid",
    original_text: "",
  };
}
