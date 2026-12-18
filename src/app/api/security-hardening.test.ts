import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockGetSessionContext,
  mockCreateServerClient,
  mockCreateServiceRoleClient,
} = vi.hoisted(() => ({
  mockGetSessionContext: vi.fn(),
  mockCreateServerClient: vi.fn(),
  mockCreateServiceRoleClient: vi.fn(),
}));

vi.mock("@/lib/auth/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth/session")>();
  return {
    ...actual,
    getSessionContext: mockGetSessionContext,
  };
});

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: mockCreateServerClient,
  createServiceRoleClient: mockCreateServiceRoleClient,
}));

import { POST as uploadPost } from "@/app/api/upload/route";
import { PATCH as adminUserPatch } from "@/app/api/admin/users/[id]/route";
import { PATCH as claimDecisionPatch } from "@/app/api/claims/[id]/route";
import { POST as lostPost } from "@/app/api/reports/lost/route";
import { POST as foundPost } from "@/app/api/reports/found/route";
import { POST as claimsPost } from "@/app/api/claims/route";
import { POST as flagsPost } from "@/app/api/flags/route";
import { GET as profileGet, PATCH as profilePatch } from "@/app/api/profile/route";

describe("Security Hardening Route Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("POST /api/upload", () => {
    it("blocks suspended users (is_active = false) with 403", async () => {
      mockCreateServerClient.mockResolvedValue({ storage: {} });
      mockGetSessionContext.mockResolvedValue({
        configured: true,
        user: { id: "user-1" },
        profile: { id: "user-1", role: "student", is_active: false },
      });

      const form = new FormData();
      form.append(
        "file",
        new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], "ok.jpg", {
          type: "image/jpeg",
        })
      );

      const res = await uploadPost(
        new Request("http://localhost:3000/api/upload", {
          method: "POST",
          body: form,
        })
      );

      expect(res.status).toBe(403);
    });

    it("rejects spoofed file signatures even when declared MIME type is image/png", async () => {
      const storageUpload = vi.fn();
      mockCreateServerClient.mockResolvedValue({
        storage: { from: () => ({ upload: storageUpload }) },
      });
      mockGetSessionContext.mockResolvedValue({
        configured: true,
        user: { id: "user-1" },
        profile: { id: "user-1", role: "student", is_active: true },
      });

      const form = new FormData();
      form.append(
        "file",
        new File([new TextEncoder().encode("<html>bad</html>")], "fake.png", {
          type: "image/png",
        })
      );

      const res = await uploadPost(
        new Request("http://localhost:3000/api/upload", {
          method: "POST",
          body: form,
        })
      );

      expect(res.status).toBe(400);
      expect(storageUpload).not.toHaveBeenCalled();
    });
  });

  describe("PATCH /api/admin/users/[id]", () => {
    it("blocks an admin from demoting their own admin role", async () => {
      mockGetSessionContext.mockResolvedValue({
        configured: true,
        user: { id: "admin-1" },
        profile: { id: "admin-1", role: "admin", is_active: true },
      });

      const res = await adminUserPatch(
        new Request("http://localhost:3000/api/admin/users/admin-1", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role: "student" }),
        }),
        { params: Promise.resolve({ id: "admin-1" }) }
      );

      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.error).toMatch(/demote|modify/i);
    });

    it("allows an admin to update another user's role", async () => {
      mockGetSessionContext.mockResolvedValue({
        configured: true,
        user: { id: "admin-1" },
        profile: { id: "admin-1", role: "admin", is_active: true },
      });
      mockCreateServiceRoleClient.mockReturnValue({
        from: () => ({
          update: () => ({
            eq: () => ({
              select: () => ({
                single: async () => ({
                  data: { id: "user-2", role: "moderator", is_active: true },
                  error: null,
                }),
              }),
            }),
          }),
        }),
      });

      const res = await adminUserPatch(
        new Request("http://localhost:3000/api/admin/users/user-2", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role: "moderator" }),
        }),
        { params: Promise.resolve({ id: "user-2" }) }
      );

      expect(res.status).toBe(200);
    });
  });

  describe("PATCH /api/claims/[id]", () => {
    it("prevents an admin from approving their own claim", async () => {
      mockCreateServerClient.mockResolvedValue({});
      mockGetSessionContext.mockResolvedValue({
        configured: true,
        user: { id: "admin-1" },
        profile: { id: "admin-1", role: "admin", is_active: true },
      });
      mockCreateServiceRoleClient.mockReturnValue({
        from: () => ({
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: {
                  id: "claim-1",
                  claimant_id: "admin-1",
                  found_report_id: "found-1",
                  status: "pending",
                  found_report: {
                    id: "found-1",
                    user_id: "finder-1",
                    item_name: "Black Bottle",
                  },
                },
                error: null,
              }),
            }),
          }),
        }),
      });

      const res = await claimDecisionPatch(
        new Request("http://localhost:3000/api/claims/claim-1", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "approved" }),
        }),
        { params: Promise.resolve({ id: "claim-1" }) }
      );

      expect(res.status).toBe(403);
    });

    it("blocks an admin with a pending competing claim on the same found report from reviewing another claim", async () => {
      mockCreateServerClient.mockResolvedValue({});
      mockGetSessionContext.mockResolvedValue({
        configured: true,
        user: { id: "admin-1" },
        profile: { id: "admin-1", role: "admin", is_active: true },
      });

      let selectCall = 0;
      mockCreateServiceRoleClient.mockReturnValue({
        from: () => ({
          select: () => {
            selectCall += 1;
            if (selectCall === 1) {
              return {
                eq: () => ({
                  maybeSingle: async () => ({
                    data: {
                      id: "claim-other",
                      claimant_id: "student-2",
                      found_report_id: "found-1",
                      status: "pending",
                      found_report: {
                        id: "found-1",
                        user_id: "finder-1",
                        item_name: "Black Bottle",
                      },
                    },
                    error: null,
                  }),
                }),
              };
            }
            return {
              eq: () => ({
                eq: () => ({
                  eq: () => ({
                    maybeSingle: async () => ({
                      data: { id: "claim-admin-competing" },
                      error: null,
                    }),
                  }),
                }),
              }),
            };
          },
        }),
      });

      const res = await claimDecisionPatch(
        new Request("http://localhost:3000/api/claims/claim-other", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "rejected" }),
        }),
        { params: Promise.resolve({ id: "claim-other" }) }
      );

      expect(res.status).toBe(403);
    });

    it("approves a valid claim and safely auto-rejects competing claims excluding reviewer", async () => {
      mockCreateServerClient.mockResolvedValue({});
      mockGetSessionContext.mockResolvedValue({
        configured: true,
        user: { id: "finder-1" },
        profile: { id: "finder-1", role: "student", is_active: true },
      });

      const neqCalls: Array<[string, string]> = [];
      const notifications: Array<Record<string, unknown>> = [];
      let claimSelectCount = 0;
      let claimUpdateCount = 0;

      mockCreateServiceRoleClient.mockReturnValue({
        from: (table: string) => {
          if (table === "claim_requests") {
            return {
              select: () => {
                claimSelectCount += 1;
                if (claimSelectCount === 1) {
                  return {
                    eq: () => ({
                      maybeSingle: async () => ({
                        data: {
                          id: "claim-winner",
                          claimant_id: "student-1",
                          found_report_id: "found-1",
                          lost_report_id: "lost-1",
                          match_id: "match-1",
                          status: "pending",
                          found_report: {
                            id: "found-1",
                            user_id: "finder-1",
                            item_name: "Black Bottle",
                          },
                        },
                        error: null,
                      }),
                    }),
                  };
                }
                return {
                  eq: () => ({
                    eq: () => ({
                      eq: () => ({
                        maybeSingle: async () => ({ data: null, error: null }),
                      }),
                    }),
                  }),
                };
              },
              update: () => {
                claimUpdateCount += 1;
                if (claimUpdateCount === 1) {
                  return {
                    eq: () => ({
                      select: () => ({
                        single: async () => ({
                          data: { id: "claim-winner", status: "approved" },
                          error: null,
                        }),
                      }),
                    }),
                  };
                }
                return {
                  eq: () => ({
                    eq: () => ({
                      neq: (col: string, val: string) => {
                        neqCalls.push([col, val]);
                        return {
                          neq: (col2: string, val2: string) => {
                            neqCalls.push([col2, val2]);
                            return {
                              select: async () => ({
                                data: [
                                  {
                                    id: "claim-loser",
                                    claimant_id: "student-2",
                                  },
                                ],
                                error: null,
                              }),
                            };
                          },
                        };
                      },
                    }),
                  }),
                };
              },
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

          return {
            update: () => ({
              eq: async () => ({ error: null }),
            }),
          };
        },
      });

      const res = await claimDecisionPatch(
        new Request("http://localhost:3000/api/claims/claim-winner", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "approved", reviewer_note: "Verified" }),
        }),
        { params: Promise.resolve({ id: "claim-winner" }) }
      );

      expect(res.status).toBe(200);
      expect(neqCalls).toContainEqual(["claimant_id", "finder-1"]);
      expect(notifications).toHaveLength(2);
    });
  });

  describe("Suspended user & profile error handling across write APIs", () => {
    const suspendedSession = {
      configured: true,
      user: { id: "suspended-1" },
      profile: { id: "suspended-1", role: "student", is_active: false },
      profileError: null,
    };

    it("returns 403 for suspended users across lost, found, claims, flags, and profile PATCH", async () => {
      mockCreateServerClient.mockResolvedValue({});
      mockGetSessionContext.mockResolvedValue(suspendedSession);

      const postReq = (url: string) =>
        new Request(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        });

      const patchReq = new Request("http://localhost:3000/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: "Test User" }),
      });

      const results = await Promise.all([
        lostPost(postReq("http://localhost:3000/api/reports/lost")),
        foundPost(postReq("http://localhost:3000/api/reports/found")),
        claimsPost(postReq("http://localhost:3000/api/claims")),
        flagsPost(postReq("http://localhost:3000/api/flags")),
        profilePatch(patchReq),
      ]);

      for (const res of results) {
        expect(res.status).toBe(403);
      }
    });

    it("returns 500 when profile lookup fails and 404 on GET /api/profile when profile is missing", async () => {
      mockCreateServerClient.mockResolvedValue({});

      mockGetSessionContext.mockResolvedValue({
        configured: true,
        user: { id: "user-1" },
        profile: null,
        profileError: "Unable to load your profile right now.",
      });

      const errLost = await lostPost(
        new Request("http://localhost:3000/api/reports/lost", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        })
      );
      expect(errLost.status).toBe(500);

      const errProfileGet = await profileGet();
      expect(errProfileGet.status).toBe(500);

      mockGetSessionContext.mockResolvedValue({
        configured: true,
        user: { id: "user-1" },
        profile: null,
        profileError: null,
      });

      const missingProfileGet = await profileGet();
      expect(missingProfileGet.status).toBe(404);
    });
  });
});
