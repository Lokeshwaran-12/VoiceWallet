export const btnBase =
  "inline-flex items-center justify-center gap-2 rounded-lg px-5 text-[0.95rem] font-medium transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-45";
export const btnPrimary = `${btnBase} h-11 bg-primary text-primary-foreground hover:-translate-y-0.5 hover:shadow-lift active:translate-y-0`;
export const btnOutline = `${btnBase} h-11 border border-input bg-card text-foreground hover:border-foreground`;
export const btnGhost = `${btnBase} h-10 px-3 text-muted-foreground hover:bg-accent hover:text-foreground`;
export const chip =
  "inline-flex h-9 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors";
export const chipOn = `${chip} border-foreground bg-foreground text-background`;
export const chipOff = `${chip} border-border bg-card text-muted-foreground hover:border-foreground hover:text-foreground`;
export const card = "rounded-2xl border border-border bg-card shadow-soft";
