export interface DayRatingOption {
  value: 1 | 2 | 3 | 4 | 5;
  emoji: string;
  label: string;
}

export const DAY_RATING_OPTIONS: DayRatingOption[] = [
  { value: 1, emoji: "😞", label: "Rough" },
  { value: 2, emoji: "😕", label: "Tough" },
  { value: 3, emoji: "😐", label: "Okay" },
  { value: 4, emoji: "😊", label: "Good" },
  { value: 5, emoji: "🤩", label: "Great" },
];

export function getDayRatingOption(
  rating: number | null | undefined
): DayRatingOption | null {
  if (!rating) return null;
  return DAY_RATING_OPTIONS.find((opt) => opt.value === rating) ?? null;
}
