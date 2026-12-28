import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDownLeft, ArrowRight, ArrowUpRight, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef, useState } from "react";
import { CountUp } from "@/components/site/CountUp";
import { LetterRain } from "@/components/site/LetterRain";
import { Logo } from "@/components/site/Logo";
import { Reveal, RisingWords } from "@/components/site/Reveal";
import { Waveform } from "@/components/site/Waveform";
import { LANGUAGES } from "@/lib/languages";
import { btnOutline, btnPrimary } from "@/lib/ui";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "VoiceWallet — save more in 2027, just speak" },
      {
        name: "description",
        content:
          "Speak your expenses or sales in any Indian language and VoiceWallet tracks every rupee, so you save more in 2027.",
      },
      { property: "og:title", content: "VoiceWallet — save more in 2027, just speak" },
      {
        property: "og:description",
        content: "Speak what you spent or earned in any Indian language. VoiceWallet tracks every rupee.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const PILLARS = [
  {
    title: "Voice-first entry",
    body: "Say it the way you would tell a friend. One sentence can hold your chai, your rent and your salary, or a whole day of sales — in Tamil, Hindi, Telugu or any Indian language.",
    so: "So tracking takes seconds, not a spreadsheet.",
  },
  {
    title: "EMI & loan tracker",
    body: "Say \"bike loan 4200 every month on 10th\" and VoiceWallet creates a countdown. Each month, one tap marks it paid and moves to the next due date automatically.",
    so: "So your loans never sneak up on you.",
  },
  {
    title: "Payment reminders",
    body: "Mark a customer as unpaid and the AI calls them automatically — in your own cloned voice — asking when they will settle. It logs the answer and schedules a follow-up.",
    so: "So you collect what you are owed without the awkward call.",
  },
  {
    title: "wallet.ai answers",
    body: "Ask anything: \"இந்த மாதம் food எவ்வளவு?\" or \"Who owes me money?\" The AI reads your data and speaks the answer back in your language.",
    so: "So your money speaks your language.",
  },
  {
    title: "Receipt scanner",
    body: "Click a photo of any bill, invoice or receipt. Sarvam Document AI reads every item and amount. You confirm, it saves.",
    so: "So no bill goes untracked.",
  },
  {
    title: "A month you can read",
    body: "What came in, what went out, your health score out of 10, and your biggest spend called out — in plain words, every month.",
    so: "So you can see where to save, without the maths.",
  },
  {
    title: "Savings goals",
    body: "Say \"saving 50,000 for a bike by June\" and Track shows your progress. Add to it whenever you can — the bar fills up as you go.",
    so: "So your goals stay visible, not forgotten.",
  },
  {
    title: "You confirm every entry",
    body: "Nothing is saved until you have seen it. Fix an amount, a date or a name before it lands — including entries from yesterday or last week.",
    so: "So the record is yours, not a guess.",
  },
];

interface DemoRow {
  type: "income" | "expense";
  item: string;
  amount: string;
  meta: string;
}
const DEMOS: { code: string; label: string; said: string; rows: DemoRow[] }[] = [
  {
    code: "en",
    label: "English",
    said: "Received salary 45,000. Paid 600 for auto and had chai for 30.",
    rows: [
      { type: "income", item: "Salary", amount: "+₹45,000", meta: "Salary · Bank" },
      { type: "expense", item: "Auto", amount: "−₹600", meta: "Transport · Cash" },
      { type: "expense", item: "Chai", amount: "−₹30", meta: "Food · Cash" },
    ],
  },
  {
    code: "hi",
    label: "हिन्दी",
    said: "रमेश से 2,000 रुपये मिले, और चाय पर 120 खर्च हुए।",
    rows: [
      { type: "income", item: "Received from Ramesh", amount: "+₹2,000", meta: "Income · Cash · Ramesh" },
      { type: "expense", item: "Tea", amount: "−₹120", meta: "Food · Cash" },
    ],
  },
  {
    code: "ta",
    label: "தமிழ்",
    said: "குமாருக்கு 1,500 ரூபாய் கொடுத்தேன், பால் 90 ரூபாய்.",
    rows: [
      { type: "expense", item: "Paid to Kumar", amount: "−₹1,500", meta: "Other · Cash · Kumar" },
      { type: "expense", item: "Milk", amount: "−₹90", meta: "Food · Cash" },
    ],
  },
  {
    code: "te",
    label: "తెలుగు",
    said: "ఈ రోజు అమ్మకాలు 5,200 రూపాయలు వచ్చాయి, కరెంట్ బిల్లు 850.",
    rows: [
      { type: "income", item: "Today's sales", amount: "+₹5,200", meta: "Sales · Cash" },
      { type: "expense", item: "Electricity bill", amount: "−₹850", meta: "Utilities · Cash" },
    ],
  },
];

const STEPS = [
  { title: "Speak", body: "Tap the mic and say what you spent or earned, in the language you think in." },
  { title: "Check", body: "See each entry with its amount, category, date and person. Change anything that is off." },
  { title: "Know", body: "Today's net, this month's total and your money health score update the moment you save." },
];

const STATS = [
  { value: LANGUAGES.length, suffix: "", label: "Languages you can speak in" },
  { value: 1, suffix: " tap", label: "To start recording" },
  { value: 0, suffix: "", label: "Forms to fill in" },
  { value: 4, suffix: "", label: "Views: today, history, parties, reports" },
];

function Landing() {
  const [banner, setBanner] = useState(true);
  const [demo, setDemo] = useState(0);
  const reduce = useReducedMotion();
  const heroRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ["start start", "end start"] });
  const heroY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 120]);
  const heroFade = useTransform(scrollYProgress, [0, 0.8], [1, 0]);
  const active = DEMOS[demo] ?? DEMOS[0];

  return (
    <div className="overflow-x-clip">
      <AnimatePresence initial={false}>
        {banner && (
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: "auto" }}
            exit={{ height: 0 }}
            className="overflow-hidden bg-navy text-navy-foreground"
          >
            <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-2.5 text-sm sm:px-8">
              <p className="truncate text-center">
                New Year goal: save more in 2027. Record in {LANGUAGES.length} Indian languages.{" "}
                <Link to="/dashboard" className="underline underline-offset-4">
                  Try it now →
                </Link>
              </p>
              <button type="button" aria-label="Dismiss announcement" onClick={() => setBanner(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-[4.5rem] max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link to="/" aria-label="VoiceWallet home">
            <Logo />
          </Link>
          <nav aria-label="Sections" className="hidden items-center gap-8 text-[0.95rem] font-medium md:flex">
            {[
              ["#product", "Product"],
              ["#languages", "Languages"],
              ["#how", "How it works"],
            ].map(([href, label]) => (
              <a key={href} href={href} className="text-muted-foreground transition-colors hover:text-foreground">
                {label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <div className="hidden sm:block">
              <Link to="/reports" className={btnOutline}>
                See reports
              </Link>
            </div>
            <Link to="/dashboard" className={btnPrimary}>
              Open app <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section ref={heroRef} className="relative flex min-h-[calc(100dvh-4.5rem)] items-center justify-center overflow-hidden">
          <LetterRain className="rain-mask absolute inset-0" />
          <motion.div style={{ y: heroY, opacity: heroFade }} className="relative px-5 py-24 text-center">
            <h1 className="display mx-auto max-w-5xl text-[clamp(3.2rem,10.5vw,8.5rem)]">
              <RisingWords text="Save more in 2027. Just speak." />
            </h1>
            <Reveal delay={0.5} y={16}>
              <p className="mx-auto mt-7 max-w-xl text-lg text-foreground/80 sm:text-xl">
                Speak your expenses in Tamil, Hindi, Telugu or any Indian language. VoiceWallet tracks every rupee, so you save more in 2027.
              </p>
            </Reveal>
            <Reveal delay={0.65} y={16}>
              <Link
                to="/dashboard"
                className="group mt-10 inline-flex h-14 items-center gap-3 rounded-lg bg-primary pl-1.5 pr-6 text-lg font-medium text-primary-foreground transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lift"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-md bg-peach px-2 text-foreground">
                  <Waveform bars={7} className="h-6" />
                </span>
                Start recording
              </Link>
            </Reveal>
          </motion.div>
        </section>

        <section id="languages" className="border-y border-border py-10">
          <p className="eyebrow text-center">For the commuter, the homemaker, the shop owner, the freelancer</p>
          <div className="marquee-mask group mt-7 overflow-hidden">
            <div className="flex w-max animate-marquee items-center gap-14 pr-14 group-hover:[animation-play-state:paused]">
              {[...LANGUAGES, ...LANGUAGES].map((l, i) => (
                <span
                  key={i}
                  aria-hidden={i >= LANGUAGES.length}
                  className="display text-4xl whitespace-nowrap text-foreground/75 sm:text-5xl"
                >
                  {l.native}
                </span>
              ))}
            </div>
          </div>
        </section>

        <section id="product" className="mx-auto max-w-6xl px-5 py-24 sm:px-8 sm:py-32">
          <Reveal>
            <h2 className="display max-w-3xl text-5xl sm:text-7xl">Everything your money needs, in your language</h2>
          </Reveal>
          <div className="mt-14 grid gap-px overflow-hidden rounded-3xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
            {PILLARS.map((p, i) => (
              <Reveal key={p.title} delay={0.08 * i} className="h-full">
                <article className="group flex h-full flex-col bg-card p-7 transition-colors duration-300 hover:bg-navy hover:text-navy-foreground">
                  <span className="text-sm text-muted-foreground group-hover:text-navy-foreground/60">
                    0{i + 1}
                  </span>
                  <h3 className="display mt-10 text-3xl">{p.title}</h3>
                  <p className="mt-4 text-muted-foreground group-hover:text-navy-foreground/75">{p.body}</p>
                  <p className="mt-auto pt-8 font-medium">{p.so}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        <section className="bg-secondary py-24 sm:py-32">
          <div className="mx-auto grid max-w-6xl gap-12 px-5 sm:px-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:items-center">
            <Reveal>
              <h2 className="display text-5xl sm:text-6xl">One sentence in. Clean entries out.</h2>
              <p className="mt-6 max-w-md text-lg text-muted-foreground">
                Pick a language to see how a spoken line becomes entries you can check and save.
              </p>
              <div className="mt-8 flex flex-wrap gap-2" role="tablist" aria-label="Example language">
                {DEMOS.map((d, i) => (
                  <button
                    key={d.code}
                    type="button"
                    role="tab"
                    aria-selected={demo === i}
                    onClick={() => setDemo(i)}
                    className={cn(
                      "h-11 rounded-lg border px-5 text-[0.95rem] font-medium transition-colors",
                      demo === i
                        ? "border-foreground bg-foreground text-background"
                        : "border-input bg-card hover:border-foreground",
                    )}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </Reveal>

            <Reveal delay={0.1}>
              <div className="rounded-3xl border border-border bg-card p-6 shadow-lift sm:p-8">
                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <span>Example · {active?.label}</span>
                  <span className="inline-flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-income" /> Heard
                  </span>
                </div>
                <AnimatePresence mode="wait">
                  <motion.div
                    key={active?.code}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.25 }}
                  >
                    <div className="mt-5 grid grid-cols-[auto_minmax(0,1fr)] items-start gap-4 rounded-2xl bg-secondary p-5">
                      <Waveform bars={6} className="mt-1 h-7 text-foreground/60" />
                      <p className="text-lg leading-relaxed sm:text-xl">“{active?.said}”</p>
                    </div>
                    <ul className="mt-4 space-y-2">
                      {active?.rows.map((row, i) => (
                        <motion.li
                          key={row.item}
                          initial={{ opacity: 0, x: 16 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.15 + i * 0.12 }}
                          className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-2xl border border-border px-4 py-3.5"
                        >
                          <span
                            className={cn(
                              "flex h-10 w-10 items-center justify-center rounded-full",
                              row.type === "income" ? "bg-income-soft text-income" : "bg-expense-soft text-expense",
                            )}
                          >
                            {row.type === "income" ? (
                              <ArrowDownLeft className="h-[18px] w-[18px]" />
                            ) : (
                              <ArrowUpRight className="h-[18px] w-[18px]" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-medium">{row.item}</p>
                            <p className="truncate text-sm text-muted-foreground">{row.meta}</p>
                          </div>
                          <p className={cn("font-semibold", row.type === "income" ? "text-income" : "text-expense")}>
                            {row.amount}
                          </p>
                        </motion.li>
                      ))}
                    </ul>
                  </motion.div>
                </AnimatePresence>
              </div>
            </Reveal>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-24 sm:px-8 sm:py-32">
          <Reveal>
            <h2 className="display text-5xl sm:text-7xl">Built to stay out of your way</h2>
          </Reveal>
          <dl className="mt-14 grid gap-px overflow-hidden rounded-3xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
            {STATS.map((s, i) => (
              <Reveal key={s.label} delay={0.08 * i} className="h-full">
                <div className="flex h-full flex-col-reverse justify-end bg-card p-7">
                  <dt className="mt-3 text-muted-foreground">{s.label}</dt>
                  <dd className="display text-7xl">
                    <CountUp value={s.value} />
                    {s.suffix}
                  </dd>
                </div>
              </Reveal>
            ))}
          </dl>
        </section>

        <section id="how" className="border-t border-border bg-secondary py-24 sm:py-32">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <Reveal>
              <h2 className="display text-5xl sm:text-7xl">Speak, check, know</h2>
            </Reveal>
            <ol className="mt-14 grid gap-5 md:grid-cols-3">
              {STEPS.map((s, i) => (
                <Reveal key={s.title} delay={0.1 * i} className="h-full">
                  <li className="h-full rounded-3xl border border-border bg-card p-8 transition-transform duration-300 hover:-translate-y-1.5">
                    <span
                      className={cn(
                        "flex h-12 w-12 items-center justify-center rounded-full text-lg font-medium",
                        i === 0 ? "bg-peach/40" : i === 1 ? "bg-sky/40" : "bg-lavender/40",
                      )}
                    >
                      {i + 1}
                    </span>
                    <h3 className="display mt-8 text-4xl">{s.title}</h3>
                    <p className="mt-3 text-lg text-muted-foreground">{s.body}</p>
                  </li>
                </Reveal>
              ))}
            </ol>
          </div>
        </section>

        <section className="relative overflow-hidden bg-navy text-navy-foreground">
          <LetterRain className="absolute inset-0 opacity-25" />
          <div className="relative mx-auto max-w-4xl px-5 py-28 text-center sm:py-36">
            <Reveal>
              <h2 className="display text-6xl sm:text-8xl">Your money, in your voice.</h2>
              <p className="mx-auto mt-6 max-w-lg text-lg text-navy-foreground/75">
                Open the app, tap the mic, and say the first thing you spent or earned today.
              </p>
              <Link
                to="/dashboard"
                className="mt-10 inline-flex h-14 items-center gap-2 rounded-lg bg-navy-foreground px-7 text-lg font-medium text-navy transition-transform duration-200 hover:-translate-y-0.5"
              >
                Open VoiceWallet <ArrowRight className="h-5 w-5" />
              </Link>
            </Reveal>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-10 sm:px-8">
          <Logo />
          <nav aria-label="App pages" className="flex flex-wrap gap-x-7 gap-y-2 text-sm text-muted-foreground">
            <Link to="/dashboard" className="hover:text-foreground">Today</Link>
            <Link to="/history" className="hover:text-foreground">History</Link>
            <Link to="/parties" className="hover:text-foreground">Parties</Link>
            <Link to="/reports" className="hover:text-foreground">Reports</Link>
          </nav>
          <p className="text-sm text-muted-foreground">Speak your expenses in any Indian language.</p>
        </div>
      </footer>
    </div>
  );
}
