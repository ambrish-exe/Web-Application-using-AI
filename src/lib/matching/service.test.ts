import { describe, expect, it, vi } from "vitest";
import { runMatchingForReport } from "@/lib/matching/service";

function createMockSupabase(options: {
  lostReport: Record<string, unknown>;
  foundCandidates: Array<Record<string, unknown>>;
  existingMatches?: Array<Record<string, unknown>>;
}) {
  const upserts: Array<Record<string, unknown>> = [];
  const notifications: Array<Record<string, unknown>> = [];
  const deletes: Array<unknown> = [];

  const mockDb = {
    from(table: string) {
      if (table === "lost_reports") {
        return {
          select: () => ({
            eq: () => ({
              single: async () => ({ data: options.lostReport, error: null }),
            }),
          }),
          update: () => ({
            eq: async () => ({ error: null }),
          }),
        };
      }

      if (table === "found_reports") {
        return {
          select: () => ({
            in: () => ({
              eq: () => ({
                neq: async () => ({ data: options.foundCandidates, error: null }),
              }),
            }),
          }),
          update: () => ({
            eq: async () => ({ error: null }),
          }),
        };
      }

      if (table === "potential_matches") {
        return {
          select: () => ({
            eq: async () => ({ data: options.existingMatches ?? [], error: null }),
          }),
          upsert: async (row: Record<string, unknown>) => {
            upserts.push(row);
            return { error: null };
          },
          delete: () => ({
            eq: (_col: string, val: string) => {
              deletes.push(val);
              return {
                eq: async () => ({ error: null }),
              };
            },
          }),
        };
      }

      if (table === "notifications") {
        return {
          insert: async (row: Record<string, unknown>) => {
            notifications.push(row);
            return { error: null };
          },
        };
      }

      return {};
    },
  };

  return { mockDb, upserts, notifications, deletes };
}

describe("Matching Service Workflow", () => {
  it("upserts qualifying matches and creates notifications for both users without duplicating", async () => {
    const lostReport = {
      id: "lost-1",
      user_id: "student-a",
      item_name: "Black Nike Water Bottle",
      category: "Bottles & Drinkware",
      description: "Matte black Nike water bottle left near library",
      last_seen_location: "Main Campus Library",
      date_lost: "2026-12-16",
      status: "active",
      is_flagged: false,
      color: "Black",
      brand: "Nike",
    };

    const foundCandidates = [
      {
        id: "found-1",
        user_id: "student-b",
        item_name: "Black Water Bottle",
        category: "Bottles & Drinkware",
        description: "Found matte black Nike bottle at library",
        found_location: "Main Campus Library",
        date_found: "2026-12-17",
        status: "active",
        is_flagged: false,
        color: "Black",
        brand: "Nike",
      },
      {
        id: "found-2",
        user_id: "student-c",
        item_name: "Yellow Umbrella",
        category: "Other",
        description: "Large yellow folding umbrella near parking hub",
        found_location: "South Parking & Transit Hub",
        date_found: "2026-12-17",
        status: "active",
        is_flagged: false,
        color: "Yellow",
      },
    ];

    const { mockDb, upserts, notifications } = createMockSupabase({
      lostReport,
      foundCandidates,
    });

    const summary = await runMatchingForReport(
      mockDb as unknown as Parameters<typeof runMatchingForReport>[0],
      "lost",
      "lost-1"
    );

    expect(summary.evaluatedCount).toBe(2);
    expect(summary.matchesSaved).toBe(1);
    expect(upserts).toHaveLength(1);
    expect(upserts[0]?.found_report_id).toBe("found-1");
    expect(notifications).toHaveLength(2);
  });

  it("skips matching and clears pairs when report is claimed or closed", async () => {
    const claimedLost = {
      id: "lost-closed",
      user_id: "student-a",
      status: "claimed",
      is_flagged: false,
    };

    const deleteSpy = vi.fn().mockResolvedValue({ error: null });
    const mockDb = {
      from: (table: string) => {
        if (table === "lost_reports") {
          return {
            select: () => ({
              eq: () => ({
                single: async () => ({ data: claimedLost, error: null }),
              }),
            }),
          };
        }
        return {
          delete: () => ({
            eq: deleteSpy,
          }),
        };
      },
    };

    const summary = await runMatchingForReport(
      mockDb as unknown as Parameters<typeof runMatchingForReport>[0],
      "lost",
      "lost-closed"
    );

    expect(summary.evaluatedCount).toBe(0);
    expect(summary.matchesSaved).toBe(0);
    expect(deleteSpy).toHaveBeenCalledWith("lost_report_id", "lost-closed");
  });
});
