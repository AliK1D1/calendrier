/**
 * Adresse de contact et d'assistance de Freecrew (fonctions pures, testées).
 *
 * L'adresse par défaut est celle de Freecrew (DEFAULT_CONTACT_EMAIL). La variable
 * d'environnement CONTACT_EMAIL (Vercel) peut la remplacer sans toucher au code. Elle est
 * affichée sur /aide (l'URL d'assistance de l'App Store), sur /a-propos et dans le pied de page
 * de l'accueil, avec `contactEmail(process.env)`.
 */

type Env = Readonly<Record<string, string | undefined>>;

/** Chemin de la page d'assistance (URL d'assistance à donner à App Store Connect). */
export const SUPPORT_PATH = "/aide";

/** Courriel officiel de Freecrew, utilisé si CONTACT_EMAIL est absent ou invalide. */
export const DEFAULT_CONTACT_EMAIL = "FreeCrew.app@gmail.com";

/** Forme simple d'un courriel, sans espace ni caractère qui casserait un lien « mailto: ». */
const COURRIEL = /^[^\s@<>"?&#]+@[^\s@<>"?&#]+\.[^\s@<>"?&#]+$/;

/**
 * L'adresse de contact : CONTACT_EMAIL nettoyée, ou l'adresse de Freecrew si la variable manque
 * ou n'a pas l'air d'un courriel.
 */
export function contactEmail(env: Env): string {
  const brut = env.CONTACT_EMAIL?.trim() ?? "";
  if (!brut || brut.length > 254 || !COURRIEL.test(brut)) return DEFAULT_CONTACT_EMAIL;
  return brut;
}

/** Lien « mailto: » avec un objet déjà rempli (encodé pour l'URL). */
export function mailtoHref(email: string, subject?: string): string {
  const objet = subject?.trim();
  return objet ? `mailto:${email}?subject=${encodeURIComponent(objet)}` : `mailto:${email}`;
}
