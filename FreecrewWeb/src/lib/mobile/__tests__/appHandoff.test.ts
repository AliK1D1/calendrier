import { randomBytes } from "node:crypto";

import { describe, expect, it } from "vitest";

import {
  APP_TICKET_TTL_MS,
  appReturnUrl,
  isAllowedReturnUrl,
  openAppTicket,
  sealAppTicket,
} from "../appHandoff";
import { parseCalendarsAction } from "../calendarsAction";

const KEY = randomBytes(32);
const OTHER = randomBytes(32);
const USER = "00000000-0000-4000-8000-00000000000a";
const NOW = new Date("2026-12-08T12:00:00Z");
const T = { userId: USER, accessToken: "eyJ.abc.def", returnUrl: "freecrew://calendriers" };

describe("billet de l'app (connexion de Google ou d'Outlook)", () => {
  it("s'ouvre avec la même clé, le même fournisseur et avant l'expiration", () => {
    const sealed = sealAppTicket(T, "google", KEY, NOW);
    expect(sealed).not.toContain("eyJ");
    expect(openAppTicket(sealed, "google", KEY, NOW)).toMatchObject(T);
    expect(openAppTicket(sealed, "outlook", KEY, NOW)).toBeNull();
    expect(openAppTicket(sealed, "google", OTHER, NOW)).toBeNull();
    expect(openAppTicket(sealed, "google", KEY, NOW, "cookie")).toBeNull();
    const later = new Date(NOW.getTime() + APP_TICKET_TTL_MS + 1);
    expect(openAppTicket(sealed, "google", KEY, later)).toBeNull();
    expect(openAppTicket(`${sealed}x`, "google", KEY, NOW)).toBeNull();
    expect(openAppTicket(null, "google", KEY, NOW)).toBeNull();
  });

  it("le cookie dure plus longtemps que le billet (aller-retour chez Google)", () => {
    const sealed = sealAppTicket(T, "outlook", KEY, NOW, "cookie");
    const later = new Date(NOW.getTime() + 5 * 60_000);
    expect(openAppTicket(sealed, "outlook", KEY, later, "cookie")).toMatchObject(T);
  });

  it("adresse de retour : l'app ou Expo Go seulement, jamais un site", () => {
    expect(isAllowedReturnUrl("freecrew://calendriers")).toBe(true);
    expect(isAllowedReturnUrl("exp://192.168.0.10:8081/--/calendriers")).toBe(true);
    expect(isAllowedReturnUrl("https://evil.example/x")).toBe(false);
    expect(isAllowedReturnUrl("javascript:alert(1)")).toBe(false);
    expect(isAllowedReturnUrl("freecrew://a b")).toBe(false);
    expect(isAllowedReturnUrl("freecrew://" + "a".repeat(400))).toBe(false);
    expect(isAllowedReturnUrl(42)).toBe(false);
    expect(appReturnUrl("freecrew://calendriers", "google", "connecte")).toBe(
      "freecrew://calendriers?google=connecte",
    );
    expect(appReturnUrl("exp://h/--/c?x=1", "outlook", "refuse")).toBe(
      "exp://h/--/c?x=1&outlook=refuse",
    );
  });
});

describe("parseCalendarsAction", () => {
  const ID = "00000000-0000-4000-8000-0000000000c1";
  it("accepte les demandes connues", () => {
    expect(
      parseCalendarsAction({ action: "connect", provider: "google", returnUrl: "freecrew://c" }).ok,
    ).toBe(true);
    expect(parseCalendarsAction({ action: "sync", provider: "outlook" }).ok).toBe(true);
    expect(parseCalendarsAction({ action: "disconnect", provider: "google" }).ok).toBe(true);
    expect(
      parseCalendarsAction({
        action: "subscription.add",
        url: "webcal://x.ca/a.ics",
        countsAsBusy: true,
      }),
    ).toEqual({
      ok: true,
      value: {
        action: "subscription.add",
        url: "webcal://x.ca/a.ics",
        name: "",
        countsAsBusy: true,
      },
    });
    expect(parseCalendarsAction({ action: "subscription.sync", id: ID }).ok).toBe(true);
    expect(
      parseCalendarsAction({ action: "subscription.busy", id: ID, countsAsBusy: false }).ok,
    ).toBe(true);
    expect(parseCalendarsAction({ action: "subscription.remove", id: ID }).ok).toBe(true);
    expect(parseCalendarsAction({ action: "calendars.list", provider: "google" }).ok).toBe(true);
    expect(
      parseCalendarsAction({ action: "calendars.choose", provider: "google", ids: ["a", "b"] }).ok,
    ).toBe(true);
    expect(
      parseCalendarsAction({ action: "calendars.choose", provider: "outlook", ids: [] }).ok,
    ).toBe(true);
  });

  it("refuse le reste", () => {
    for (const raw of [
      null,
      [],
      { action: "toString" },
      { action: "connect", provider: "yahoo", returnUrl: "freecrew://c" },
      { action: "connect", provider: "google", returnUrl: "https://evil.example" },
      { action: "subscription.add", url: "x" },
      { action: "subscription.sync", id: "1" },
      { action: "subscription.busy", id: ID },
      { action: "calendars.choose", provider: "google", ids: [] },
      { action: "calendars.choose", provider: "outlook", ids: ["a", "b"] },
      { action: "calendars.choose", provider: "google", ids: [""] },
    ]) {
      expect(parseCalendarsAction(raw).ok).toBe(false);
    }
  });
});
