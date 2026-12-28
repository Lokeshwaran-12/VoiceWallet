import { dayKey } from "./ledger";
import type { DraftEntry, TrackKind, TxnType } from "./types";

const DIGIT_SETS = [
  "०१२३४५६७८९",
  "০১২৩৪৫৬৭৮৯",
  "௦௧௨௩௪௫௬௭௮௯",
  "౦౧౨౩౪౫౬౭౮౯",
  "೦೧೨೩೪೫೬೭೮೯",
  "൦൧൨൩൪൫൬൭൮൯",
  "૦૧૨૩૪૫૬૭૮૯",
  "੦੧੨੩੪੫੬੭੮੯",
];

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

const CURRENCY =
  "(?:₹|rs\\.?|inr|rupees?|rupaye|rupay|रुपये|रुपए|रुपया|ரூபாய்|రూపాయలు|రూపాయి|ರೂಪಾಯಿ|രൂപ|টাকা|રૂપિયા|ਰੁਪਏ)";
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
const NUMBER =
  /(\d[\d,]*(?:\.\d+)?)(?:\s*(k\b|thousand|hazaar|hazar|हज़ार|हजार|lakhs?|lac\b|लाख))?/gi;

const INCOME_WORDS = [
  "received",
  "receive",
  "got ",
  "sold",
  "sale",
  "sales",
  "income",
  "earned",
  "collected",
  "salary credited",
  "मिला",
  "मिले",
  "मिली",
  "बेचा",
  "बेची",
  "बिक्री",
  "आमदनी",
  "கிடைத்த",
  "விற்ற",
  "வரவு",
  "வந்தது",
  "వచ్చ",
  "అమ్మ",
  "ಬಂತು",
  "ಮಾರಿ",
  "കിട്ടി",
  "വിറ്റു",
  "পেয়েছি",
  "বিক্রি",
  "મળ્યા",
  "વેચ્યા",
  "ਮਿਲੇ",
  "ਵੇਚ",
];
const UNPAID_WORDS = [
  "credit",
  "udhaar",
  "udhar",
  "owe",
  "owes",
  "pending",
  "unpaid",
  "pay later",
  "later",
  "due",
  "उधार",
  "बाकी",
  "கடன்",
  "అప్పు",
  "ಸಾಲ",
  "കടം",
  "বাকি",
  "ઉધાર",
  "ਉਧਾਰ",
];

const CATEGORY_WORDS: [string, string[]][] = [
  [
    "Food",
    [
      "tea",
      "chai",
      "coffee",
      "lunch",
      "dinner",
      "breakfast",
      "food",
      "snack",
      "vegetable",
      "grocer",
      "milk",
      "rice",
      "चाय",
      "खाना",
      "दूध",
      "सब्ज़ी",
      "सब्जी",
      "பால்",
      "சாப்பாடு",
      "டீ",
      "పాలు",
      "భోజనం",
    ],
  ],
  [
    "Transport",
    [
      "auto",
      "petrol",
      "diesel",
      "fuel",
      "bus",
      "taxi",
      "cab",
      "train",
      "transport",
      "delivery",
      "courier",
      "पेट्रोल",
      "ऑटो",
      "किराया गाड़ी",
      "பெட்ரோல்",
      "ஆட்டோ",
      "పెట్రోల్",
    ],
  ],
  ["Rent", ["rent", "किराया", "வாடகை", "అద్దె", "ಬಾಡಿಗೆ", "വാടക"]],
  [
    "Utilities",
    [
      "electric",
      "current bill",
      "power bill",
      "water bill",
      "recharge",
      "internet",
      "wifi",
      "phone bill",
      "gas",
      "बिजली",
      "रिचार्ज",
      "மின்சார",
      "కరెంట్",
      "ಕರೆಂಟ್",
    ],
  ],
  [
    "Wages",
    [
      "salary",
      "wage",
      "labour",
      "labor",
      "helper",
      "staff",
      "worker",
      "मज़दूरी",
      "मजदूरी",
      "तनख्वाह",
      "சம்பளம்",
      "కూలీ",
      "జీతం",
    ],
  ],
  [
    "Stock",
    [
      "stock",
      "goods",
      "material",
      "supplier",
      "wholesale",
      "inventory",
      "purchase",
      "माल",
      "सामान",
      "சரக்கு",
      "సరుకు",
    ],
  ],
];

const PAYMENT_WORDS: [string, string[]][] = [
  ["UPI", ["upi", "gpay", "google pay", "phonepe", "phone pe", "paytm", "bhim", "यूपीआई", "யூபிஐ"]],
  ["Card", ["card", "कार्ड", "கார்டு"]],
  ["Bank", ["bank", "neft", "imps", "transfer", "cheque", "बैंक"]],
];

const SALE_WORDS = [
  "sold",
  "sale",
  "sales",
  "बेचा",
  "बेची",
  "बिक्री",
  "விற்ற",
  "అమ్మ",
  "ಮಾರಿ",
  "വിറ്റു",
  "বিক্রি",
  "વેચ્યા",
  "ਵੇਚ",
];
const SALARY_WORDS = [
  "salary",
  "stipend",
  "pension",
  "तनख्वाह",
  "वेतन",
  "சம்பளம்",
  "జీతం",
  "ಸಂಬಳ",
  "ശമ്പളം",
  "বেতন",
  "પગાર",
  "ਤਨਖਾਹ",
];
const DAY_BEFORE_WORDS = ["day before yesterday", "परसों", "முந்தாநாள்", "మొన్న"];
const YESTERDAY_WORDS = [
  "yesterday",
  "कल",
  "நேற்று",
  "నిన్న",
  "ನಿನ್ನೆ",
  "ഇന്നലെ",
  "গতকাল",
  "ગઈકાલે",
  "ਕੱਲ੍ਹ",
];
const TODAY_WORDS = ["today", "आज", "இன்று", "ఈ రోజు", "ಇಂದು", "ഇന്ന്", "আজ", "આજે", "ਅੱਜ"];

const FUTURE_WORDS = [
  "will pay",
  "have to pay",
  "has to pay",
  "need to pay",
  "must pay",
  "should pay",
  "going to pay",
  "to be paid",
  "will give",
  "have to give",
  "will return",
  "have to return",
  "will receive",
  "will get",
  "will collect",
  "is due",
  "due on",
  "due by",
  "देना है",
  "देने हैं",
  "चुकाना है",
  "தர வேண்டும்",
  "కట్టాలి",
];
const EMI_WORDS = ["emi", "loan", "installment", "instalment", "किस्त", "தவணை", "వాయిదా"];
const MONTHLY_WORDS = [
  "every month",
  "each month",
  "monthly",
  "per month",
  "हर महीने",
  "மாதம் தோறும்",
  "ప్రతి నెల",
];
const GOAL_WORDS = ["want to save", "save up", "saving for", "goal", "target of", "want to buy"];

const MONTH =
  "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const DAY = "(\\d{1,2})(?:st|nd|rd|th)?";
const LEAD = "(?:\\b(?:on|by|before|till|until)\\s+(?:the\\s+)?)?";
const MONTH_DAY = new RegExp(`${LEAD}\\b${MONTH}\\s+${DAY}\\b(?![,\\d])`, "i");
const DAY_MONTH = new RegExp(`${LEAD}\\b${DAY}\\s+(?:of\\s+)?${MONTH}\\b`, "i");
const DAY_ONLY = /\b(?:on|by|before|till|until)\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)\b/i;
const RELATIVE: [RegExp, (now: Date) => Date][] = [
  [
    /\b(?:by\s+|on\s+)?day after tomorrow\b/i,
    (n) => new Date(n.getFullYear(), n.getMonth(), n.getDate() + 2),
  ],
  [
    /\b(?:by\s+|on\s+)?tomorrow\b/i,
    (n) => new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1),
  ],
  [/\b(?:by\s+)?next week\b/i, (n) => new Date(n.getFullYear(), n.getMonth(), n.getDate() + 7)],
  [/\b(?:by\s+)?next month\b/i, (n) => new Date(n.getFullYear(), n.getMonth() + 1, n.getDate())],
  [
    /\b(?:by\s+|at\s+)?(?:the\s+)?(?:end of (?:the |this )?month|month end)\b/i,
    (n) => new Date(n.getFullYear(), n.getMonth() + 1, 0),
  ],
];

interface SpokenDate {
  date: Date;
  /** True when a calendar day was named, such as "Dec 31". */
  named: boolean;
  start: number;
  end: number;
}

/** A calendar day or coming day named in a sentence, with where it sits in the text. */
function spokenDate(segment: string, now: Date): SpokenDate | undefined {
  const span = (m: RegExpExecArray) => ({ start: m.index, end: m.index + m[0].length });
  const monthIndex = (name: string) =>
    "janfebmaraprmayjunjulaugsepoctnovdec".indexOf(name.slice(0, 3).toLowerCase()) / 3;
  const md = MONTH_DAY.exec(segment);
  if (md)
    return {
      date: new Date(now.getFullYear(), monthIndex(md[1] ?? ""), Number(md[2])),
      named: true,
      ...span(md),
    };
  const dm = DAY_MONTH.exec(segment);
  if (dm)
    return {
      date: new Date(now.getFullYear(), monthIndex(dm[2] ?? ""), Number(dm[1])),
      named: true,
      ...span(dm),
    };
  for (const [pattern, resolve] of RELATIVE) {
    const m = pattern.exec(segment);
    if (m) return { date: resolve(now), named: false, ...span(m) };
  }
  const only = DAY_ONLY.exec(segment);
  if (only) {
    const day = Number(only[1]);
    const ahead = day > now.getDate() ? 0 : 1;
    return {
      date: new Date(now.getFullYear(), now.getMonth() + ahead, day),
      named: false,
      ...span(only),
    };
  }
  return undefined;
}

function tidyPlan(item: string, party: string): string {
  let text = item
    .replace(
      /\b(?:will|have to|has to|need to|must|should|going to|want to|every month|each month|monthly|per month|is due|due)\b/gi,
      " ",
    )
    .replace(/\b(?:i|we|me)\b/gi, " ");
  if (party) text = text.replace(party, " ");
  text = text
    .replace(/\s+/g, " ")
    .replace(/^(?:for|on|of|to|by)\s+/i, "")
    .replace(/\s+(?:for|on|of|to|by)$/i, "")
    .trim();
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : "";
}

/** Days back from today that a spoken phrase points at, or undefined when it names no day. */
function daysAgo(lower: string): number | undefined {
  if (has(lower, DAY_BEFORE_WORDS)) return 2;
  if (has(lower, YESTERDAY_WORDS)) return 1;
  if (has(lower, TODAY_WORDS)) return 0;
  return undefined;
}

function dayBack(now: Date, days: number): string {
  const d = new Date(now);
  d.setDate(d.getDate() - days);
  return dayKey(d);
}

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
  const m =
    segment.match(/\b(?:from|to)\s+((?:[A-Z][\p{L}.'-]*)(?:\s+[A-Z][\p{L}.'-]*){0,2})/u) ??
    segment.match(
      /\b(?:pay|paying|give|owe|repay)\s+((?:[A-Z][\p{L}.'-]*)(?:\s+[A-Z][\p{L}.'-]*){0,2})/u,
    );
  return m?.[1]?.trim() ?? "";
}

function cleanItem(segment: string, amount: Found, party: string): string {
  let text = segment.slice(0, amount.start) + " " + segment.slice(amount.end);
  if (party)
    text = text.replace(
      new RegExp(`\\b(?:from|to)\\s+${party.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`),
      " ",
    );
  text = text
    .replace(new RegExp(CURRENCY, "gi"), " ")
    .replace(
      /\b(?:by|via|through|in|on|using)\s+(?:upi|gpay|google pay|phonepe|phone pe|paytm|cash|card|bank(?: transfer)?|credit)\b/gi,
      " ",
    )
    .replace(/\b(?:she|he|they|i|we)\s+(?:paid|gave)\b/gi, " ")
    .replace(/^\s*(?:i|we)\b/i, " ")
    .replace(
      /\b(?:paid|pay|spent|spend|bought|buy|sold|sell|received|receive|got|gave|give|earned|collected|had|today|day before yesterday|yesterday|worth)\b/gi,
      " ",
    )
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
    .split(
      /\s*(?:[.;।\n]+(?=\s|$)|,\s+(?!\d{3})|\s+and\s+|\s+then\s+|\s+aur\s+|\s+और\s+|\s+மற்றும்\s+|\s+మరియు\s+|\s+ಮತ್ತು\s+)\s*/i,
    )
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
export function parseEntries(input: string, now = new Date()): DraftEntry[] {
  const text = normalizeDigits(input).trim();
  if (!text) return [];
  const entries: DraftEntry[] = [];
  let back = 0;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (const spoken of splitSegments(text)) {
    const when = spokenDate(spoken, now);
    const segment = when ? `${spoken.slice(0, when.start)} ${spoken.slice(when.end)}` : spoken;
    const amount = pickAmount(segment, findNumbers(segment));
    if (!amount || amount.value <= 0) continue;
    const lower = ` ${spoken.toLowerCase()} `;
    const type: TxnType = has(lower, INCOME_WORDS) ? "income" : "expense";
    const party = findParty(segment);
    const matchedCategory = CATEGORY_WORDS.find(([, words]) => has(lower, words))?.[0];
    const incomeCategory = has(lower, SALARY_WORDS)
      ? "Salary"
      : has(lower, SALE_WORDS)
        ? "Sales"
        : "Income";
    const category = type === "income" ? incomeCategory : (matchedCategory ?? "Other");
    back = daysAgo(lower) ?? back;
    const payment = PAYMENT_WORDS.find(([, words]) => has(lower, words))?.[0] ?? "Cash";
    const cleaned = cleanItem(segment, amount, party);

    // A sentence about the future is a plan for Track, not an entry in the ledger.
    const future = has(lower, FUTURE_WORDS);
    const goal = has(lower, GOAL_WORDS);
    const emi = has(lower, EMI_WORDS);
    let due = when?.date;
    if (due && due < today && when?.named && (future || goal || emi))
      due = new Date(due.getFullYear() + 1, due.getMonth(), due.getDate());
    const ahead = due !== undefined && due > today;
    const kind: TrackKind | undefined = goal
      ? "goal"
      : emi && (ahead || future || has(lower, MONTHLY_WORDS))
        ? "emi"
        : ahead || future
          ? "due"
          : undefined;
    if (kind && !ahead)
      due = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate() + (kind === "goal" ? 90 : 7),
      );
    const planName =
      kind === "goal"
        ? "Savings goal"
        : kind === "emi"
          ? "Monthly EMI"
          : type === "income"
            ? party
              ? `Collect from ${party}`
              : "Money to collect"
            : party
              ? `Pay ${party}`
              : "Payment due";
    const item = kind ? tidyPlan(cleaned, party) || planName : cleaned;
    counter += 1;
    entries.push({
      key: `draft-${counter}`,
      type,
      item: item || category,
      amount: Math.round(amount.value * 100) / 100,
      category,
      payment_method: payment,
      party,
      status: has(lower, UNPAID_WORDS) ? "unpaid" : "paid",
      original_text: segment,
      date: due ? dayKey(due) : dayBack(now, back),
      ...(kind ? { plan: kind } : {}),
    });
  }
  return entries;
}

export function blankEntry(now = new Date()): DraftEntry {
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
    date: dayKey(now),
  };
}
