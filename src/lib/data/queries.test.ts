import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockServerClient, mockServiceRoleClient } = vi.hoisted(() => ({
  mockServerClient: vi.fn(),
  mockServiceRoleClient: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: mockServerClient,
  createServiceRoleClient: mockServiceRoleClient,
}));

import { getRecentReports } from "@/lib/data/queries";

function createReportQueryClient(fromSpy?: (table: string) => unknown) {
  return {
    from(table: string) {
      if (fromSpy) fromSpy(table);
      if (table === "lost_reports") {
        return {
          select: () => ({
            eq: () => ({
              order: () => ({
                limit: async () => ({
                  data: [
                    {
                      id: "lost-1",
                      user_id: "user-1",
                      item_name: "Black Water Bottle",
                      category: "Bottles & Drinkware",
                      description: "Matte black bottle near library",
                      last_seen_location: "Main Campus Library",
                      date_lost: "2026-12-16",
                      image_url: null,
                      identifying_details: null,
                      color: "Black",
                      brand: "Nike",
                      model: null,
                      status: "active",
                      is_flagged: false,
                      created_at: "2026-12-16T10:00:00Z",
                      updated_at: "2026-12-16T10:00:00Z",
                    },
                  ],
                  error: null,
                }),
              }),
            }),
          }),
        };
      }
      if (table === "found_reports") {
        return {
          select: () => ({
            eq: () => ({
              order: () => ({
                limit: async () => ({ data: [], error: null }),
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table query on anon/user client: ${table}`);
    },
  };
}

describe("public_profiles server-only hydration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("uses service-role client to hydrate reporter names and avatars", async () => {
    const userClientTables: string[] = [];
    mockServerClient.mockResolvedValue(
      createReportQueryClient((t) => userClientTables.push(t))
    );

    mockServiceRoleClient.mockReturnValue({
      from: (table: string) => {
        expect(table).toBe("public_profiles");
        return {
          select: () => ({
            in: async () => ({
              data: [
                {
                  id: "user-1",
                  full_name: "Alex Rivera",
                  avatar_url: "https://example.com/avatar.png",
                },
              ],
              error: null,
            }),
          }),
        };
      },
    });

    const result = await getRecentReports(6);
    expect(result.configured).toBe(true);
    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.reporter).toEqual({
      id: "user-1",
      full_name: "Alex Rivera",
      avatar_url: "https://example.com/avatar.png",
    });
    expect(userClientTables).not.toContain("public_profiles");
  });

  it("does not fall back to user/anon client when service-role client is unavailable", async () => {
    const userClientTables: string[] = [];
    mockServerClient.mockResolvedValue(
      createReportQueryClient((t) => userClientTables.push(t))
    );
    mockServiceRoleClient.mockReturnValue(null);

    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await getRecentReports(6);
    errSpy.mockRestore();

    expect(result.configured).toBe(true);
    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.reporter).toBeNull();
    expect(userClientTables).not.toContain("public_profiles");
  });
});
