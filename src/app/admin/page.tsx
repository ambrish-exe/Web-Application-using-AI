import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { getSessionContext, isAdminOrModerator } from "@/lib/auth/session";
import {
  createServerSupabaseClient,
  createServiceRoleClient,
} from "@/lib/supabase/server";
import type {
  ClaimRequest,
  ContentFlag,
  FoundReport,
  LostReport,
  Profile,
} from "@/types/database";
import { AdminConsole } from "@/components/admin/admin-console";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Admin Dashboard",
};

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getSessionContext();
  if (session.configured && !session.user) {
    redirect("/login?next=/admin");
  }

  if (!session.configured) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <Card className="p-8 text-center text-sm text-zinc-600 dark:text-zinc-300">
          Configure Supabase in <code className="font-mono">.env.local</code>{" "}
          to access the Admin Console.
        </Card>
      </div>
    );
  }

  if (!isAdminOrModerator(session.profile)) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <Card className="p-8 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            Administrator Access Required
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Your account ({session.profile?.role ?? "student"}) does not have
            permission to access administrative tools.
          </p>
          <Link href="/dashboard" className="inline-block">
            <Button variant="outline" size="sm">
              Return to Dashboard
            </Button>
          </Link>
        </Card>
      </div>
    );
  }

  const db = createServiceRoleClient() ?? (await createServerSupabaseClient());
  const [usersRes, lostRes, foundRes, matchesRes, claimsRes, flagsRes] =
    await Promise.all([
      db!.from("profiles").select("*").order("created_at", { ascending: false }).limit(100),
      db!.from("lost_reports").select("*").order("created_at", { ascending: false }).limit(100),
      db!.from("found_reports").select("*").order("created_at", { ascending: false }).limit(100),
      db!.from("potential_matches").select("id", { count: "exact", head: true }),
      db!
        .from("claim_requests")
        .select("*, found_report:found_reports(id, item_name, found_location)")
        .order("created_at", { ascending: false })
        .limit(100),
      db!.from("content_flags").select("*").order("created_at", { ascending: false }).limit(100),
    ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <AdminConsole
        currentUserId={session.user!.id}
        isFullAdmin={session.profile?.role === "admin"}
        initialData={{
          users: (usersRes.data ?? []) as Profile[],
          lostReports: (lostRes.data ?? []) as LostReport[],
          foundReports: (foundRes.data ?? []) as FoundReport[],
          totalMatches: matchesRes.count ?? 0,
          claims: (claimsRes.data ?? []) as ClaimRequest[],
          flags: (flagsRes.data ?? []) as ContentFlag[],
        }}
      />
    </div>
  );
}
