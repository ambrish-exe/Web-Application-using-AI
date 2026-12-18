import { NextResponse } from "next/server";
import { checkActiveSession, getSessionContext } from "@/lib/auth/session";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { contentFlagSchema } from "@/lib/validations/schemas";
import { sanitizeMultilineText, sanitizeText } from "@/lib/utils";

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

  const parsed = contentFlagSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid flag submission" },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("content_flags")
    .insert({
      reporter_id: user.id,
      report_type: parsed.data.report_type,
      report_id: parsed.data.report_id,
      reason: sanitizeText(parsed.data.reason),
      details: parsed.data.details
        ? sanitizeMultilineText(parsed.data.details)
        : null,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ flag: data }, { status: 201 });
}
