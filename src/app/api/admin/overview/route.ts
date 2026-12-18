import { NextResponse } from "next/server";
import { getSessionContext, isAdminOrModerator } from "@/lib/auth/session";
import { createServerSupabaseClient, createServiceRoleClient } from "@/lib/supabase/server";

export async function GET() {
  const session = await getSessionContext();
  if (!session.configured) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  if (!session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAdminOrModerator(session.profile)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = createServiceRoleClient() ?? (await createServerSupabaseClient());
  if (!db) {
    return NextResponse.json({ error: "Supabase client error" }, { status: 500 });
  }

  const [usersRes, lostRes, foundRes, matchesRes, claimsRes, flagsRes] =
    await Promise.all([
      db.from("profiles").select("*").order("created_at", { ascending: false }).limit(100),
      db.from("lost_reports").select("*").order("created_at", { ascending: false }).limit(100),
      db.from("found_reports").select("*").order("created_at", { ascending: false }).limit(100),
      db.from("potential_matches").select("id", { count: "exact", head: true }),
      db
        .from("claim_requests")
        .select("*, found_report:found_reports(id, item_name, found_location)")
        .order("created_at", { ascending: false })
        .limit(100),
      db.from("content_flags").select("*").order("created_at", { ascending: false }).limit(100),
    ]);

  return NextResponse.json({
    users: usersRes.data ?? [],
    lostReports: lostRes.data ?? [],
    foundReports: foundRes.data ?? [],
    totalMatches: matchesRes.count ?? 0,
    claims: claimsRes.data ?? [],
    flags: flagsRes.data ?? [],
  });
}
