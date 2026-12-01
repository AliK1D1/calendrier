"use client";

import { CircleAlert } from "lucide-react";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";

import { FlashMessage, type Flash } from "@/components/flash-message";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/client";
import { countDirty, saveDirtySections, type SaveSection } from "@/lib/ux/saveAll";

type Entry = SaveSection & { reset: () => void };

type SaveAllContext = {
  report: (id: string, entry: Entry | null) => void;
  saveAll: () => void;
  pending: boolean;
};

const Ctx = createContext<SaveAllContext | null>(null);

/**
 * Page Profil : les sections (nom, heures où je ne sors pas, limite de sorties, confidentialité,
 * étude) n'ont plus chacune leur bouton. Dès qu'une section change, une barre en bas de l'écran
 * propose « Enregistrer les modifications », qui enregistre toutes les sections modifiées.
 */
export function ProfileSaveProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const tb = t.profile.saveBar;
  const entries = useRef(new Map<string, Entry>());
  const [dirtyCount, setDirtyCount] = useState(0);
  const [error, setError] = useState(false);
  const [flash, setFlash] = useState<Flash>(null);
  const [pending, startTransition] = useTransition();

  const report = useCallback((id: string, entry: Entry | null) => {
    if (entry) entries.current.set(id, entry);
    else entries.current.delete(id);
    const n = countDirty(entries.current);
    setDirtyCount(n);
    if (n === 0) setError(false);
  }, []);

  const saveAll = useCallback(() => {
    setFlash(null);
    setError(false);
    startTransition(async () => {
      const r = await saveDirtySections(entries.current);
      if (r.failed.length > 0) setError(true);
      else if (r.saved.length > 0) setFlash({ type: "ok", text: tb.saved });
    });
  }, [tb.saved]);

  const discard = () => {
    for (const e of entries.current.values()) if (e.dirty) e.reset();
    setError(false);
  };

  // Quitter la page avec des modifications pas enregistrées : le navigateur demande confirmation.
  useEffect(() => {
    if (dirtyCount === 0) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirtyCount]);

  const value = useMemo(() => ({ report, saveAll, pending }), [report, saveAll, pending]);
  const visible = dirtyCount > 0 || pending;

  return (
    <Ctx.Provider value={value}>
      {children}
      {/* Place pour que la barre ne cache pas le bas de la dernière section. */}
      {visible && <div aria-hidden className="h-28 sm:h-20" />}
      {visible && (
        <div className="fixed inset-x-0 bottom-[var(--barre-onglets)] z-20 flex justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:bottom-0">
          <div
            role="region"
            aria-label={tb.save}
            className="bg-popover text-popover-foreground shadow-flottant flex w-full max-w-3xl flex-col gap-3 rounded-xl border p-3 sm:flex-row sm:items-center"
          >
            <p
              role={error ? "alert" : "status"}
              className={
                error
                  ? "text-destructive flex flex-1 items-start gap-2 text-sm font-medium"
                  : "text-muted-foreground flex-1 text-sm"
              }
            >
              {error && <CircleAlert className="mt-px size-4 shrink-0" aria-hidden />}
              {error ? tb.partial : tb.unsaved(dirtyCount)}
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={discard}
                disabled={pending}
                className="flex-1 sm:flex-none"
              >
                {tb.discard}
              </Button>
              <Button
                type="button"
                onClick={saveAll}
                disabled={pending}
                className="flex-1 sm:flex-none"
              >
                {pending ? t.common.saving : tb.save}
              </Button>
            </div>
          </div>
        </div>
      )}
      {!visible && <FlashMessage message={flash} onClose={() => setFlash(null)} />}
    </Ctx.Provider>
  );
}

/**
 * Inscrit une section du Profil auprès du bouton commun. `save` enregistre la section et
 * renvoie `true` si c'est réussi ; `reset` remet les valeurs enregistrées.
 * Renvoie `submit`, à appeler quand on valide le formulaire (touche Entrée) : il enregistre tout.
 */
export function useSaveSection(
  id: string,
  dirty: boolean,
  save: () => Promise<boolean>,
  reset: () => void,
): { submit: () => void; pending: boolean } {
  const ctx = useContext(Ctx);
  const saveRef = useRef(save);
  const resetRef = useRef(reset);
  useEffect(() => {
    saveRef.current = save;
    resetRef.current = reset;
  });
  useEffect(() => {
    ctx?.report(id, {
      dirty,
      save: () => saveRef.current(),
      reset: () => resetRef.current(),
    });
  }, [ctx, id, dirty]);
  useEffect(() => () => ctx?.report(id, null), [ctx, id]);
  return {
    submit: ctx ? ctx.saveAll : () => void saveRef.current(),
    pending: ctx?.pending ?? false,
  };
}
