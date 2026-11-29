export const DAILY_SLOGANS = [
  "Clarity before action; reflection before rest.",
  "Small deliberate steps compound faster than rushed leaps.",
  "Protect your focus—finish what matters most today.",
  "Turn intentions into actions, and actions into insight.",
  "Progress is built on honest daily review.",
] as const;

export function getSloganForDay(dayOfYear: number): string {
  const index = Math.abs(dayOfYear) % DAILY_SLOGANS.length;
  return DAILY_SLOGANS[index];
}
