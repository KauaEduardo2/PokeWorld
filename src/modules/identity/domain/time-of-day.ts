export type TimeOfDay = "morning" | "afternoon" | "night";

/** Parte do dia pela hora local, de 0 a 23. */
export function timeOfDay(hour: number): TimeOfDay {
  if (hour >= 5 && hour < 12) return "morning";
  return hour >= 12 && hour < 18 ? "afternoon" : "night";
}
