export function inr(amount: number): string {
  const rounded = Math.round(Math.abs(amount));
  return `₹${rounded.toLocaleString("en-IN")}`;
}

export function signedInr(amount: number): string {
  if (amount === 0) return inr(0);
  return `${amount > 0 ? "+" : "−"}${inr(amount)}`;
}

export function timeLabel(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const timeStr = d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

  const todayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
  const txnKey = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

  if (txnKey === todayKey) return timeStr;

  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const yKey = `${yesterday.getFullYear()}-${yesterday.getMonth()}-${yesterday.getDate()}`;
  if (txnKey === yKey) return `Yesterday · ${timeStr}`;

  const dateStr = d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  return `${dateStr} · ${timeStr}`;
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
