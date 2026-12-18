import { NextResponse } from "next/server";
import { getSessionContext, isAdminOrModerator } from "@/lib/auth/session";
import { createServerSupabaseClient, createServiceRoleClient } from "@/lib/supabase/server";
import { adminUserUpdateSchema } from "@/lib/validations/schemas";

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
  if (!isAdminOrModerator(session.profile) || session.profile?.role !== "admin") {
    return NextResponse.json(
      { error: "Only administrators can modify user roles or account status." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = adminUserUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid user update" },
      { status: 400 }
    );
  }

  if (id === session.user.id) {
    if (parsed.data.is_active === false) {
      return NextResponse.json(
        { error: "You cannot deactivate your own admin account." },
        { status: 400 }
      );
    }
    if (
      parsed.data.role !== undefined &&
      parsed.data.role !== session.profile?.role
    ) {
      return NextResponse.json(
        { error: "You cannot modify or demote your own administrator role." },
        { status: 400 }
      );
    }
  }

  const db = createServiceRoleClient() ?? (await createServerSupabaseClient());
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 500 });
  }

  const { data, error } = await db
    .from("profiles")
    .update(parsed.data)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ user: data });
}
