import type { Metadata } from "next";
import { getSessionContext } from "@/lib/auth/session";
import { getPotentialMatches } from "@/lib/data/queries";
import { MatchesView } from "@/components/matches/matches-view";

export const metadata: Metadata = {
  title: "Potential Matches",
};

export const dynamic = "force-dynamic";

export default async function MatchesPage() {
  const [session, matchResult] = await Promise.all([
    getSessionContext(),
    getPotentialMatches({ limit: 50 }),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
          Automatic Potential Matches
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Weighted text, attribute, category, location, and date comparisons
          between active lost and found reports.
        </p>
      </div>

      <MatchesView
        matches={matchResult.matches}
        currentUserId={session.user?.id ?? null}
        configured={matchResult.configured}
      />
    </div>
  );
}
