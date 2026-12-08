import { describe, expect, it } from "vitest";

import { parseAdminReports } from "../reports";

describe("parseAdminReports", () => {
  it("lit les lignes valides et ignore le reste", () => {
    expect(
      parseAdminReports([
        {
          id: "r1",
          created_at: "2026-12-08T10:00:00Z",
          reason: "spam",
          details: "faux compte",
          group_name: "Gang",
          reporter_name: "Sam",
          reporter_username: "sam",
          reported_name: "Zoé",
          reported_username: null,
          reported_total: 2,
        },
        { id: "r2", created_at: "x", reason: "toString" },
        null,
      ]),
    ).toEqual([
      {
        id: "r1",
        createdAt: "2026-12-08T10:00:00Z",
        reason: "spam",
        details: "faux compte",
        groupName: "Gang",
        reporterName: "Sam",
        reporterUsername: "sam",
        reportedName: "Zoé",
        reportedUsername: null,
        reportedTotal: 2,
      },
    ]);
    expect(parseAdminReports(null)).toEqual([]);
  });
});
