import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  BookCheck,
  BrainCircuit,
  Mic,
  Pause,
  Play,
  X,
  type LucideIcon,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import homeArt from "@/assets/voicewallet-home.webp.asset.json";
import shopArt from "@/assets/voicewallet-shop.webp.asset.json";
import studentArt from "@/assets/voicewallet-student.webp.asset.json";
import { Onboarding, needsOnboarding } from "@/components/app/Onboarding";
import { FeatureCards } from "@/components/site/FeatureCards";
import { Kolam } from "@/components/site/Kolam";
import { LetterRain } from "@/components/site/LetterRain";
import { Logo } from "@/components/site/Logo";
import { PhoneDemo } from "@/components/site/PhoneDemo";
import { Reveal, RisingWords } from "@/components/site/Reveal";
import { VoiceStage } from "@/components/site/VoiceStage";
import { INDIAN_LANGUAGES } from "@/lib/languages";
import { btnPrimary } from "@/lib/ui";
import { cn } from "@/lib/utils";

const TITLE = "VoiceWallet — save more in 2027, just speak";
const ABOUT =
  "Speak your expenses or sales in any of 10 Indian languages. VoiceWallet writes down every rupee, tracks your EMIs and answers back.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: ABOUT },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: ABOUT },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const STEPS: { title: string; body: string; icon: LucideIcon; tone: string; motion: string }[] = [
  {
    title: "Speak",
    body: "Tap the mic and say what you spent or earned, in the language you think in.",
    icon: Mic,
    tone: "bg-peach",
    motion: "animate-pulse",
  },
  {
    title: "AI understands",
    body: "Each amount, person, date and category is picked out of your sentence.",
    icon: BrainCircuit,
    tone: "bg-lavender",
    motion: "animate-pulse",
  },
  {
    title: "Saved",
    body: "Check it, tap once, and your day, month and health score are up to date.",
    icon: BookCheck,
    tone: "bg-income-soft",
    motion: "",
  },
];

const SARVAM: { stage: string; products: [name: string, job: string][] }[] = [
  {
    stage: "Listens",
    products: [
      ["Saaras", "Turns your speech into text"],
      ["Dictate", "Takes spoken questions to wallet.ai"],
    ],
  },
  {
    stage: "Reads",
    products: [
      ["Document AI", "Reads receipts and bills"],
      ["Content Studio", "Sorts invoice photos into fields"],
    ],
  },
  {
    stage: "Thinks",
    products: [
      ["Sarvam 105B", "Answers questions, writes insights"],
      ["Prism", "Scores your money health"],
    ],
  },
  {
    stage: "Speaks",
    products: [
      ["Mayura", "Translates answers to your language"],
      ["Bulbul", "Says them out loud"],
    ],
  },
  {
    stage: "Follows up",
    products: [
      ["Samvaad", "Calls people who owe you"],
      ["Voice cloning", "Makes the call sound like you"],
      ["Cowork", "Schedules the next call"],
    ],
  },
];

const PEOPLE = [
  {
    who: "At the shop counter",
    said: "Sold 12 saris to Meena for 8,400 on credit.",
    then: "Meena's balance goes up by ₹8,400. If she forgets, the voice agent calls to remind her.",
    art: shopArt.url,
    alt: "Painting of a sari shop owner speaking into her phone among shelves of folded saris",
  },
  {
    who: "In the kitchen",
    said: "सब्ज़ी 240, दूध 60, गैस 1,100.",
    then: "Three expenses, sorted into Food and Utilities before the onions are chopped.",
    art: homeArt.url,
    alt: "Painting of a man chopping vegetables while talking to a phone propped on the counter",
  },
  {
    who: "In the back of an auto",
    said: "I want to save 20,000 for a laptop by June.",
    then: "A savings pot opens with the target and how much to put aside each month.",
    art: studentArt.url,
    alt: "Painting of a student in an auto-rickshaw speaking into her phone",
  },
];

function Landing() {
  const [banner, setBanner] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const navigate = useNavigate();

  const goToApp = () => {
    if (needsOnboarding()) {
      setShowOnboarding(true);
    } else {
      void navigate({ to: "/dashboard" });
    }
  };

  return (
    <div className="overflow-x-clip">
      {showOnboarding && (
        <Onboarding
          onDone={() => { setShowOnboarding(false); void navigate({ to: "/dashboard" }); }}
          onClose={() => setShowOnboarding(false)}
        />
      )}
      <AnimatePresence initial={false}>
        {banner && (
          <motion.div exit={{ height: 0 }} className="overflow-hidden bg-navy text-navy-foreground">
            <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-1 text-sm sm:px-8">
              <p className="truncate text-center">
                New Year goal: save more in 2027.{" "}
                <button type="button" onClick={goToApp} className="underline underline-offset-4">
                  Try it now
                </button>
              </p>
              <button
                type="button"
                aria-label="Dismiss announcement"
                onClick={() => setBanner(false)}
                className="flex h-9 w-9 items-center justify-center"
              >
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
          <nav
            aria-label="Sections"
            className="hidden items-center gap-8 text-[0.95rem] font-medium md:flex"
          >
            {[
              ["#features", "Features"],
              ["#how", "How it works"],
              ["#sarvam", "Built on Sarvam"],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="text-muted-foreground transition-colors hover:text-foreground"
              >
                {label}
              </a>
            ))}
          </nav>
          <button type="button" onClick={goToApp} className={btnPrimary}>
            Open app <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </header>

      <main>
        <section className="relative flex min-h-[calc(100dvh-7rem)] flex-col items-center justify-center overflow-hidden px-5 py-10 sm:px-8">
          <LetterRain className="rain-mask absolute inset-0 opacity-70" />
          <div className="relative w-full max-w-5xl text-center">
            <h1 className="display text-[clamp(3.1rem,8.4vw,6.75rem)]">
              <RisingWords text="Save more in 2027. Just speak." />
            </h1>
            <Reveal delay={0.35} y={16}>
              <p className="mx-auto mt-5 max-w-xl text-lg text-foreground/85">
                Say what you spent or earned in any Indian language. VoiceWallet writes down every
                rupee.
              </p>
            </Reveal>
            <Reveal delay={0.45} y={16}>
              <SpeakLink className="mt-7" onClick={goToApp}>Start speaking</SpeakLink>
            </Reveal>
            <Reveal delay={0.6} y={40} className="mt-9">
              <VoiceStage />
            </Reveal>
          </div>
        </section>

        <LanguageStrip />

        <section className="bg-secondary py-20 sm:py-28">
          <PhoneDemo />
        </section>

        <section
          id="features"
          className="mx-auto max-w-7xl scroll-mt-20 px-5 py-20 sm:px-8 sm:py-28"
        >
          <Reveal>
            <h2 className="display max-w-3xl text-5xl sm:text-7xl">
              Everything your money needs, by voice
            </h2>
            <p className="mt-5 max-w-lg text-lg text-muted-foreground">
              Turn a card over to see what it changes for you.
            </p>
          </Reveal>
          <div className="mt-12">
            <FeatureCards />
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
          <Reveal>
            <h2 className="display text-5xl sm:text-7xl">Wherever you handle money</h2>
          </Reveal>
          <div className="mt-12 grid gap-10 md:grid-cols-3 md:gap-6">
            {PEOPLE.map((p, i) => (
              <Reveal
                key={p.who}
                delay={i * 0.12}
                className={cn(i === 1 && "md:mt-16", i === 2 && "md:mt-32")}
              >
                <figure>
                  <div className="overflow-hidden rounded-3xl">
                    <motion.img
                      src={p.art}
                      alt={p.alt}
                      width={880}
                      height={1100}
                      loading="lazy"
                      whileHover={{ scale: 1.05 }}
                      transition={{ duration: 0.7, ease: [0.2, 0.7, 0.2, 1] }}
                      className="aspect-4/5 w-full object-cover"
                    />
                  </div>
                  <figcaption className="mt-5">
                    <p className="text-muted-foreground">{p.who}</p>
                    <p className="display mt-2 text-3xl leading-[1.12]">“{p.said}”</p>
                    <p className="mt-3 text-foreground/80">{p.then}</p>
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </section>

        <BuiltOnSarvam />
        <HowItWorks />

        <section className="relative overflow-hidden bg-peach text-navy">
          <Kolam
            size={11}
            className="absolute top-1/2 -left-64 w-[34rem] -translate-y-1/2 text-navy/25"
          />
          <Kolam
            size={11}
            className="absolute top-1/2 -right-64 w-[34rem] -translate-y-1/2 text-navy/25"
          />
          <div className="relative mx-auto max-w-3xl px-5 py-24 text-center sm:py-32">
            <Reveal>
              <h2 className="display text-6xl sm:text-8xl">Your money, in your voice.</h2>
              <p className="mx-auto mt-6 max-w-md text-lg">
                Tap the mic and say the first thing you spent or earned today.
              </p>
              <SpeakLink className="mt-9" onClick={goToApp}>Start speaking your expenses</SpeakLink>
            </Reveal>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-10 sm:px-8">
        <Logo />
        <nav
          aria-label="App pages"
          className="flex flex-wrap gap-x-6 text-sm text-muted-foreground"
        >
          {(
            [
              ["/dashboard", "Today"],
              ["/history", "History"],
              ["/track", "Track"],
              ["/parties", "Parties"],
              ["/reports", "Reports"],
            ] as const
          ).map(([to, label]) => (
            <Link key={to} to={to} className="py-2 hover:text-foreground">
              {label}
            </Link>
          ))}
        </nav>
        <p className="text-sm text-muted-foreground">Built for the Sarvam AI Hackathon</p>
      </footer>
    </div>
  );
}

function SpeakLink({ children, className, onClick }: { children: string; className?: string; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group inline-flex h-16 items-center gap-3.5 rounded-full bg-navy pr-7 pl-2 text-lg font-medium text-navy-foreground transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lift focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
        className,
      )}
    >
      <span className="relative flex h-12 w-12 items-center justify-center rounded-full bg-peach text-navy">
        <Mic className="h-5 w-5 transition-transform duration-300 group-hover:scale-125" />
      </span>
      {children}
    </button>
  );
}

function LanguageStrip() {
  const [playing, setPlaying] = useState(true);
  return (
    <section aria-label="Languages" className="relative border-y border-border py-8">
      <div className="marquee-mask overflow-hidden">
        <div
          className="flex w-max animate-marquee items-center"
          style={{ animationPlayState: playing ? "running" : "paused" }}
        >
          {[...INDIAN_LANGUAGES, ...INDIAN_LANGUAGES].map((l, i) => (
            <span
              key={i}
              aria-hidden={i >= INDIAN_LANGUAGES.length}
              className="flex items-center gap-4 pr-14 whitespace-nowrap"
            >
              <span lang={l.code} className="text-6xl leading-none text-navy sm:text-7xl">
                {l.script}
              </span>
              <span>
                <span lang={l.code} className="block text-xl font-medium">
                  {l.native}
                </span>
                <span className="block text-sm text-muted-foreground">{l.label}</span>
              </span>
            </span>
          ))}
        </div>
      </div>
      <button
        type="button"
        onClick={() => setPlaying((p) => !p)}
        aria-label={playing ? "Pause the languages" : "Play the languages"}
        className="absolute right-3 bottom-2 flex h-9 w-9 items-center justify-center rounded-full bg-background text-muted-foreground hover:text-foreground"
      >
        {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
      </button>
    </section>
  );
}

function HowItWorks() {
  return (
    <section id="how" className="scroll-mt-20 bg-secondary py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <Reveal>
          <h2 className="display text-5xl sm:text-7xl">From your mouth to your books</h2>
        </Reveal>
        <ol className="relative mt-14 grid gap-12 md:grid-cols-3 md:gap-8">
          <motion.span
            aria-hidden
            initial={{ scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            viewport={{ once: true, amount: 1 }}
            transition={{ duration: 1.4, delay: 0.3, ease: "easeInOut" }}
            className="absolute top-14 right-[calc(33%-3.5rem)] left-14 h-1 origin-left rounded-full bg-peach max-md:hidden"
          />
          {STEPS.map((s, i) => (
            <motion.li
              key={s.title}
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ type: "spring", stiffness: 110, damping: 16, delay: 0.2 + i * 0.35 }}
              className="relative"
            >
              <span
                className={cn(
                  "flex h-28 w-28 items-center justify-center rounded-full text-navy ring-8 ring-secondary",
                  s.tone,
                )}
              >
                <s.icon className={cn("h-11 w-11", s.motion)} strokeWidth={1.5} />
              </span>
              <h3 className="display mt-6 text-4xl">{s.title}</h3>
              <p className="mt-3 max-w-xs text-lg text-muted-foreground">{s.body}</p>
            </motion.li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function BuiltOnSarvam() {
  return (
    <section
      id="sarvam"
      className="scroll-mt-20 overflow-hidden bg-navy py-20 text-navy-foreground sm:py-28"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <Reveal>
          <h2 className="display max-w-4xl text-5xl sm:text-7xl">
            <span className="text-peach">11 Sarvam AI products</span> behind one mic button
          </h2>
        </Reveal>
        <ol className="mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-5 lg:gap-0">
          {SARVAM.map((s, i) => (
            <motion.li
              key={s.stage}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.5, delay: i * 0.18 }}
              className="lg:pr-6"
            >
              <div aria-hidden className="mb-6 flex items-center max-lg:hidden">
                <Kolam size={1} className="h-9 w-9 shrink-0 text-peach" />
                <motion.span
                  className="h-px flex-1 origin-left bg-peach/50 lg:-mr-6"
                  initial={{ scaleX: 0 }}
                  whileInView={{ scaleX: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: 0.3 + i * 0.18 }}
                />
              </div>
              <h3 className="display text-4xl">{s.stage}</h3>
              <ul className="mt-5 space-y-5">
                {s.products.map(([name, job]) => (
                  <li key={name}>
                    <p className="text-lg font-medium text-peach">{name}</p>
                    <p className="text-navy-foreground/80">{job}</p>
                  </li>
                ))}
              </ul>
            </motion.li>
          ))}
        </ol>
      </div>
    </section>
  );
}
