import { NextResponse } from "next/server";
import { getSessionContext, isAdminOrModerator } from "@/lib/auth/session";
import {
  createServerSupabaseClient,
  createServiceRoleClient,
} from "@/lib/supabase/server";
import { getPotentialMatches } from "@/lib/data/queries";
import { runMatchingForReport } from "@/lib/matching/service";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const confidence = (searchParams.get("confidence") ?? "all") as
    | "all"
    | "high"
    | "medium"
    | "low";

  const data = await getPotentialMatches({ confidence });
  if (!data.configured) {
    return NextResponse.json(
      { error: "Supabase is not configured.", matches: [] },
      { status: 503 }
    );
  }
  return NextResponse.json({ matches: data.matches });
}

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const session = await getSessionContext();
  if (!session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { reportType?: "lost" | "found"; reportId?: string } = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const adminClient = createServiceRoleClient() ?? supabase;

  if (body.reportType && body.reportId) {
    const table = body.reportType === "lost" ? "lost_reports" : "found_reports";
    const { data: report } = await supabase
      .from(table)
      .select("user_id")
      .eq("id", body.reportId)
      .maybeSingle();

    if (!report) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }
    if (
      report.user_id !== session.user.id &&
      !isAdminOrModerator(session.profile)
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const summary = await runMatchingForReport(
      adminClient,
      body.reportType,
      body.reportId
    );
    return NextResponse.json({ summary });
  }

  // Full campus re-scan restricted to admins
  if (!isAdminOrModerator(session.profile)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { data: lostReports } = await adminClient
    .from("lost_reports")
    .select("id")
    .in("status", ["active", "matched"])
    .eq("is_flagged", false);

  let totalMatchesSaved = 0;
  for (const r of lostReports ?? []) {
    const res = await runMatchingForReport(adminClient, "lost", r.id);
    totalMatchesSaved += res.matchesSaved;
  }

  return NextResponse.json({
    rescannedReports: (lostReports ?? []).length,
    totalMatchesSaved,
  });
}
