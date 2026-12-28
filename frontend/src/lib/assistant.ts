import { inr } from "./format";
import { monthReport, todayTransactions, totals } from "./ledger";
import type { TrackItem, Transaction } from "./types";

export type Intent = "today_spent" | "month_saved" | "top_category" | "pending" | "summary";

export interface ExampleQuestion {
  intent: Intent;
  text: string;
}

const q = (a: string, b: string, c: string): ExampleQuestion[] => [
  { intent: "today_spent", text: a },
  { intent: "month_saved", text: b },
  { intent: "top_category", text: c },
];

const QUESTIONS: Record<string, ExampleQuestion[]> = {
  en: q(
    "How much did I spend today?",
    "How much did I save this month?",
    "Where does most of my money go?",
  ),
  hi: q(
    "आज मैंने कितना खर्च किया?",
    "इस महीने मैंने कितना बचाया?",
    "मेरा सबसे ज़्यादा पैसा कहाँ जाता है?",
  ),
  ta: q(
    "இன்று நான் எவ்வளவு செலவு செய்தேன்?",
    "இந்த மாதம் எவ்வளவு சேமித்தேன்?",
    "என் பணம் அதிகம் எங்கே செலவாகிறது?",
  ),
  te: q(
    "ఈ రోజు నేను ఎంత ఖర్చు చేశాను?",
    "ఈ నెల ఎంత ఆదా చేశాను?",
    "నా డబ్బు ఎక్కువగా ఎక్కడ ఖర్చవుతోంది?",
  ),
  kn: q(
    "ಇಂದು ನಾನು ಎಷ್ಟು ಖರ್ಚು ಮಾಡಿದೆ?",
    "ಈ ತಿಂಗಳು ಎಷ್ಟು ಉಳಿಸಿದೆ?",
    "ನನ್ನ ಹಣ ಹೆಚ್ಚು ಎಲ್ಲಿ ಖರ್ಚಾಗುತ್ತಿದೆ?",
  ),
  ml: q("ഇന്ന് ഞാൻ എത്ര ചെലവാക്കി?", "ഈ മാസം എത്ര ലാഭിച്ചു?", "എന്റെ പണം കൂടുതലും എവിടെ പോകുന്നു?"),
  mr: q("आज मी किती खर्च केला?", "या महिन्यात किती बचत झाली?", "माझा सर्वात जास्त पैसा कुठे जातो?"),
  bn: q("আজ আমি কত খরচ করেছি?", "এই মাসে কত সঞ্চয় করেছি?", "আমার টাকা সবচেয়ে বেশি কোথায় যায়?"),
  gu: q("આજે મેં કેટલો ખર્ચ કર્યો?", "આ મહિને કેટલી બચત થઈ?", "મારા પૈસા સૌથી વધુ ક્યાં જાય છે?"),
  pa: q(
    "ਅੱਜ ਮੈਂ ਕਿੰਨਾ ਖਰਚ ਕੀਤਾ?",
    "ਇਸ ਮਹੀਨੇ ਕਿੰਨੀ ਬੱਚਤ ਹੋਈ?",
    "ਮੇਰਾ ਸਭ ਤੋਂ ਵੱਧ ਪੈਸਾ ਕਿੱਥੇ ਜਾਂਦਾ ਹੈ?",
  ),
  or: q(
    "ଆଜି ମୁଁ କେତେ ଖର୍ଚ୍ଚ କଲି?",
    "ଏହି ମାସରେ କେତେ ସଞ୍ଚୟ କଲି?",
    "ମୋ ଟଙ୍କା ସବୁଠାରୁ ଅଧିକ କେଉଁଠି ଯାଏ?",
  ),
};

export function exampleQuestions(language: string): ExampleQuestion[] {
  return QUESTIONS[language] ?? QUESTIONS["en"] ?? [];
}

const INTENT_WORDS: [Intent, string[]][] = [
  [
    "pending",
    ["owe", "pending", "unpaid", "collect", "due", "credit", "उधार", "बाकी", "கடன்", "అప్పు"],
  ],
  [
    "top_category",
    [
      "most",
      "biggest",
      "where",
      "category",
      "सबसे",
      "कहाँ",
      "எங்கே",
      "ఎక్కడ",
      "ಎಲ್ಲಿ",
      "എവിടെ",
      "কোথায়",
      "ક્યાં",
      "ਕਿੱਥੇ",
      "कुठे",
      "କେଉଁଠି",
    ],
  ],
  [
    "month_saved",
    [
      "save",
      "saving",
      "month",
      "बचा",
      "महीने",
      "மாதம்",
      "నెల",
      "ತಿಂಗಳು",
      "മാസം",
      "মাসে",
      "મહિને",
      "ਮਹੀਨੇ",
      "महिन्यात",
      "ମାସରେ",
    ],
  ],
  [
    "today_spent",
    [
      "today",
      "spend",
      "spent",
      "आज",
      "இன்று",
      "ఈ రోజు",
      "ಇಂದು",
      "ഇന്ന്",
      "আজ",
      "આજે",
      "ਅੱਜ",
      "ଆଜି",
    ],
  ],
];

export function detectIntent(question: string): Intent {
  const lower = question.toLowerCase();
  return INTENT_WORDS.find(([, words]) => words.some((w) => lower.includes(w)))?.[0] ?? "summary";
}

/** A spoken-style answer worked out from the entries on this device. */
export function answer(intent: Intent, txns: Transaction[], now = new Date(), tracks: TrackItem[] = []): string {
  if (txns.length === 0 && tracks.length === 0)
    return "You haven't recorded anything yet. Tap record and say what you spent or earned, then ask me again.";
  const today = totals(todayTransactions(txns, now));
  const month = monthReport(txns, now);
  switch (intent) {
    case "today_spent":
      return today.paid === 0 && today.received === 0
        ? "Nothing is recorded for today yet."
        : `Today you spent ${inr(today.paid)} and ${inr(today.received)} came in.`;
    case "month_saved":
      if (!month) return "Nothing is recorded for this month yet.";
      return month.profit >= 0
        ? `This month ${inr(month.sales)} came in and you spent ${inr(month.expenses)}, so you have kept ${inr(month.profit)}.`
        : `This month you spent ${inr(month.expenses)} against ${inr(month.sales)} coming in. You are ${inr(month.profit)} over.`;
    case "top_category": {
      const top = month?.categoryBreakdown[0];
      if (!month || !top) return "There is no spending recorded this month yet.";
      return `Most of your money this month went to ${top.category}: ${inr(top.amount)}, which is ${Math.round((top.amount / month.expenses) * 100)}% of what you spent.`;
    }
    case "pending": {
      const pending = tracks.filter((t) => !t.done);
      const dues = pending.filter((t) => t.kind === "due");
      const emis = pending.filter((t) => t.kind === "emi");
      const goals = pending.filter((t) => t.kind === "goal");
      const txnToPay = month?.toPay ?? 0;
      const txnToCollect = month?.toCollect ?? 0;

      if (pending.length === 0 && txnToPay === 0 && txnToCollect === 0)
        return "Nothing is pending. All dues and EMIs are settled.";

      const parts: string[] = [];
      if (emis.length > 0) {
        const total = emis.reduce((s, t) => s + t.amount, 0);
        parts.push(`${emis.length} EMI${emis.length > 1 ? "s" : ""} totalling ${inr(total)}/month`);
      }
      if (dues.length > 0) {
        const toPay = dues.filter((t) => t.direction !== "receive").reduce((s, t) => s + t.amount, 0);
        const toCollect = dues.filter((t) => t.direction === "receive").reduce((s, t) => s + t.amount, 0);
        if (toPay > 0) parts.push(`${inr(toPay)} you still need to pay`);
        if (toCollect > 0) parts.push(`${inr(toCollect)} others owe you`);
      }
      if (goals.length > 0) {
        const remaining = goals.reduce((s, t) => s + (t.amount - t.paid), 0);
        parts.push(`${inr(remaining)} left to save across ${goals.length} goal${goals.length > 1 ? "s" : ""}`);
      }
      if (txnToPay > 0) parts.push(`${inr(txnToPay)} in unpaid transaction dues`);
      if (txnToCollect > 0) parts.push(`${inr(txnToCollect)} in uncollected amounts`);
      return "Here is what is pending: " + parts.join(", ") + ".";
    }
    default:
      return month
        ? `So far this month ${inr(month.sales)} came in and ${inr(month.expenses)} went out across ${month.count} entries.`
        : "Nothing is recorded for this month yet.";
  }
}
