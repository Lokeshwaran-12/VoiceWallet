import { Check, Pencil, Phone, Sparkles } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Matka } from "@/components/app/Matka";
import { Reveal } from "@/components/site/Reveal";
import { Waveform } from "@/components/site/Waveform";
import { cn } from "@/lib/utils";

interface Feature {
  title: string;
  body: string;
  so: string;
  tint: string;
  art: ReactNode;
}

const FEATURES: Feature[] = [
  {
    title: "Speak an entry",
    body: "Chai, rent and salary in one sentence, in your own language.",
    so: "Tracking takes ten seconds, not a spreadsheet.",
    tint: "bg-peach/30",
    art: <Waveform bars={18} slow className="h-20 text-foreground" />,
  },
  {
    title: "Track every EMI",
    body: "“Bike loan 4,200 every month on the 5th” starts a countdown.",
    so: "A loan never sneaks up on you again.",
    tint: "bg-indigo-soft",
    art: (
      <div className="w-4/5">
        <p className="mb-3 text-sm font-medium text-indigo">9 of 12 months paid</p>
        <div className="flex h-4 gap-1">
          {Array.from({ length: 12 }, (_, i) => (
            <span
              key={i}
              className={cn(
                "flex-1 rounded-[3px]",
                i < 9 ? "bg-indigo" : i === 9 ? "animate-pulse bg-peach" : "bg-indigo/20",
              )}
            />
          ))}
        </div>
      </div>
    ),
  },
  {
    title: "Get paid back",
    body: "A voice agent calls people who owe you, in your own cloned voice.",
    so: "You collect what is yours, without the awkward call.",
    tint: "bg-income-soft",
    art: (
      <span className="relative flex h-20 w-20 items-center justify-center">
        <span className="absolute inset-0 animate-ring rounded-full bg-income" />
        <span className="relative flex h-full w-full items-center justify-center rounded-full bg-income text-primary-foreground">
          <Phone className="h-8 w-8 animate-ringing" />
        </span>
      </span>
    ),
  },
  {
    title: "Ask wallet.ai",
    body: "“இந்த மாதம் food எவ்வளவு?” It reads your entries and answers aloud.",
    so: "Your money speaks your language.",
    tint: "bg-lavender/30",
    art: (
      <span className="voice-ring flex h-24 w-24 animate-[spin_9s_linear_infinite] items-center justify-center rounded-full p-1.5">
        <span className="voice-core flex h-full w-full animate-[spin_9s_linear_infinite_reverse] items-center justify-center rounded-full">
          <Sparkles className="h-8 w-8 text-indigo" />
        </span>
      </span>
    ),
  },
  {
    title: "Scan a bill",
    body: "Take a photo of any bill. Every item and amount is read for you.",
    so: "No paper bill ever goes missing.",
    tint: "bg-amber/25",
    art: (
      <span className="relative h-28 w-24 rounded-md bg-card p-3 shadow-soft">
        {[90, 60, 100, 75, 40].map((w, i) => (
          <span
            key={i}
            className="mb-2.5 block h-1.5 rounded-full bg-foreground/20"
            style={{ width: `${w}%` }}
          />
        ))}
        <span className="absolute inset-x-0 h-0.5 animate-scan bg-amber shadow-[0_0_12px_3px_var(--amber)]" />
      </span>
    ),
  },
  {
    title: "Read your month",
    body: "Money in, money out and a health score, in plain words.",
    so: "You see where to save, without doing the maths.",
    tint: "bg-sky/25",
    art: (
      <span className="flex h-24 w-3/5 items-end gap-2">
        {[45, 70, 35, 90, 60, 80].map((h, i) => (
          <span
            key={i}
            className={cn(
              "flex-1 origin-bottom animate-grow rounded-t-md",
              i % 2 ? "bg-income" : "bg-expense",
            )}
            style={{ height: `${h}%`, animationDelay: `${i * 0.1}s` }}
          />
        ))}
      </span>
    ),
  },
  {
    title: "Save for something",
    body: "Name a goal and a date. The pot fills as you put money aside.",
    so: "Your goal stays in sight until you reach it.",
    tint: "bg-peach/20",
    art: <Matka percent={64} className="h-32 w-32" />,
  },
  {
    title: "You always confirm",
    body: "Fix an amount, a date or a name before anything is saved.",
    so: "The record is yours, never a guess.",
    tint: "bg-teal-soft",
    art: (
      <span className="flex items-center gap-3 rounded-2xl bg-card py-3 pr-3 pl-5 text-2xl font-semibold shadow-soft">
        ₹600 <Pencil className="h-4 w-4 text-muted-foreground" />
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-teal text-primary-foreground">
          <Check className="h-5 w-5" />
        </span>
      </span>
    ),
  },
];

/** What the app does on the front, why it matters on the back. */
export function FeatureCards() {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {FEATURES.map((f, i) => (
        <li key={f.title}>
          <Reveal delay={(i % 4) * 0.08}>
            <FlipCard feature={f} />
          </Reveal>
        </li>
      ))}
    </ul>
  );
}

function FlipCard({ feature: f }: { feature: Feature }) {
  const [tapped, setTapped] = useState(false);
  return (
    <button
      type="button"
      aria-label={`${f.title}. ${f.body} ${f.so}`}
      onClick={() => setTapped((t) => !t)}
      onMouseLeave={() => setTapped(false)}
      onBlur={() => setTapped(false)}
      className="flip-scene group block h-[23rem] w-full rounded-3xl text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
    >
      <span
        className={cn(
          "flip-body relative block h-full w-full group-hover:[transform:rotateY(180deg)]",
          tapped && "[transform:rotateY(180deg)]",
        )}
      >
        <span className="flip-face absolute inset-0 flex flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-soft">
          <span
            aria-hidden
            className={cn("flex h-44 shrink-0 items-center justify-center overflow-hidden", f.tint)}
          >
            {f.art}
          </span>
          <span className="flex flex-1 flex-col p-5">
            <span className="display text-3xl">{f.title}</span>
            <span className="mt-2.5 text-[0.95rem] leading-relaxed text-muted-foreground">
              {f.body}
            </span>
          </span>
        </span>
        <span className="flip-face absolute inset-0 flex [transform:rotateY(180deg)] flex-col justify-end rounded-3xl bg-navy p-6 text-navy-foreground">
          <span className="text-peach">{f.title}</span>
          <span className="display mt-3 text-4xl leading-[1.05]">{f.so}</span>
        </span>
      </span>
    </button>
  );
}
