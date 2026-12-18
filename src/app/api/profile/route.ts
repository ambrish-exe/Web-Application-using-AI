import { NextResponse } from "next/server";
import { checkActiveSession, getSessionContext } from "@/lib/auth/session";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { profileUpdateSchema } from "@/lib/validations/schemas";
import { sanitizeText } from "@/lib/utils";

export async function GET() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const session = await getSessionContext();
  if (!session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.profileError) {
    return NextResponse.json(
      { error: "Unable to load profile right now." },
      { status: 500 }
    );
  }

  if (!session.profile) {
    return NextResponse.json({ error: "Profile not found." }, { status: 404 });
  }

  return NextResponse.json({ profile: session.profile });
}

export async function PATCH(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const session = await getSessionContext();
  const gate = checkActiveSession(session);
  if (!gate.ok) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = profileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation failed" },
      { status: 400 }
    );
  }

  const { data: updated, error } = await supabase
    .from("profiles")
    .update({
      full_name: sanitizeText(parsed.data.full_name),
      campus_id: parsed.data.campus_id ? sanitizeText(parsed.data.campus_id) : null,
      department: parsed.data.department ? sanitizeText(parsed.data.department) : null,
      avatar_url: parsed.data.avatar_url || null,
    })
    .eq("id", gate.user.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ profile: updated });
}
