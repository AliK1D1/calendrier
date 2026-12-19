/**
 * Rappel du dimanche (app mobile) : chaque dimanche, les moments libres de mes groupes pour la
 * semaine qui vient. Calculé et programmé sur le téléphone (notification locale).
 */
export const sunday = {
  setting: "Rappel du dimanche",
  settingHint:
    "Chaque dimanche à 17 h, les moments libres de ta gang pour la semaine qui vient. Calculé sur ce téléphone.",
  channel: "Rappel du dimanche",
  title: "Ta semaine avec ta gang",
  /** « Les boys : libres ensemble 3 jours cette semaine. » */
  days: (group: string, n: number) =>
    `${group} : libres ensemble ${n} jour${n >= 2 ? "s" : ""} cette semaine.`,
  /** « Le meilleur moment : mardi 16 décembre, 16 h – 17 h (Café X). » */
  best: (day: string, time: string, place: string | null) =>
    `Le meilleur moment : ${day}, ${time}${place ? ` (${place})` : ""}.`,
  otherGroups: (n: number) =>
    `Et ${n} autre${n >= 2 ? "s" : ""} groupe${n >= 2 ? "s" : ""} avec des moments.`,
  none: "Pas encore de moment libre en commun cette semaine. Ouvre ton groupe pour voir les « presque ».",
  alone: (group: string) =>
    `Tu es seul·e dans ${group}. Envoie le lien d'invitation à ta gang pour voir vos moments libres.`,
  generic: "Nouvelle semaine : regarde quand ta gang est libre.",
};
