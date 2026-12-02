/**
 * Adresse de contact et d'assistance de Freecrew (fonctions pures, testées).
 *
 * L'adresse vient de la variable d'environnement CONTACT_EMAIL (Vercel), pour la changer sans
 * toucher au code. Elle est affichée sur /aide (l'URL d'assistance de l'App Store) et sur
 * /a-propos, avec `contactEmail(process.env)`.
 */

type Env = Readonly<Record<string, string | undefined>>;

/** Chemin de la page d'assistance (URL d'assistance à donner à App Store Connect). */
export const SUPPORT_PATH = "/aide";

/** Forme simple d'un courriel, sans espace ni caractère qui casserait un lien « mailto: ». */
const COURRIEL = /^[^\s@<>"?&#]+@[^\s@<>"?&#]+\.[^\s@<>"?&#]+$/;

/** L'adresse de contact, nettoyée, ou null si elle manque ou n'a pas l'air d'un courriel. */
export function contactEmail(env: Env): string | null {
  const brut = env.CONTACT_EMAIL?.trim() ?? "";
  if (!brut || brut.length > 254 || !COURRIEL.test(brut)) return null;
  return brut;
}

/** Lien « mailto: » avec un objet déjà rempli (encodé pour l'URL). */
export function mailtoHref(email: string, subject?: string): string {
  const objet = subject?.trim();
  return objet ? `mailto:${email}?subject=${encodeURIComponent(objet)}` : `mailto:${email}`;
}
