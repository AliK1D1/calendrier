/**
 * Panel admin (/admin) : forme des statistiques renvoyées par la fonction SQL
 * `admin_dashboard` (migration 0028), et petits calculs d'affichage (fonctions pures).
 */

/** Domaines des comptes de test (même règle que `admin_dashboard`). */
export const TEST_EMAIL_DOMAINS = ["example.com", "floriders.com"] as const;

export interface AdminWeek {
  /** Lundi de la semaine (AAAA-MM-JJ, heure de Montréal). */
  week: string;
  count: number;
}

export interface AdminSource {
  /** `null` = inconnue (lien direct, app mobile, compte d'avant la migration 0028). */
  source: string | null;
  count: number;
}

export interface AdminRecentUser {
  username: string | null;
  displayName: string;
  createdAt: string;
  lastSeenAt: string | null;
  source: string | null;
  isTest: boolean;
  onboarded: boolean;
  groups: number;
}

export interface AdminDashboard {
  generatedAt: string;
  includeTests: boolean;
  users: {
    total: number;
    real: number;
    test: number;
    onboarded: number;
    new7: number;
    new30: number;
    active7: number;
    active30: number;
  };
  weekly: AdminWeek[];
  sources: AdminSource[];
  groups: { total: number; withFriends: number; memberships: number; usersInGroup: number };
  plans: { total: number; last30: number; upcoming: number; cancelled: number; yesVotes: number };
  features: {
    schedule: number;
    places: number;
    deadlines: number;
    google: number;
    outlook: number;
    subscriptions: number;
    push: number;
  };
  recent: AdminRecentUser[];
}

type Obj = Record<string, unknown>;

function isObj(v: unknown): v is Obj {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function num(v: unknown): number {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : 0;
}

function str(v: unknown): string | null {
  return typeof v === "string" ? v : null;
}

function counts<K extends string>(v: unknown, keys: readonly K[]): Record<K, number> {
  const o = isObj(v) ? v : {};
  return Object.fromEntries(keys.map((k) => [k, num(o[k])])) as Record<K, number>;
}

function list(v: unknown): Obj[] {
  return Array.isArray(v) ? v.filter(isObj) : [];
}

/**
 * Lit la réponse JSON de `admin_dashboard` sans lui faire confiance : un champ manquant ou
 * mal typé devient 0, `null` ou une liste vide (ex. vieille version de la fonction).
 * `null` si la réponse n'est pas un objet.
 */
export function parseAdminDashboard(raw: unknown): AdminDashboard | null {
  if (!isObj(raw)) return null;
  return {
    generatedAt: str(raw.generatedAt) ?? "",
    includeTests: raw.includeTests === true,
    users: counts(raw.users, [
      "total",
      "real",
      "test",
      "onboarded",
      "new7",
      "new30",
      "active7",
      "active30",
    ]),
    weekly: list(raw.weekly)
      .map((w) => ({ week: str(w.week) ?? "", count: num(w.count) }))
      .filter((w) => /^\d{4}-\d{2}-\d{2}$/.test(w.week)),
    sources: list(raw.sources).map((s) => ({ source: str(s.source), count: num(s.count) })),
    groups: counts(raw.groups, ["total", "withFriends", "memberships", "usersInGroup"]),
    plans: counts(raw.plans, ["total", "last30", "upcoming", "cancelled", "yesVotes"]),
    features: counts(raw.features, [
      "schedule",
      "places",
      "deadlines",
      "google",
      "outlook",
      "subscriptions",
      "push",
    ]),
    recent: list(raw.recent).map((r) => ({
      username: str(r.username),
      displayName: str(r.displayName) ?? "",
      createdAt: str(r.createdAt) ?? "",
      lastSeenAt: str(r.lastSeenAt),
      source: str(r.source),
      isTest: r.isTest === true,
      onboarded: r.onboarded === true,
      groups: num(r.groups),
    })),
  };
}

/** Part en pourcentage, arrondie (0 si le total est 0). */
export function percent(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}

/** Hauteur relative de chaque barre (0 à 1), par rapport à la plus haute semaine. */
export function barHeights(weeks: readonly AdminWeek[]): number[] {
  const max = Math.max(0, ...weeks.map((w) => w.count));
  return weeks.map((w) => (max > 0 ? w.count / max : 0));
}

/** Lien à mettre dans une bio ou une affiche pour suivre une source. */
export function sourceLink(origin: string, source: string): string {
  return `${origin.replace(/\/+$/, "")}/?src=${encodeURIComponent(source)}`;
}
