/**
 * Source d'inscription (panel admin) : d'où vient une personne qui crée son compte.
 *
 * Un lien comme https://…/?src=instagram (bio Instagram, affiche, etc.) dépose un témoin
 * `freecrew_src` pour 30 jours (middleware). À l'inscription, la source passe dans les
 * métadonnées du compte et la BD la range dans `signup_sources` (migration 0028).
 * Premier lien gagnant : un témoin déjà posé n'est pas remplacé.
 */

/** Même règle que la contrainte `signup_sources_format` (migration 0028). */
export const SIGNUP_SOURCE_PATTERN = /^[a-z0-9][a-z0-9_-]{0,29}$/;

export const SIGNUP_SOURCE_COOKIE = "freecrew_src";

/** Durée du témoin : 30 jours. */
export const SIGNUP_SOURCE_MAX_AGE_S = 60 * 60 * 24 * 30;

/** Source propre (minuscules, 1 à 30 caractères a-z 0-9 _ -), ou `null` si invalide. */
export function normalizeSignupSource(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const s = value.trim().toLowerCase();
  return SIGNUP_SOURCE_PATTERN.test(s) ? s : null;
}

/** Source donnée par l'adresse : `src`, sinon `utm_source` (liens de pub courants). */
export function signupSourceFromParams(params: URLSearchParams): string | null {
  return (
    normalizeSignupSource(params.get("src")) ?? normalizeSignupSource(params.get("utm_source"))
  );
}
