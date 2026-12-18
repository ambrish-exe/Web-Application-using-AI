import { NextResponse } from "next/server";
import { checkActiveSession, getSessionContext } from "@/lib/auth/session";
import {
  createServerSupabaseClient,
  createServiceRoleClient,
} from "@/lib/supabase/server";
import { foundReportSchema } from "@/lib/validations/schemas";
import { sanitizeMultilineText, sanitizeText } from "@/lib/utils";
import { runMatchingForReport } from "@/lib/matching/service";

export async function GET() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const { data, error } = await supabase
    .from("found_reports")
    .select("*")
    .eq("is_flagged", false)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ reports: data ?? [] });
}

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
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
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = foundReportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Validation failed",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const payload = {
    user_id: user.id,
    item_name: sanitizeText(parsed.data.item_name),
    category: parsed.data.category,
    description: sanitizeMultilineText(parsed.data.description),
    found_location: sanitizeText(parsed.data.found_location),
    date_found: parsed.data.date_found,
    image_url: parsed.data.image_url || null,
    identifying_details: parsed.data.identifying_details
      ? sanitizeMultilineText(parsed.data.identifying_details)
      : null,
    color: parsed.data.color ? sanitizeText(parsed.data.color) : null,
    brand: parsed.data.brand ? sanitizeText(parsed.data.brand) : null,
    model: parsed.data.model ? sanitizeText(parsed.data.model) : null,
  };

  const { data: created, error } = await supabase
    .from("found_reports")
    .insert(payload)
    .select("*")
    .single();

  if (error || !created) {
    return NextResponse.json(
      { error: error?.message ?? "Failed to create found report" },
      { status: 500 }
    );
  }

  const matchingClient = createServiceRoleClient() ?? supabase;
  const matchingSummary = await runMatchingForReport(
    matchingClient,
    "found",
    created.id
  );

  return NextResponse.json(
    {
      report: created,
      matching: matchingSummary,
    },
    { status: 201 }
  );
}
