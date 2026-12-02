/**
 * Configuration du connecteur Google Agenda (côté serveur SEULEMENT : aucune de ces variables
 * n'a le préfixe NEXT_PUBLIC_, Next.js ne les envoie jamais au navigateur).
 *
 * - `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` : client OAuth « Application Web » créé dans
 *   Google Cloud Console (API Google Calendar activée).
 * - `GOOGLE_TOKEN_KEY` : 32 octets aléatoires en base64, pour chiffrer les jetons Google avant
 *   de les écrire dans la BD.
 *
 * S'il manque quelque chose, `null` : l'app marche comme avant, la carte « Google Agenda »
 * explique que ce n'est pas encore configuré. Ce n'est PAS la connexion au site par Google
 * (retirée) : seulement la lecture des heures occupées de l'agenda.
 */
export interface GoogleEnv {
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GOOGLE_TOKEN_KEY?: string;
}

export interface GoogleConfig {
  clientId: string;
  clientSecret: string;
  /** Clé AES-256 (32 octets). */
  tokenKey: Buffer;
}

/** Lit la configuration ; `null` si incomplète ou invalide (détail dans les journaux). */
export function readGoogleConfig(env: GoogleEnv): GoogleConfig | null {
  const clientId = env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim();
  const rawKey = env.GOOGLE_TOKEN_KEY?.trim();
  if (!clientId || !clientSecret || !rawKey) return null;
  const tokenKey = Buffer.from(rawKey, "base64");
  if (tokenKey.length !== 32) {
    console.error("Google : GOOGLE_TOKEN_KEY doit faire 32 octets en base64.");
    return null;
  }
  return { clientId, clientSecret, tokenKey };
}

/** Configuration tirée de `process.env`. */
export function getGoogleConfig(): GoogleConfig | null {
  return readGoogleConfig({
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    GOOGLE_TOKEN_KEY: process.env.GOOGLE_TOKEN_KEY,
  });
}
