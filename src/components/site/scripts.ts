export interface SpokenRow {
  type: "income" | "expense";
  item: string;
  amount: number;
  category: string;
  meta: string;
}
export interface SpokenScript {
  code: string;
  english: string;
  native: string;
  said: string;
  rows: SpokenRow[];
}

/** Example sentences for the landing page, each with the entries they turn into. */
export const SCRIPTS: SpokenScript[] = [
  {
    code: "ta",
    english: "Tamil",
    native: "தமிழ்",
    said: "குமாருக்கு 1,500 ரூபாய் கொடுத்தேன், பால் 90 ரூபாய், ஆட்டோ 120.",
    rows: [
      {
        type: "expense",
        item: "Paid to Kumar",
        amount: 1500,
        category: "Other",
        meta: "Kumar · Cash",
      },
      { type: "expense", item: "Milk", amount: 90, category: "Food", meta: "Food · Cash" },
      {
        type: "expense",
        item: "Auto",
        amount: 120,
        category: "Transport",
        meta: "Transport · Cash",
      },
    ],
  },
  {
    code: "hi",
    english: "Hindi",
    native: "हिन्दी",
    said: "रमेश से 2,000 रुपये मिले, चाय पर 120 खर्च हुए, बिजली का बिल 850.",
    rows: [
      {
        type: "income",
        item: "Received from Ramesh",
        amount: 2000,
        category: "Income",
        meta: "Ramesh · Cash",
      },
      { type: "expense", item: "Chai", amount: 120, category: "Food", meta: "Food · Cash" },
      {
        type: "expense",
        item: "Electricity bill",
        amount: 850,
        category: "Utilities",
        meta: "Utilities · Cash",
      },
    ],
  },
  {
    code: "te",
    english: "Telugu",
    native: "తెలుగు",
    said: "ఈ రోజు అమ్మకాలు 5,200 వచ్చాయి, కరెంట్ బిల్లు 850, భోజనం 140.",
    rows: [
      {
        type: "income",
        item: "Today's sales",
        amount: 5200,
        category: "Sales",
        meta: "Sales · Cash",
      },
      {
        type: "expense",
        item: "Electricity bill",
        amount: 850,
        category: "Utilities",
        meta: "Utilities · Cash",
      },
      { type: "expense", item: "Lunch", amount: 140, category: "Food", meta: "Food · Cash" },
    ],
  },
  {
    code: "en",
    english: "English",
    native: "English",
    said: "Received salary 45,000, paid 600 for auto and had chai for 30.",
    rows: [
      { type: "income", item: "Salary", amount: 45000, category: "Salary", meta: "Salary · Bank" },
      {
        type: "expense",
        item: "Auto",
        amount: 600,
        category: "Transport",
        meta: "Transport · Cash",
      },
      { type: "expense", item: "Chai", amount: 30, category: "Food", meta: "Food · Cash" },
    ],
  },
];
