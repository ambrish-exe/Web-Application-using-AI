import {
  createServerSupabaseClient,
  createServiceRoleClient,
} from "@/lib/supabase/server";
import { toUnifiedFound, toUnifiedLost } from "@/lib/data/mappers";
import type {
  ClaimRequest,
  FoundReport,
  LostReport,
  PlatformStats,
  PotentialMatch,
  PublicProfile,
  UnifiedReport,
} from "@/types/database";

export { toUnifiedFound, toUnifiedLost };

async function fetchPublicProfileMap(
  userIds: string[]
): Promise<Map<string, PublicProfile>> {
  const map = new Map<string, PublicProfile>();
  if (userIds.length === 0) return map;

  if (typeof window !== "undefined") {
    throw new Error("fetchPublicProfileMap must only run on the server.");
  }

  const serviceClient = createServiceRoleClient();
  if (!serviceClient) {
    console.error(
      "[public_profiles] Configuration error: SUPABASE_SERVICE_ROLE_KEY is missing or invalid. Reporter profiles cannot be loaded without service_role."
    );
    return map;
  }

  const uniqueIds = Array.from(new Set(userIds));
  const { data, error } = await serviceClient
    .from("public_profiles")
    .select("id, full_name, avatar_url")
    .in("id", uniqueIds);

  if (error) {
    console.error("[public_profiles] Failed to load public profiles:", error.message);
    return map;
  }

  for (const row of (data ?? []) as PublicProfile[]) {
    map.set(row.id, row);
  }
  return map;
}

export async function getPlatformStats(): Promise<PlatformStats> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      totalLost: 0,
      totalFound: 0,
      totalMatches: 0,
      recoveredItems: 0,
      configured: false,
    };
  }

  const [lostRes, foundRes, matchesRes, claimedLostRes, claimedFoundRes] =
    await Promise.all([
      supabase
        .from("lost_reports")
        .select("id", { count: "exact", head: true })
        .eq("is_flagged", false),
      supabase
        .from("found_reports")
        .select("id", { count: "exact", head: true })
        .eq("is_flagged", false),
      supabase
        .from("potential_matches")
        .select("id", { count: "exact", head: true })
        .neq("status", "dismissed"),
      supabase
        .from("lost_reports")
        .select("id", { count: "exact", head: true })
        .eq("status", "claimed"),
      supabase
        .from("found_reports")
        .select("id", { count: "exact", head: true })
        .eq("status", "claimed"),
    ]);

  return {
    totalLost: lostRes.count ?? 0,
    totalFound: foundRes.count ?? 0,
    totalMatches: matchesRes.count ?? 0,
    recoveredItems: (claimedLostRes.count ?? 0) + (claimedFoundRes.count ?? 0),
    configured: true,
  };
}

export async function getRecentReports(limit = 6): Promise<{
  configured: boolean;
  items: UnifiedReport[];
}> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { configured: false, items: [] };

  const [lostRes, foundRes] = await Promise.all([
    supabase
      .from("lost_reports")
      .select("*")
      .eq("is_flagged", false)
      .order("created_at", { ascending: false })
      .limit(limit),
    supabase
      .from("found_reports")
      .select("*")
      .eq("is_flagged", false)
      .order("created_at", { ascending: false })
      .limit(limit),
  ]);

  const lost = (lostRes.data ?? []) as LostReport[];
  const found = (foundRes.data ?? []) as FoundReport[];
  const profileMap = await fetchPublicProfileMap([
    ...lost.map((l) => l.user_id),
    ...found.map((f) => f.user_id),
  ]);

  const unified = [
    ...lost.map((l) =>
      toUnifiedLost({ ...l, reporter: profileMap.get(l.user_id) ?? null })
    ),
    ...found.map((f) =>
      toUnifiedFound({ ...f, reporter: profileMap.get(f.user_id) ?? null })
    ),
  ]
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )
    .slice(0, limit);

  return { configured: true, items: unified };
}

export interface BrowseFilters {
  q?: string;
  type?: "all" | "lost" | "found";
  category?: string;
  location?: string;
  dateFrom?: string;
  dateTo?: string;
  sort?: "newest" | "oldest";
}

export async function getBrowseReports(filters: BrowseFilters = {}): Promise<{
  configured: boolean;
  items: UnifiedReport[];
}> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { configured: false, items: [] };

  const typeFilter = filters.type ?? "all";
  const sortAsc = filters.sort === "oldest";

  const queries: Array<Promise<UnifiedReport[]>> = [];

  if (typeFilter === "all" || typeFilter === "lost") {
    queries.push(
      (async () => {
        let query = supabase
          .from("lost_reports")
          .select("*")
          .eq("is_flagged", false)
          .order("created_at", { ascending: sortAsc });

        if (filters.category && filters.category !== "all") {
          query = query.eq("category", filters.category);
        }
        if (filters.location) {
          query = query.ilike("last_seen_location", `%${filters.location}%`);
        }
        if (filters.dateFrom) {
          query = query.gte("date_lost", filters.dateFrom);
        }
        if (filters.dateTo) {
          query = query.lte("date_lost", filters.dateTo);
        }

        const { data } = await query.limit(100);
        return ((data ?? []) as LostReport[]).map(toUnifiedLost);
      })()
    );
  }

  if (typeFilter === "all" || typeFilter === "found") {
    queries.push(
      (async () => {
        let query = supabase
          .from("found_reports")
          .select("*")
          .eq("is_flagged", false)
          .order("created_at", { ascending: sortAsc });

        if (filters.category && filters.category !== "all") {
          query = query.eq("category", filters.category);
        }
        if (filters.location) {
          query = query.ilike("found_location", `%${filters.location}%`);
        }
        if (filters.dateFrom) {
          query = query.gte("date_found", filters.dateFrom);
        }
        if (filters.dateTo) {
          query = query.lte("date_found", filters.dateTo);
        }

        const { data } = await query.limit(100);
        return ((data ?? []) as FoundReport[]).map(toUnifiedFound);
      })()
    );
  }

  const results = (await Promise.all(queries)).flat();
  const q = filters.q?.trim().toLowerCase();

  const filtered = q
    ? results.filter((item) =>
        `${item.item_name} ${item.description} ${item.location} ${
          item.color ?? ""
        } ${item.brand ?? ""} ${item.model ?? ""}`
          .toLowerCase()
          .includes(q)
      )
    : results;

  const profileMap = await fetchPublicProfileMap(filtered.map((i) => i.user_id));

  const hydrated = filtered
    .map((item) => ({
      ...item,
      reporter: profileMap.get(item.user_id) ?? null,
    }))
    .sort((a, b) => {
      const diff =
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      return sortAsc ? -diff : diff;
    });

  return { configured: true, items: hydrated };
}

export async function getPotentialMatches(options?: {
  confidence?: "all" | "high" | "medium" | "low";
  limit?: number;
  userId?: string;
}): Promise<{ configured: boolean; matches: PotentialMatch[] }> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { configured: false, matches: [] };

  let query = supabase
    .from("potential_matches")
    .select(
      `
      *,
      lost_report:lost_reports(*),
      found_report:found_reports(*)
    `
    )
    .neq("status", "dismissed")
    .order("similarity_score", { ascending: false });

  if (options?.confidence && options.confidence !== "all") {
    query = query.eq("confidence_level", options.confidence);
  }
  if (options?.limit) {
    query = query.limit(options.limit);
  }

  const { data } = await query;
  const rows = ((data ?? []) as PotentialMatch[]).filter(
    (m) =>
      m.lost_report &&
      m.found_report &&
      !m.lost_report.is_flagged &&
      !m.found_report.is_flagged
  );

  const filtered = options?.userId
    ? rows.filter(
        (m) =>
          m.lost_report?.user_id === options.userId ||
          m.found_report?.user_id === options.userId
      )
    : rows;

  const userIds = filtered.flatMap((m) => [
    m.lost_report?.user_id ?? "",
    m.found_report?.user_id ?? "",
  ]).filter(Boolean);
  const profileMap = await fetchPublicProfileMap(userIds);

  const hydrated = filtered.map((m) => ({
    ...m,
    lost_report: m.lost_report
      ? {
          ...m.lost_report,
          reporter: profileMap.get(m.lost_report.user_id) ?? null,
        }
      : null,
    found_report: m.found_report
      ? {
          ...m.found_report,
          reporter: profileMap.get(m.found_report.user_id) ?? null,
        }
      : null,
  }));

  return { configured: true, matches: hydrated };
}

export async function getReportDetail(
  type: "lost" | "found",
  id: string
): Promise<{
  configured: boolean;
  item: UnifiedReport | null;
  matches: PotentialMatch[];
  claims: ClaimRequest[];
}> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { configured: false, item: null, matches: [], claims: [] };
  }

  const table = type === "lost" ? "lost_reports" : "found_reports";
  const { data: report } = await supabase
    .from(table)
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!report) {
    return { configured: true, item: null, matches: [], claims: [] };
  }

  const profileMap = await fetchPublicProfileMap([report.user_id]);
  const unified =
    type === "lost"
      ? toUnifiedLost({
          ...(report as LostReport),
          reporter: profileMap.get(report.user_id) ?? null,
        })
      : toUnifiedFound({
          ...(report as FoundReport),
          reporter: profileMap.get(report.user_id) ?? null,
        });

  const matchCol = type === "lost" ? "lost_report_id" : "found_report_id";
  const { data: matchRows } = await supabase
    .from("potential_matches")
    .select(
      `
      *,
      lost_report:lost_reports(*),
      found_report:found_reports(*)
    `
    )
    .eq(matchCol, id)
    .neq("status", "dismissed")
    .order("similarity_score", { ascending: false });

  let claims: ClaimRequest[] = [];
  if (type === "found") {
    const { data: claimRows } = await supabase
      .from("claim_requests")
      .select("*")
      .eq("found_report_id", id)
      .order("created_at", { ascending: false });

    const claimUserIds = ((claimRows ?? []) as ClaimRequest[]).map(
      (c) => c.claimant_id
    );
    const claimProfileMap = await fetchPublicProfileMap(claimUserIds);
    claims = ((claimRows ?? []) as ClaimRequest[]).map((c) => ({
      ...c,
      claimant: claimProfileMap.get(c.claimant_id) ?? null,
    }));
  }

  return {
    configured: true,
    item: unified,
    matches: (matchRows ?? []) as PotentialMatch[],
    claims,
  };
}
