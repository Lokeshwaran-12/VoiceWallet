import { Link } from "@tanstack/react-router";
import { BarChart3, Check, ChevronDown, History, Home, Mic, Users } from "lucide-react";
import type { ReactNode } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Logo } from "@/components/site/Logo";
import { getLanguage, LANGUAGES } from "@/lib/languages";
import { setLanguage, useLedger } from "@/lib/store";
import { btnPrimary } from "@/lib/ui";
import { useRecorder } from "./recorder";

const NAV = [
  { to: "/dashboard", label: "Today", icon: Home },
  { to: "/history", label: "History", icon: History },
  { to: "/parties", label: "Parties", icon: Users },
  { to: "/reports", label: "Reports", icon: BarChart3 },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { open } = useRecorder();
  const { language } = useLedger();
  const lang = getLanguage(language);

  return (
    <div className="min-h-dvh pb-28 md:pb-16">
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-[4.5rem] max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link to="/" aria-label="VoiceWallet home">
            <Logo />
          </Link>
          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            {NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="rounded-full px-4 py-2 text-[0.95rem] font-medium text-muted-foreground transition-colors hover:text-foreground"
                activeProps={{ className: "bg-accent text-foreground!" }}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label={`Voice language: ${lang.label}`}
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-input bg-card px-3 text-sm font-medium transition-colors hover:border-foreground"
              >
                <span className="text-base leading-none">{lang.script}</span>
                <span className="hidden sm:inline">{lang.label}</span>
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 rounded-xl">
                <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
                  I will speak in
                </DropdownMenuLabel>
                {LANGUAGES.map((l) => (
                  <DropdownMenuItem key={l.code} onSelect={() => setLanguage(l.code)} className="gap-3 py-2">
                    <span className="w-5 text-center text-base">{l.script}</span>
                    <span className="flex-1">
                      {l.label}
                      {l.native !== l.label && <span className="ml-2 text-muted-foreground">{l.native}</span>}
                    </span>
                    {l.code === lang.code && <Check className="h-4 w-4" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <div className="hidden md:block">
              <button type="button" onClick={() => open()} className={btnPrimary}>
                <Mic className="h-4 w-4" /> Record
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 pt-8 sm:px-8 sm:pt-12">{children}</main>

      <nav
        aria-label="Main"
        className="fixed inset-x-3 bottom-3 z-40 grid grid-cols-5 items-center rounded-2xl border border-border bg-card/95 px-2 py-1.5 shadow-lift backdrop-blur-md md:hidden"
      >
        {NAV.slice(0, 2).map((item) => (
          <TabLink key={item.to} {...item} />
        ))}
        <button
          type="button"
          onClick={() => open()}
          aria-label="Record an entry"
          className="mx-auto -mt-7 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lift transition-transform active:scale-95"
        >
          <Mic className="h-6 w-6" />
        </button>
        {NAV.slice(2).map((item) => (
          <TabLink key={item.to} {...item} />
        ))}
      </nav>
    </div>
  );
}

function TabLink({ to, label, icon: Icon }: (typeof NAV)[number]) {
  return (
    <Link
      to={to}
      className="flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[0.7rem] font-medium text-muted-foreground"
      activeProps={{ className: "text-foreground!" }}
    >
      <Icon className="h-5 w-5" />
      {label}
    </Link>
  );
}

export function PageHeading({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="display mt-2 text-5xl sm:text-6xl">{title}</h1>
      </div>
      {children}
    </div>
  );
}
