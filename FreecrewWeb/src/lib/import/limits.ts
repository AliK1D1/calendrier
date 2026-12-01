/**
 * Limites de l'import .ics, à part du parseur pour que l'interface (navigateur) puisse les
 * lire sans charger ical.js.
 */

/**
 * Taille maximale du fichier, en octets (5 Mo). Un export Google contient tout l'historique de
 * l'agenda : 1 Mo bloquait des agendas ordinaires de quelques années. Lire 4 Mo prend environ
 * 0,15 s. La limite d'envoi des actions serveur suit (next.config.ts).
 */
export const ICS_MAX_BYTES = 5_000_000;
/** Taille maximale d'un `.zip` d'export Google (compressé), en octets. */
export const ICS_MAX_ZIP_BYTES = 10_000_000;
/** Nombre maximal de fichiers `.ics` dans un `.zip`. */
export const ICS_MAX_ZIP_ENTRIES = 50;
/**
 * Nombre maximal d'événements (VEVENT) **utiles** : ceux qui peuvent tomber dans l'année qui
 * vient. Les événements passés (l'historique d'un export Google) ne comptent pas.
 */
export const ICS_MAX_EVENTS = 1000;
/** Nombre maximal d'événements (VEVENT) dans le fichier, passés compris. */
export const ICS_MAX_RAW_EVENTS = 20_000;
/** Nombre maximal d'occurrences gardées (sur un an). */
export const ICS_MAX_OCCURRENCES = 5000;
/** Nombre maximal de blocs produits par un import. */
export const ICS_MAX_BLOCKS = 300;
/** Longueur maximale du texte de lieu gardé (même limite qu'un nom de lieu). */
export const ICS_LOCATION_MAX = 100;
/** Fenêtre d'import par défaut, en jours à partir d'aujourd'hui (inclus). */
export const ICS_DEFAULT_HORIZON_DAYS = 365;
