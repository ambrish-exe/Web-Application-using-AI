"use client";

import * as React from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import type { PotentialMatch } from "@/types/database";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { MatchCard } from "@/components/matches/match-card";

interface MatchesViewProps {
  matches: PotentialMatch[];
  currentUserId: string | null;
  configured: boolean;
}

export function MatchesView({
  matches,
  currentUserId,
  configured,
}: MatchesViewProps) {
  const [confidenceFilter, setConfidenceFilter] = React.useState<
    "all" | "high" | "medium" | "low"
  >("all");
  const [onlyMine, setOnlyMine] = React.useState(false);

  const filtered = matches.filter((m) => {
    if (confidenceFilter !== "all" && m.confidence_level !== confidenceFilter) {
      return false;
    }
    if (onlyMine && currentUserId) {
      return (
        m.lost_report?.user_id === currentUserId ||
        m.found_report?.user_id === currentUserId
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 p-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {(["all", "high", "medium", "low"] as const).map((tier) => (
            <button
              key={tier}
              type="button"
              onClick={() => setConfidenceFilter(tier)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                confidenceFilter === tier
                  ? "bg-indigo-600 text-white"
                  : "text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              }`}
            >
              {tier === "all"
                ? `All Matches (${matches.length})`
                : `${tier.charAt(0).toUpperCase() + tier.slice(1)} Confidence`}
            </button>
          ))}
        </div>

        {currentUserId && (
          <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyMine}
              onChange={(e) => setOnlyMine(e.target.checked)}
              className="rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
            />
            Only matches involving my reports
          </label>
        )}
      </div>

      {filtered.length > 0 ? (
        <div className="space-y-5">
          {filtered.map((match) => (
            <MatchCard
              key={match.id}
              match={match}
              currentUserId={currentUserId}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Sparkles}
          title={
            configured
              ? "No potential matches in this view"
              : "Connect Supabase to view automatic matches"
          }
          description={
            configured
              ? "When lost and found reports share item keywords, category, attributes, location, or dates, matches automatically appear here."
              : "Configure .env.local with your Supabase credentials and apply the SQL migration to enable automatic matching."
          }
          action={
            <div className="flex gap-2">
              <Link href="/report/lost">
                <Button variant="outline" size="sm">
                  Report Lost Item
                </Button>
              </Link>
              <Link href="/report/found">
                <Button variant="primary" size="sm">
                  Report Found Item
                </Button>
              </Link>
            </div>
          }
        />
      )}
    </div>
  );
}
