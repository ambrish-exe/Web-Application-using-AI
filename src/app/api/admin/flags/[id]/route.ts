import { NextResponse } from "next/server";
import { getSessionContext, isAdminOrModerator } from "@/lib/auth/session";
import { createServerSupabaseClient, createServiceRoleClient } from "@/lib/supabase/server";
import { adminFlagUpdateSchema } from "@/lib/validations/schemas";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = adminFlagUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid flag update" },
      { status: 400 }
    );
  }

  const db = createServiceRoleClient() ?? (await createServerSupabaseClient());
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 500 });
  }

  const { data: flag, error } = await db
    .from("content_flags")
    .update({
      status: parsed.data.status,
      reviewed_by: session.user.id,
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error || !flag) {
    return NextResponse.json(
      { error: error?.message ?? "Flag not found" },
      { status: 404 }
    );
  }

  if (typeof parsed.data.hide_report === "boolean") {
    const table = flag.report_type === "lost" ? "lost_reports" : "found_reports";
    await db
      .from(table)
      .update({ is_flagged: parsed.data.hide_report })
      .eq("id", flag.report_id);
  }

  return NextResponse.json({ flag });
}
