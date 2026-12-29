import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  BarChart3,
  Check,
  ChevronDown,
  History,
  Home,
  LogOut,
  Mic,
  Sparkles,
  Target,
  UserCircle,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Onboarding, needsOnboarding } from "@/components/app/Onboarding";
import { Logo } from "@/components/site/Logo";
import { getLanguage, LANGUAGES } from "@/lib/languages";
import { clearUser, getUser, switchUser, setLanguage, useLedger } from "@/lib/store";
import { btnPrimary } from "@/lib/ui";
import { useRecorder } from "./recorder";
import { ToolsProvider, useTools } from "./tools";

const NAV = [
  { to: "/dashboard", label: "Today", icon: Home },
  { to: "/history", label: "History", icon: History },
  { to: "/track", label: "Track", icon: Target },
  { to: "/parties", label: "Parties", icon: Users },
  { to: "/reports", label: "Reports", icon: BarChart3 },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <ToolsProvider>
      <Shell>{children}</Shell>
    </ToolsProvider>
  );
}

const iconBtn =
  "inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg border border-input bg-card px-3 text-sm font-medium transition-colors hover:border-foreground";

function Shell({ children }: { children: ReactNode }) {
  const { open } = useRecorder();
  const { scan, ask } = useTools();
  const { language } = useLedger();
  const lang = getLanguage(language);
  const page = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const [showOnboarding, setShowOnboarding] = useState(false);
  const arrived = useRef(false);
  const userName = getUser();

  useEffect(() => {
    arrived.current = true;
    // Show onboarding if user lands on app without account
    if (needsOnboarding()) setShowOnboarding(true);
  }, []);

  const handleLogout = () => {
    clearUser();
    void navigate({ to: "/" });
  };

  return (
    <div className="min-h-dvh pb-28 lg:pb-16">
      {showOnboarding && (
        <Onboarding
          onDone={() => setShowOnboarding(false)}
          onClose={() => setShowOnboarding(false)}
        />
      )}
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-[4.5rem] max-w-screen-xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link to="/" aria-label="VoiceWallet home">
            <Logo />
          </Link>
          <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
            {NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="relative rounded-full px-3 py-2 text-[0.95rem] xl:px-4 font-medium text-muted-foreground transition-colors hover:text-foreground"
                activeProps={{ className: "text-foreground!" }}
              >
                {({ isActive }) => (
                  <>
                    {isActive && <ActivePill id="nav-top" />}
                    <span className="relative">{item.label}</span>
                  </>
                )}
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
                  <DropdownMenuItem
                    key={l.code}
                    onSelect={() => setLanguage(l.code)}
                    className="gap-3 py-2"
                  >
                    <span className="w-5 text-center text-base">{l.script}</span>
                    <span className="flex-1">
                      {l.label}
                      {l.native !== l.label && (
                        <span className="ml-2 text-muted-foreground">{l.native}</span>
                      )}
                    </span>
                    {l.code === lang.code && <Check className="h-4 w-4" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
<button type="button" onClick={ask} aria-label="Open wallet.ai" className={iconBtn}>
              <Sparkles className="h-5 w-5 text-indigo" />
              <span className="hidden xl:inline">wallet.ai</span>
            </button>
            <div className="hidden lg:block">
              <button type="button" onClick={() => open()} className={btnPrimary}>
                <Mic className="h-4 w-4" /> Record
              </button>
            </div>

            {/* User menu */}
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Account menu"
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-input bg-card transition-colors hover:border-foreground"
              >
                <UserCircle className="h-5 w-5 text-muted-foreground" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52 rounded-xl">
                <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
                  {userName ? `Signed in as ${userName}` : "No account"}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {!userName && (
                  <DropdownMenuItem onSelect={() => setShowOnboarding(true)} className="gap-2">
                    <UserCircle className="h-4 w-4" /> Create account
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onSelect={handleLogout} className="gap-2 text-expense focus:text-expense">
                  <LogOut className="h-4 w-4" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-screen-xl px-5 pt-8 sm:px-8 sm:pt-12">
        <motion.div
          key={page}
          initial={arrived.current ? { opacity: 0, y: 18 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.2, 0.7, 0.2, 1] }}
        >
          {children}
        </motion.div>
      </main>

      <nav
        aria-label="Main"
        className="fixed inset-x-3 bottom-3 z-40 grid grid-cols-[repeat(5,minmax(0,1fr))_auto] items-center rounded-2xl border border-border bg-card/95 py-1.5 pr-2 pl-1 shadow-lift backdrop-blur-md lg:hidden"
      >
        {NAV.map((item) => (
          <TabLink key={item.to} {...item} />
        ))}
        <button
          type="button"
          onClick={() => open()}
          aria-label="Record an entry"
          className="-mt-7 ml-1 flex h-14 w-14 items-center justify-center rounded-full bg-peach text-navy shadow-lift transition-transform active:scale-95"
        >
          <Mic className="h-6 w-6" />
        </button>
      </nav>
    </div>
  );
}

function TabLink({ to, label, icon: Icon }: (typeof NAV)[number]) {
  return (
    <Link
      to={to}
      className="relative flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[0.7rem] font-medium text-muted-foreground"
      activeProps={{ className: "text-foreground!" }}
    >
      {({ isActive }) => (
        <>
          {isActive && <ActivePill id="nav-bottom" />}
          <Icon className="relative h-5 w-5" />
          <span className="relative">{label}</span>
        </>
      )}
    </Link>
  );
}

function ActivePill({ id }: { id: string }) {
  return (
    <motion.span
      layoutId={id}
      transition={{ type: "spring", stiffness: 420, damping: 34 }}
      className="absolute inset-0 rounded-[inherit] bg-accent"
    />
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
        <p className="text-muted-foreground">{eyebrow}</p>
        <h1 className="display mt-1.5 text-5xl sm:text-6xl">{title}</h1>
      </div>
      {children}
    </div>
  );
}
