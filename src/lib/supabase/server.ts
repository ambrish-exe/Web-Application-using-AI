import { createServerClient } from "@supabase/ssr";
import { createClient as createSupabaseAdminClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { getSupabasePublicEnv, getSupabaseServiceRoleKey } from "@/lib/env";

export async function createServerSupabaseClient(): Promise<SupabaseClient | null> {
  const env = getSupabasePublicEnv();
  if (!env) return null;

  const cookieStore = await cookies();

  return createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Ignored when called from Server Component rendering context.
        }
      },
    },
  });
}

/**
 * Server-only service-role client used exclusively for cross-user matching updates,
 * system notifications, and authorized admin operations. Never import in client components.
 */
export function createServiceRoleClient(): SupabaseClient | null {
  const env = getSupabasePublicEnv();
  const serviceKey = getSupabaseServiceRoleKey();
  if (!env || !serviceKey) return null;

  return createSupabaseAdminClient(env.url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
