import { describe, expect, it } from "vitest";

import { isPublicPath } from "@/lib/auth/paths";
import { INDEXABLE_PATHS } from "@/lib/seo/site";

import { DEFAULT_CONTACT_EMAIL, SUPPORT_PATH, contactEmail, mailtoHref } from "../contact";

describe("contactEmail", () => {
  it("renvoie l'adresse nettoyée", () => {
    expect(contactEmail({ CONTACT_EMAIL: "  freecrew.app@gmail.com " })).toBe(
      "freecrew.app@gmail.com",
    );
  });

  it("courriel de Freecrew par défaut", () => {
    expect(DEFAULT_CONTACT_EMAIL).toBe("FreeCrew.app@gmail.com");
    expect(contactEmail({})).toBe(DEFAULT_CONTACT_EMAIL);
  });

  it("courriel de Freecrew si la variable est vide ou invalide", () => {
    expect(contactEmail({ CONTACT_EMAIL: "   " })).toBe(DEFAULT_CONTACT_EMAIL);
    expect(contactEmail({ CONTACT_EMAIL: "pas-un-courriel" })).toBe(DEFAULT_CONTACT_EMAIL);
    expect(contactEmail({ CONTACT_EMAIL: "a b@c.ca" })).toBe(DEFAULT_CONTACT_EMAIL);
  });

  it("la variable remplace l'adresse par défaut", () => {
    expect(contactEmail({ CONTACT_EMAIL: "aide@freecrew.ca" })).toBe("aide@freecrew.ca");
  });

  it("refuse ce qui casserait le lien mailto", () => {
    expect(contactEmail({ CONTACT_EMAIL: "a@b.ca?bcc=x@y.ca" })).toBe(DEFAULT_CONTACT_EMAIL);
    expect(contactEmail({ CONTACT_EMAIL: '"a"@b.ca' })).toBe(DEFAULT_CONTACT_EMAIL);
    expect(contactEmail({ CONTACT_EMAIL: "<a@b.ca>" })).toBe(DEFAULT_CONTACT_EMAIL);
    expect(contactEmail({ CONTACT_EMAIL: `${"a".repeat(250)}@b.ca` })).toBe(DEFAULT_CONTACT_EMAIL);
  });
});

describe("mailtoHref", () => {
  it("sans objet", () => {
    expect(mailtoHref("a@b.ca")).toBe("mailto:a@b.ca");
  });

  it("avec objet encodé", () => {
    expect(mailtoHref("a@b.ca", "Aide Freecrew : bogue & idée")).toBe(
      "mailto:a@b.ca?subject=Aide%20Freecrew%20%3A%20bogue%20%26%20id%C3%A9e",
    );
  });
});

describe("/aide", () => {
  it("est publique et dans le sitemap", () => {
    expect(SUPPORT_PATH).toBe("/aide");
    expect(isPublicPath("/aide")).toBe(true);
    expect(isPublicPath("/aide/x")).toBe(false);
    expect(INDEXABLE_PATHS).toContain("/aide");
  });
});
