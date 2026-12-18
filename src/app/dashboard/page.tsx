import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Compass,
  FileSearch,
  PackageCheck,
  PlusCircle,
  Sparkles,
} from "lucide-react";
import { getSessionContext } from "@/lib/auth/session";
import {
  getPlatformStats,
  getPotentialMatches,
  getRecentReports,
  toUnifiedFound,
  toUnifiedLost,
} from "@/lib/data/queries";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { FoundReport, LostReport } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ItemCard } from "@/components/items/item-card";
import { MatchCard } from "@/components/matches/match-card";

export const metadata: Metadata = {
  title: "Dashboard",
};

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getSessionContext();
  if (session.configured && !session.user) {
    redirect("/login?next=/dashboard");
  }

  const supabase = await createServerSupabaseClient();
  const [stats, recentReports, recentMatches] = await Promise.all([
    getPlatformStats(),
    getRecentReports(4),
    getPotentialMatches({ limit: 3 }),
  ]);

  let myActiveReportsCount = 0;
  let myReports: ReturnType<typeof toUnifiedLost>[] = [];

  if (supabase && session.user) {
    const [myLostRes, myFoundRes] = await Promise.all([
      supabase
        .from("lost_reports")
        .select("*")
        .eq("user_id", session.user.id)
        .order("created_at", { ascending: false })
        .limit(6),
      supabase
        .from("found_reports")
        .select("*")
        .eq("user_id", session.user.id)
        .order("created_at", { ascending: false })
        .limit(6),
    ]);

    const myLost = (myLostRes.data ?? []) as LostReport[];
    const myFound = (myFoundRes.data ?? []) as FoundReport[];
    const activeItems = [...myLost, ...myFound].filter((r) =>
      ["active", "matched"].includes(r.status)
    );
    myActiveReportsCount = activeItems.length;
    myReports = [
      ...myLost.map(toUnifiedLost),
      ...myFound.map(toUnifiedFound),
    ]
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      )
      .slice(0, 4);
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      {/* Header & Quick Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Welcome back{session.profile ? `, ${session.profile.full_name}` : ""}
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Monitor campus lost &amp; found activity, active reports, and automatic matches.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href="/report/lost">
            <Button variant="outline" size="sm">
              Report Lost Item
            </Button>
          </Link>
          <Link href="/report/found">
            <Button variant="primary" size="sm">
              <PlusCircle className="h-3.5 w-3.5" />
              Report Found Item
            </Button>
          </Link>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          {
            label: "Total Lost Reports",
            value: stats.totalLost,
            icon: FileSearch,
            color: "text-rose-600 dark:text-rose-400",
          },
          {
            label: "Total Found Reports",
            value: stats.totalFound,
            icon: PackageCheck,
            color: "text-emerald-600 dark:text-emerald-400",
          },
          {
            label: "Potential Matches",
            value: stats.totalMatches,
            icon: Sparkles,
            color: "text-indigo-600 dark:text-indigo-400",
          },
          {
            label: "My Active Reports",
            value: myActiveReportsCount,
            icon: Compass,
            color: "text-zinc-900 dark:text-zinc-100",
          },
        ].map((metric) => {
          const Icon = metric.icon;
          return (
            <Card key={metric.label}>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    {metric.label}
                  </span>
                  <Icon className="h-4 w-4 text-zinc-400" />
                </div>
                <p className={`mt-2 text-3xl font-semibold font-mono ${metric.color}`}>
                  {metric.value}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* My Active Reports */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            My Recent Reports
          </h2>
          <Link
            href="/profile"
            className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
          >
            View all in Profile
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {myReports.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {myReports.map((item) => (
              <ItemCard key={`${item.type}-${item.id}`} item={item} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={FileSearch}
            title="You haven't submitted any reports yet"
            description="Report a lost item you're looking for or a found item you picked up on campus."
            action={
              <div className="flex gap-2">
                <Link href="/report/lost">
                  <Button variant="outline" size="sm">
                    Report Lost
                  </Button>
                </Link>
                <Link href="/report/found">
                  <Button variant="primary" size="sm">
                    Report Found
                  </Button>
                </Link>
              </div>
            }
          />
        )}
      </section>

      {/* Recently Detected Matches */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            Recently Detected Matches
          </h2>
          <Link
            href="/matches"
            className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
          >
            Explore all matches
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {recentMatches.matches.length > 0 ? (
          <div className="space-y-4">
            {recentMatches.matches.map((match) => (
              <MatchCard
                key={match.id}
                match={match}
                currentUserId={session.user?.id ?? null}
              />
            ))}
          </div>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">No potential matches detected yet</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-zinc-500 dark:text-zinc-400">
              Matches appear here automatically when newly reported lost and found items overlap.
            </CardContent>
          </Card>
        )}
      </section>

      {/* Recently Reported Items Across Campus */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            Recently Reported Across Campus
          </h2>
          <Link
            href="/browse"
            className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
          >
            Browse directory
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {recentReports.items.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {recentReports.items.map((item) => (
              <ItemCard key={`${item.type}-${item.id}`} item={item} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Compass}
            title="No campus reports available"
            description="Reported items from students across campus will display here."
          />
        )}
      </section>
    </div>
  );
}
