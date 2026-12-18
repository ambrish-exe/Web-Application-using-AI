import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertCircle, UserX } from "lucide-react";
import { getSessionContext } from "@/lib/auth/session";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ClaimRequest, FoundReport, LostReport } from "@/types/database";
import { ProfileClient } from "@/components/profile/profile-client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "My Profile",
};

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const session = await getSessionContext();
  if (session.configured && !session.user) {
    redirect("/login?next=/profile");
  }

  if (!session.configured) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <Card className="p-8 text-center text-sm text-zinc-600 dark:text-zinc-300">
          Supabase is not configured. Add your project credentials in{" "}
          <code className="font-mono">.env.local</code> to manage your profile.
        </Card>
      </div>
    );
  }

  if (session.profileError) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <Card className="p-8 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            Unable to Load Profile
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            We could not retrieve your profile details due to a database error.
            Please refresh or try again shortly.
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

  if (!session.user || !session.profile) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <Card className="p-8 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <UserX className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            Profile Record Not Found
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Your account is signed in, but no profile record was found for it.
            Please contact a campus administrator if this persists.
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

  const supabase = await createServerSupabaseClient();
  const [lostRes, foundRes, claimsRes] = await Promise.all([
    supabase!
      .from("lost_reports")
      .select("*")
      .eq("user_id", session.user.id)
      .order("created_at", { ascending: false }),
    supabase!
      .from("found_reports")
      .select("*")
      .eq("user_id", session.user.id)
      .order("created_at", { ascending: false }),
    supabase!
      .from("claim_requests")
      .select("*, found_report:found_reports(*)")
      .order("created_at", { ascending: false }),
  ]);

  const allClaims = (claimsRes.data ?? []) as ClaimRequest[];
  const myClaims = allClaims.filter((c) => c.claimant_id === session.user!.id);
  const incomingClaims = allClaims.filter(
    (c) => c.claimant_id !== session.user!.id
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <ProfileClient
        profile={session.profile}
        lostReports={(lostRes.data ?? []) as LostReport[]}
        foundReports={(foundRes.data ?? []) as FoundReport[]}
        myClaims={myClaims}
        incomingClaims={incomingClaims}
      />
    </div>
  );
}
