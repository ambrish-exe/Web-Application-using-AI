import { NextResponse } from "next/server";
import { checkActiveSession, getSessionContext } from "@/lib/auth/session";
import {
  createServerSupabaseClient,
  createServiceRoleClient,
} from "@/lib/supabase/server";
import { claimCreateSchema } from "@/lib/validations/schemas";
import { sanitizeMultilineText } from "@/lib/utils";
import { createNotification } from "@/lib/notifications/service";

export async function GET() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const session = await getSessionContext();
  const gate = checkActiveSession(session);
  if (!gate.ok) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }

  const { data, error } = await supabase
    .from("claim_requests")
    .select(
      `
      *,
      found_report:found_reports(*),
      lost_report:lost_reports(*)
    `
    )
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ claims: data ?? [] });
}

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const session = await getSessionContext();
  const gate = checkActiveSession(session);
  if (!gate.ok) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }
  const user = gate.user;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = claimCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation failed" },
      { status: 400 }
    );
  }

  const { data: foundReport } = await supabase
    .from("found_reports")
    .select("id, user_id, item_name, status")
    .eq("id", parsed.data.found_report_id)
    .maybeSingle();

  if (!foundReport) {
    return NextResponse.json(
      { error: "Found report not found" },
      { status: 404 }
    );
  }

  if (foundReport.user_id === user.id) {
    return NextResponse.json(
      { error: "You cannot submit a claim on a found report you posted." },
      { status: 400 }
    );
  }

  if (!["active", "matched"].includes(foundReport.status)) {
    return NextResponse.json(
      { error: "This item is no longer open for claims." },
      { status: 400 }
    );
  }

  const { data: created, error } = await supabase
    .from("claim_requests")
    .insert({
      found_report_id: parsed.data.found_report_id,
      lost_report_id: parsed.data.lost_report_id || null,
      match_id: parsed.data.match_id || null,
      claimant_id: user.id,
      identifying_proof: sanitizeMultilineText(parsed.data.identifying_proof),
      additional_notes: parsed.data.additional_notes
        ? sanitizeMultilineText(parsed.data.additional_notes)
        : null,
    })
    .select("*")
    .single();

  if (error) {
    const isDuplicate = error.code === "23505";
    return NextResponse.json(
      {
        error: isDuplicate
          ? "You already have a pending claim request for this item."
          : error.message,
      },
      { status: isDuplicate ? 409 : 500 }
    );
  }

  const notifyClient = createServiceRoleClient() ?? supabase;
  await createNotification(notifyClient, {
    userId: foundReport.user_id,
    type: "claim_received",
    title: "New claim request received",
    message: `Someone submitted identifying proof to claim "${foundReport.item_name}". Review it securely in your item details or dashboard.`,
    link: `/items/found/${foundReport.id}`,
    metadata: {
      claim_id: created.id,
      found_report_id: foundReport.id,
    },
  });

  return NextResponse.json({ claim: created }, { status: 201 });
}
