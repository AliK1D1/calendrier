import { describe, expect, it } from "vitest";

import { isPublicPath } from "@/lib/auth/paths";
import { INDEXABLE_PATHS } from "@/lib/seo/site";

import { SUPPORT_PATH, contactEmail, mailtoHref } from "../contact";

describe("contactEmail", () => {
  it("renvoie l'adresse nettoyée", () => {
    expect(contactEmail({ CONTACT_EMAIL: "  freecrew.app@gmail.com " })).toBe(
      "freecrew.app@gmail.com",
    );
  });

  it("null si absente, vide ou invalide", () => {
    expect(contactEmail({})).toBeNull();
    expect(contactEmail({ CONTACT_EMAIL: "   " })).toBeNull();
    expect(contactEmail({ CONTACT_EMAIL: "pas-un-courriel" })).toBeNull();
    expect(contactEmail({ CONTACT_EMAIL: "a b@c.ca" })).toBeNull();
  });

  it("refuse ce qui casserait le lien mailto", () => {
    expect(contactEmail({ CONTACT_EMAIL: "a@b.ca?bcc=x@y.ca" })).toBeNull();
    expect(contactEmail({ CONTACT_EMAIL: '"a"@b.ca' })).toBeNull();
    expect(contactEmail({ CONTACT_EMAIL: "<a@b.ca>" })).toBeNull();
    expect(contactEmail({ CONTACT_EMAIL: `${"a".repeat(250)}@b.ca` })).toBeNull();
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
