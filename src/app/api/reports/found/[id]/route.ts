import { NextResponse } from "next/server";
import { getSessionContext, isAdminOrModerator } from "@/lib/auth/session";
import {
  createServerSupabaseClient,
  createServiceRoleClient,
} from "@/lib/supabase/server";
import { reportStatusUpdateSchema } from "@/lib/validations/schemas";
import { sanitizeMultilineText, sanitizeText } from "@/lib/utils";
import { runMatchingForReport } from "@/lib/matching/service";
import { createNotification } from "@/lib/notifications/service";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: Request, context: RouteContext) {
  const { id } = await context.params;
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const { data, error } = await supabase
    .from("found_reports")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Report not found" }, { status: 404 });
  return NextResponse.json({ report: data });
}

export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const session = await getSessionContext();
  if (!session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: existing } = await supabase
    .from("found_reports")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Report not found" }, { status: 404 });
  }

  const isOwner = existing.user_id === session.user.id;
  const isAdmin = isAdminOrModerator(session.profile);
  if (!isOwner && !isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = reportStatusUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid update data" },
      { status: 400 }
    );
  }

  const updateFields: Record<string, unknown> = {};
  if (parsed.data.status) updateFields.status = parsed.data.status;
  if (parsed.data.item_name) updateFields.item_name = sanitizeText(parsed.data.item_name);
  if (parsed.data.category) updateFields.category = parsed.data.category;
  if (parsed.data.description) updateFields.description = sanitizeMultilineText(parsed.data.description);
  if (parsed.data.location) updateFields.found_location = sanitizeText(parsed.data.location);
  if (parsed.data.report_date) updateFields.date_found = parsed.data.report_date;
  if (parsed.data.identifying_details !== undefined) {
    updateFields.identifying_details = parsed.data.identifying_details
      ? sanitizeMultilineText(parsed.data.identifying_details)
      : null;
  }
  if (parsed.data.color !== undefined) {
    updateFields.color = parsed.data.color ? sanitizeText(parsed.data.color) : null;
  }
  if (parsed.data.brand !== undefined) {
    updateFields.brand = parsed.data.brand ? sanitizeText(parsed.data.brand) : null;
  }
  if (parsed.data.model !== undefined) {
    updateFields.model = parsed.data.model ? sanitizeText(parsed.data.model) : null;
  }
  if (parsed.data.image_url !== undefined) {
    updateFields.image_url = parsed.data.image_url || null;
  }

  const { data: updated, error } = await supabase
    .from("found_reports")
    .update(updateFields)
    .eq("id", id)
    .select("*")
    .single();

  if (error || !updated) {
    return NextResponse.json(
      { error: error?.message ?? "Update failed" },
      { status: 500 }
    );
  }

  const adminClient = createServiceRoleClient() ?? supabase;
  const matching = await runMatchingForReport(adminClient, "found", id);

  if (parsed.data.status && parsed.data.status !== existing.status) {
    await createNotification(adminClient, {
      userId: existing.user_id,
      type: "report_updated",
      title: "Found report status updated",
      message: `Your found report "${updated.item_name}" is now marked as ${updated.status}.`,
      link: `/items/found/${id}`,
    });
  }

  return NextResponse.json({ report: updated, matching });
}

export async function DELETE(_req: Request, context: RouteContext) {
  const { id } = await context.params;
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const session = await getSessionContext();
  if (!session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: existing } = await supabase
    .from("found_reports")
    .select("user_id")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Report not found" }, { status: 404 });
  }

  if (existing.user_id !== session.user.id && !isAdminOrModerator(session.profile)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { error } = await supabase.from("found_reports").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ deleted: true });
}
