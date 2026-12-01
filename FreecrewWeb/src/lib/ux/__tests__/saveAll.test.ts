import { describe, expect, it, vi } from "vitest";

import { countDirty, saveDirtySections, type SaveSection } from "../saveAll";

const section = (dirty: boolean, result: boolean | Error): SaveSection => ({
  dirty,
  save: vi.fn(() => (result instanceof Error ? Promise.reject(result) : Promise.resolve(result))),
});

describe("saveDirtySections", () => {
  it("n'enregistre que les sections modifiées", async () => {
    const heures = section(true, true);
    const sorties = section(false, true);
    const r = await saveDirtySections(
      new Map([
        ["heures", heures],
        ["sorties", sorties],
      ]),
    );
    expect(r).toEqual({ saved: ["heures"], failed: [] });
    expect(heures.save).toHaveBeenCalledOnce();
    expect(sorties.save).not.toHaveBeenCalled();
  });

  it("un échec n'empêche pas les autres sections", async () => {
    const r = await saveDirtySections(
      new Map([
        ["toi", section(true, false)],
        ["heures", section(true, true)],
        ["etude", section(true, new Error("réseau"))],
      ]),
    );
    expect(r).toEqual({ saved: ["heures"], failed: ["toi", "etude"] });
  });

  it("rien à faire quand rien n'est modifié", async () => {
    expect(await saveDirtySections(new Map([["toi", section(false, true)]]))).toEqual({
      saved: [],
      failed: [],
    });
  });
});

describe("countDirty", () => {
  it("compte les sections modifiées", () => {
    expect(
      countDirty(
        new Map([
          ["a", { dirty: true }],
          ["b", { dirty: false }],
          ["c", { dirty: true }],
        ]),
      ),
    ).toBe(2);
  });
});
