import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Kolam } from "@/components/site/Kolam";
import { SERVER_URL } from "@/lib/server-address";
import { getUser, switchUser, loadUserData } from "@/lib/store";

type Screen = "pick" | "create" | "loading";

export function needsOnboarding(): boolean {
  if (typeof window === "undefined") return false;
  return !getUser();
}

export function Onboarding({ onDone, onClose }: { onDone: () => void; onClose?: () => void }) {
  const [screen, setScreen] = useState<Screen>("pick");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [loadingLabel, setLoadingLabel] = useState("");

  const ngrokHeaders = { "ngrok-skip-browser-warning": "1" };

  const loadTest = async () => {
    setScreen("loading");
    setLoadingLabel("Loading test wallet…");
    try {
      const res = await fetch(`${SERVER_URL}/api/users/demo/data`, { headers: ngrokHeaders });
      if (!res.ok) throw new Error();
      const data = await res.json();
      switchUser("demo");       // switch state to demo user
      loadUserData(data);       // load demo data into demo's localStorage slot
      onDone();
    } catch {
      setError("Could not load. Check your connection.");
      setScreen("pick");
    }
  };

  const createAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (clean.length < 2) { setError("Name must be at least 2 characters."); return; }

    // Optimistic: if this user already has data in localStorage, go in instantly
    const localKey = `voicewallet.v1.${clean}`;
    const hasLocal = typeof window !== "undefined" && !!window.localStorage.getItem(localKey);

    if (hasLocal) {
      // Instant login — data already on device
      switchUser(clean);
      onDone();
      // Sync with DB in background silently
      void fetch(`${SERVER_URL}/api/users/${encodeURIComponent(clean)}/login`, { method: "POST", headers: ngrokHeaders })
        .then((r) => r.ok ? r.json() : null)
        .then((data) => {
          if (data?.transactions?.length > 0) loadUserData(data);
        })
        .catch(() => {/* no-op, local data is fine */});
      return;
    }

    // No local data — must fetch from DB (new user or new device)
    setScreen("loading");
    setLoadingLabel("Setting up your wallet…");

    try {
      const res = await fetch(`${SERVER_URL}/api/users/${encodeURIComponent(clean)}/login`, {
        method: "POST",
        headers: ngrokHeaders,
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setLoadingLabel(data.is_new ? `Welcome, ${clean}!` : `Welcome back, ${clean}!`);
      switchUser(clean);
      if (data.transactions?.length > 0 || data.parties?.length > 0) {
        loadUserData(data);
      }
      onDone();
    } catch {
      // Even if DB fails, let them in with empty state
      switchUser(clean);
      onDone();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center bg-navy/60 backdrop-blur-sm p-4 pb-6">
      <AnimatePresence mode="wait">

        {/* Loading */}
        {screen === "loading" && (
          <motion.div
            key="loading"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-col items-center gap-4 rounded-3xl bg-navy px-10 py-12 text-navy-foreground"
          >
            <span className="flex gap-2">
              {[0, 1, 2].map((i) => (
                <motion.span key={i} className="h-3 w-3 rounded-full bg-peach"
                  animate={{ y: [0, -10, 0] }}
                  transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.15 }} />
              ))}
            </span>
            <p className="text-lg font-medium">{loadingLabel}</p>
          </motion.div>
        )}

        {/* Create account */}
        {screen === "create" && (
          <motion.div
            key="create"
            initial={{ opacity: 0, y: 32 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ type: "spring", stiffness: 280, damping: 26 }}
            className="relative w-full max-w-sm overflow-hidden rounded-3xl bg-background shadow-2xl"
          >
            {/* Rangoli top accent */}
            <div className="relative overflow-hidden bg-peach px-8 pt-8 pb-6">
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-full bg-navy/10 text-navy/50 hover:bg-navy/20 hover:text-navy transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              <Kolam size={5} className="absolute -top-8 -right-8 h-32 w-32 text-navy/15" />
              <Kolam size={3} className="absolute -bottom-4 -left-4 h-16 w-16 text-navy/10" />
              <p className="relative text-xs font-semibold uppercase tracking-widest text-navy/60">Your wallet</p>
              <h2 className="display relative mt-1 text-4xl text-navy">What's your name?</h2>
              <p className="relative mt-1 text-sm text-navy/70">Just your first name — no password needed.</p>
            </div>

            <form onSubmit={createAccount} className="p-6 space-y-3">
              <input
                autoFocus
                type="text"
                value={name}
                onChange={(e) => { setName(e.target.value); setError(""); }}
                placeholder="Lokesh"
                maxLength={40}
                className="h-13 w-full rounded-2xl border-2 border-border bg-secondary px-5 text-xl focus-visible:border-navy focus-visible:outline-none transition-colors"
              />
              {error && <p className="text-sm text-expense">{error}</p>}
              <button type="submit" disabled={name.trim().length < 2}
                className="h-13 w-full rounded-2xl bg-navy text-navy-foreground font-semibold text-lg disabled:opacity-40 hover:-translate-y-0.5 transition-transform active:scale-95">
                Start tracking →
              </button>
              <button type="button" onClick={() => { setScreen("pick"); setError(""); }}
                className="h-10 w-full text-sm text-muted-foreground hover:text-foreground transition-colors">
                ← Back
              </button>
            </form>
          </motion.div>
        )}

        {/* Pick screen */}
        {screen === "pick" && (
          <motion.div
            key="pick"
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ type: "spring", stiffness: 260, damping: 24 }}
            className="relative w-full max-w-sm overflow-hidden rounded-3xl shadow-2xl"
          >
            {/* Navy hero with rangoli */}
            <div className="relative overflow-hidden bg-navy px-8 pt-10 pb-8 text-navy-foreground">
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-navy-foreground/70 hover:bg-white/20 hover:text-navy-foreground transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              {/* Rangoli decorations */}
              <Kolam size={9} className="absolute -top-12 -right-12 h-44 w-44 text-peach/20" />
              <Kolam size={5} className="absolute top-1/2 -left-10 h-28 w-28 -translate-y-1/2 text-peach/10" />
              <Kolam size={3} className="absolute -bottom-6 right-16 h-16 w-16 text-white/10" />

              <p className="relative text-xs font-semibold uppercase tracking-widest text-peach">VoiceWallet</p>
              <h2 className="display relative mt-2 text-5xl leading-tight">
                Your money,<br />your voice.
              </h2>
              <p className="relative mt-3 text-sm text-navy-foreground/65 max-w-xs">
                Speak expenses in Tamil, Hindi, Telugu and 7 more Indian languages.
              </p>

              {/* Language chips */}
              <div className="relative mt-4 flex flex-wrap gap-1.5">
                {["தமிழ்", "हिन्दी", "తెలుగు", "മലയാളം", "ಕನ್ನಡ"].map((l) => (
                  <span key={l} className="rounded-full bg-white/10 px-3 py-0.5 text-xs font-medium text-navy-foreground/80">
                    {l}
                  </span>
                ))}
                <span className="rounded-full bg-white/10 px-3 py-0.5 text-xs font-medium text-navy-foreground/80">+5 more</span>
              </div>
            </div>

            {/* Options */}
            <div className="bg-background p-5 space-y-3">
              {/* Test account */}
              <button type="button" onClick={() => void loadTest()}
                className="group relative w-full overflow-hidden rounded-2xl border-2 border-peach bg-peach/8 p-4 text-left transition-all hover:bg-peach/15 active:scale-[0.98]">
                <Kolam size={3} className="absolute -top-3 -right-3 h-12 w-12 text-navy/10" />
                <p className="relative font-semibold text-navy">Use test account</p>
                <p className="relative mt-0.5 text-sm text-muted-foreground">25 real entries, parties and EMIs ready</p>
              </button>

              {/* Create account */}
              <button type="button" onClick={() => setScreen("create")}
                className="w-full rounded-2xl border-2 border-border bg-card p-4 text-left transition-all hover:border-navy active:scale-[0.98]">
                <p className="font-semibold">Create my account</p>
                <p className="mt-0.5 text-sm text-muted-foreground">Just your name — start fresh, no password</p>
              </button>

              {error && <p className="text-sm text-expense text-center">{error}</p>}
            </div>
          </motion.div>
        )}

      </AnimatePresence>
    </div>
  );
}
