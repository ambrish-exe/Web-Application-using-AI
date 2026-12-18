import type { User } from "@supabase/supabase-js";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";

export interface SessionContext {
  configured: boolean;
  user: User | null;
  profile: Profile | null;
  profileError: string | null;
}

export async function getSessionContext(): Promise<SessionContext> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      configured: false,
      user: null,
      profile: null,
      profileError: null,
    };
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return {
      configured: true,
      user: null,
      profile: null,
      profileError: null,
    };
  }

  const { data: profile, error: profileErr } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (profileErr) {
    console.error("[session] Failed to load user profile:", profileErr.message);
  }

  return {
    configured: true,
    user,
    profile: (profile as Profile | null) ?? null,
    profileError: profileErr ? "Unable to load your profile right now." : null,
  };
}

export function checkActiveSession(
  session: SessionContext
):
  | { ok: true; user: User; profile: Profile }
  | { ok: false; status: 401 | 403 | 500; error: string } {
  if (!session.user) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }
  if (session.profileError) {
    return {
      ok: false,
      status: 500,
      error: "Unable to verify account status right now. Please try again later.",
    };
  }
  if (!session.profile) {
    return {
      ok: false,
      status: 403,
      error: "Your account profile is missing or unavailable.",
    };
  }
  if (!session.profile.is_active) {
    return {
      ok: false,
      status: 403,
      error:
        "Your account is inactive or suspended and cannot perform this action.",
    };
  }
  return { ok: true, user: session.user, profile: session.profile };
}

export function isAdminOrModerator(profile: Profile | null | undefined): boolean {
  return Boolean(
    profile &&
      profile.is_active &&
      (profile.role === "admin" || profile.role === "moderator")
  );
}
