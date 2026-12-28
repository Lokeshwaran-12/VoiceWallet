export function inr(amount: number): string {
  const rounded = Math.round(Math.abs(amount));
  return `₹${rounded.toLocaleString("en-IN")}`;
}

/** Short form for tight spaces: ₹9.8k, ₹1.2L. */
export function compactInr(amount: number): string {
  const n = Math.abs(amount);
  const trim = (v: number) => String(Math.round(v * 10) / 10);
  if (n >= 100000) return `₹${trim(n / 100000)}L`;
  if (n >= 1000) return `₹${trim(n / 1000)}k`;
  return `₹${Math.round(n)}`;
}

export function signedInr(amount: number): string {
  if (amount === 0) return inr(0);
  return `${amount > 0 ? "+" : "−"}${inr(amount)}`;
}

export function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.charAt(0) ?? "?";
  const second = parts.length > 1 ? (parts[parts.length - 1]?.charAt(0) ?? "") : "";
  return (first + second).toUpperCase();
}

const AVATAR_TONES = ["peach", "sky", "lavender", "income"] as const;
export type AvatarTone = (typeof AVATAR_TONES)[number];

export function avatarTone(name: string): AvatarTone {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_TONES[hash % AVATAR_TONES.length] ?? "peach";
}
