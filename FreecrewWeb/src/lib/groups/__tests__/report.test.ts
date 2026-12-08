import { describe, expect, it } from "vitest";

import { REPORT_DETAILS_MAX, reportRpcArgs, validateReport } from "../report";

const ME = "00000000-0000-4000-8000-00000000000a";
const OTHER = "00000000-0000-4000-8000-00000000000B";
const GROUP = "00000000-0000-4000-8000-0000000000c1";

describe("validateReport", () => {
  it("accepte une raison connue et nettoie les précisions", () => {
    const r = validateReport(
      { groupId: GROUP, reportedId: OTHER, reason: "spam", details: "  faux   compte " },
      ME,
    );
    expect(r).toEqual({
      ok: true,
      value: {
        groupId: GROUP,
        reportedId: OTHER.toLowerCase(),
        reason: "spam",
        details: "faux compte",
      },
    });
    if (r.ok)
      expect(reportRpcArgs(r.value)).toMatchObject({ p_reason: "spam", p_details: "faux compte" });
  });

  it("refuse de se signaler soi-même, une raison inconnue, « autre » sans précision, trop long", () => {
    expect(validateReport({ groupId: GROUP, reportedId: ME, reason: "spam" }, ME).ok).toBe(false);
    expect(validateReport({ groupId: GROUP, reportedId: OTHER, reason: "toString" }, ME).ok).toBe(
      false,
    );
    expect(
      validateReport({ groupId: GROUP, reportedId: OTHER, reason: "other", details: " " }, ME).ok,
    ).toBe(false);
    expect(
      validateReport(
        {
          groupId: GROUP,
          reportedId: OTHER,
          reason: "spam",
          details: "x".repeat(REPORT_DETAILS_MAX + 1),
        },
        ME,
      ).ok,
    ).toBe(false);
    expect(validateReport({ groupId: "x", reportedId: OTHER, reason: "spam" }, ME).ok).toBe(false);
    expect(validateReport(null, ME).ok).toBe(false);
  });
});
