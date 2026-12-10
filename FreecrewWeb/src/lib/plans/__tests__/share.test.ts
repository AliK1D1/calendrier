import { describe, expect, it } from "vitest";

import {
  describeMoment,
  goingCount,
  isShareToken,
  momentState,
  parseSharedMoment,
  shareMessage,
  shareUrl,
  validateGuestName,
  withShareInfo,
  canSharePlan,
} from "../share";

const RAW = {
  title: "Souper",
  location: "Chez Léa",
  starts_at: "2027-03-16T22:00:00+00:00",
  ends_at: "2027-03-17T00:00:00+00:00",
  status: "proposed",
  group_name: "Gang",
  shared_by_name: "Sam",
  members_going: 2,
  guests: ["Léa", 3, "Max"],
  my_guest_name: null,
  is_member: false,
  plan_id: null,
};

describe("lien public", () => {
  it("jeton de 16 caractères hexadécimaux seulement", () => {
    expect(isShareToken("0123456789abcdef")).toBe(true);
    for (const t of ["0123456789ABCDEF", "0123", "../../etc/passwd", 12, null]) {
      expect(isShareToken(t)).toBe(false);
    }
  });

  it("adresse complète sans double barre oblique", () => {
    expect(shareUrl("https://freecrew.app/", "0123456789abcdef")).toBe(
      "https://freecrew.app/m/0123456789abcdef",
    );
  });
});

describe("validateGuestName", () => {
  it("nettoie les espaces", () => {
    expect(validateGuestName("  Léa   B. ")).toEqual({ ok: true, value: "Léa B." });
  });
  it("refuse vide, trop long ou autre chose qu'un texte", () => {
    expect(validateGuestName("   ").ok).toBe(false);
    expect(validateGuestName("x".repeat(41)).ok).toBe(false);
    expect(validateGuestName("x".repeat(40)).ok).toBe(true);
    expect(validateGuestName(undefined).ok).toBe(false);
  });
});

describe("parseSharedMoment", () => {
  it("lit la réponse de shared_meetup et ignore ce qui n'est pas un prénom", () => {
    const m = parseSharedMoment(RAW);
    expect(m).toMatchObject({ title: "Souper", groupName: "Gang", guests: ["Léa", "Max"] });
    expect(goingCount(m!)).toBe(4);
  });
  it("null pour un lien inconnu ou une réponse illisible", () => {
    expect(parseSharedMoment(null)).toBeNull();
    expect(parseSharedMoment([])).toBeNull();
    expect(parseSharedMoment({ ...RAW, starts_at: "n'importe quoi" })).toBeNull();
  });
});

describe("état et texte du moment", () => {
  const m = parseSharedMoment(RAW)!;
  it("à venir, passé ou annulé", () => {
    expect(momentState(m, new Date("2027-03-16T12:00:00Z"))).toBe("live");
    expect(momentState(m, new Date("2027-03-17T00:00:00Z"))).toBe("past");
    expect(momentState({ ...m, status: "cancelled" }, new Date("2027-03-01T00:00:00Z"))).toBe(
      "cancelled",
    );
  });

  it("heure de Toronto, en français et en anglais", () => {
    expect(describeMoment(m)).toEqual({
      title: "Souper",
      day: "Mardi 16 mars",
      time: "18 h – 20 h",
      where: "Chez Léa",
    });
    const en = describeMoment(m, "en");
    expect(en.day).toBe("Tuesday, March 16");
    expect(en.time).toMatch(/6.*8/);
  });

  it("titre et lieu par défaut", () => {
    const d = describeMoment({ ...m, title: "", location: "" });
    expect(d.title).toBe("On se voit");
    expect(d.where).toBe("Lieu à préciser");
  });

  it("message à coller avec le lien à la fin", () => {
    const text = shareMessage(m, "https://x.app/m/0123456789abcdef");
    expect(text).toContain("Souper");
    expect(text).toContain("Mardi 16 mars, 18 h – 20 h");
    expect(text.endsWith("https://x.app/m/0123456789abcdef")).toBe(true);
  });
});

describe("withShareInfo et canSharePlan", () => {
  const base = {
    id: "p1",
    isMine: false,
    state: "upcoming" as const,
    invited: true,
    repeatLabel: null,
  };
  it("ajoute le lien et les prénoms ; arrêter = créateur ou personne qui a partagé", () => {
    const views = [
      { ...base, id: "p1" },
      { ...base, id: "p2", isMine: true },
      { ...base, id: "p3" },
    ] as unknown as Parameters<typeof withShareInfo>[0];
    const out = withShareInfo(
      views,
      [
        { plan_id: "p1", token: "0123456789abcdef", shared_by: "moi" },
        { plan_id: "p2", token: "fedcba9876543210", shared_by: "autre" },
      ],
      [
        { plan_id: "p1", name: "Léa" },
        { plan_id: "p1", name: "Max" },
      ],
      "moi",
    );
    expect(out.map((v) => [v.share, v.guests])).toEqual([
      [{ token: "0123456789abcdef", canStop: true }, ["Léa", "Max"]],
      [{ token: "fedcba9876543210", canStop: true }, []],
      [null, []],
    ]);
  });
  it("partage permis seulement pour un plan à venir, d'une fois, où je suis invité·e", () => {
    expect(canSharePlan(base)).toBe(true);
    expect(canSharePlan({ ...base, invited: false })).toBe(false);
    expect(canSharePlan({ ...base, state: "past" })).toBe(false);
    expect(canSharePlan({ ...base, repeatLabel: "Chaque semaine" })).toBe(false);
  });
});
