import type { sunday as fr } from "../fr/sunday";

/** Sunday reminder (mobile app). Mirrors fr/sunday.ts. */
export const sunday: typeof fr = {
  setting: "Sunday reminder",
  settingHint:
    "Every Sunday at 5 PM, your crew's free moments for the week ahead. Computed on this phone.",
  channel: "Sunday reminder",
  title: "Your week with your crew",
  days: (group: string, n: number) =>
    `${group}: free together ${n} day${n >= 2 ? "s" : ""} this week.`,
  best: (day: string, time: string, place: string | null) =>
    `Best moment: ${day}, ${time}${place ? ` (${place})` : ""}.`,
  otherGroups: (n: number) => `Plus ${n} other group${n >= 2 ? "s" : ""} with free moments.`,
  none: "No shared free moment this week yet. Open your group to see the near misses.",
  alone: (group: string) =>
    `You're alone in ${group}. Send the invite link to your crew to see your free moments.`,
  generic: "New week: see when your crew is free.",
};
