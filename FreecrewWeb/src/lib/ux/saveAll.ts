/**
 * Page Profil : un seul bouton « Enregistrer les modifications » pour toutes les sections.
 * Chaque section modifiée s'enregistre (en parallèle) ; une section qui échoue n'empêche
 * pas les autres et garde ses modifications pour un nouvel essai.
 */

export type SaveSection = {
  /** La section a des modifications pas encore enregistrées. */
  dirty: boolean;
  /** Enregistre la section ; `true` si c'est réussi (la section affiche elle-même son erreur). */
  save: () => Promise<boolean>;
};

export type SaveAllResult = { saved: string[]; failed: string[] };

/** Enregistre seulement les sections modifiées ; une exception compte comme un échec. */
export async function saveDirtySections(
  sections: ReadonlyMap<string, SaveSection>,
): Promise<SaveAllResult> {
  const dirty = [...sections].filter(([, s]) => s.dirty);
  const results = await Promise.all(
    dirty.map(async ([id, s]) => {
      try {
        return { id, ok: await s.save() };
      } catch {
        return { id, ok: false };
      }
    }),
  );
  return {
    saved: results.filter((r) => r.ok).map((r) => r.id),
    failed: results.filter((r) => !r.ok).map((r) => r.id),
  };
}

/** Nombre de sections modifiées. */
export function countDirty(sections: ReadonlyMap<string, Pick<SaveSection, "dirty">>): number {
  let n = 0;
  for (const s of sections.values()) if (s.dirty) n++;
  return n;
}
