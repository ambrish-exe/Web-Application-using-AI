import type { SupabaseClient } from "@supabase/supabase-js";
import {
  defaultMatcher,
  getDefaultMatchingConfig,
  type MatchCandidateResult,
} from "@/lib/matching/engine";
import { createNotification } from "@/lib/notifications/service";
import type { FoundReport, LostReport } from "@/types/database";

export interface RunMatchingSummary {
  evaluatedCount: number;
  matchesSaved: number;
  matchesRemoved: number;
  topMatches: MatchCandidateResult[];
}

/**
 * Compares a single Lost report against all active/matched Found reports,
 * OR a single Found report against all active/matched Lost reports.
 * Excludes claimed/closed/flagged reports and avoids duplicate match rows.
 */
export async function runMatchingForReport(
  db: SupabaseClient,
  reportType: "lost" | "found",
  reportId: string
): Promise<RunMatchingSummary> {
  const config = getDefaultMatchingConfig();

  if (reportType === "lost") {
    const { data: lostReport, error: lostErr } = await db
      .from("lost_reports")
      .select("*")
      .eq("id", reportId)
      .single();

    if (lostErr || !lostReport) {
      return { evaluatedCount: 0, matchesSaved: 0, matchesRemoved: 0, topMatches: [] };
    }

    const lost = lostReport as LostReport;
    if (lost.status === "claimed" || lost.status === "closed" || lost.is_flagged) {
      await db.from("potential_matches").delete().eq("lost_report_id", lost.id);
      return { evaluatedCount: 0, matchesSaved: 0, matchesRemoved: 0, topMatches: [] };
    }

    const { data: foundCandidates } = await db
      .from("found_reports")
      .select("*")
      .in("status", ["active", "matched"])
      .eq("is_flagged", false)
      .neq("user_id", lost.user_id);

    const candidates = (foundCandidates ?? []) as FoundReport[];
    return await persistMatchComparisons(
      db,
      candidates.map((found) => ({
        lost,
        found,
        score: defaultMatcher.scorePair(lost, found, config),
      })),
      config.minScoreThreshold,
      "lost",
      lost.id
    );
  } else {
    const { data: foundReport, error: foundErr } = await db
      .from("found_reports")
      .select("*")
      .eq("id", reportId)
      .single();

    if (foundErr || !foundReport) {
      return { evaluatedCount: 0, matchesSaved: 0, matchesRemoved: 0, topMatches: [] };
    }

    const found = foundReport as FoundReport;
    if (found.status === "claimed" || found.status === "closed" || found.is_flagged) {
      await db.from("potential_matches").delete().eq("found_report_id", found.id);
      return { evaluatedCount: 0, matchesSaved: 0, matchesRemoved: 0, topMatches: [] };
    }

    const { data: lostCandidates } = await db
      .from("lost_reports")
      .select("*")
      .in("status", ["active", "matched"])
      .eq("is_flagged", false)
      .neq("user_id", found.user_id);

    const candidates = (lostCandidates ?? []) as LostReport[];
    return await persistMatchComparisons(
      db,
      candidates.map((lost) => ({
        lost,
        found,
        score: defaultMatcher.scorePair(lost, found, config),
      })),
      config.minScoreThreshold,
      "found",
      found.id
    );
  }
}

async function persistMatchComparisons(
  db: SupabaseClient,
  evaluated: Array<{
    lost: LostReport;
    found: FoundReport;
    score: MatchCandidateResult;
  }>,
  minScoreThreshold: number,
  sourceType: "lost" | "found",
  sourceId: string
): Promise<RunMatchingSummary> {
  const qualifying = evaluated.filter(
    (entry) => entry.score.similarityScore >= minScoreThreshold
  );
  const nonQualifying = evaluated.filter(
    (entry) => entry.score.similarityScore < minScoreThreshold
  );

  // Check existing matches for notification deduplication
  const existingColumn =
    sourceType === "lost" ? "lost_report_id" : "found_report_id";
  const { data: existingRows } = await db
    .from("potential_matches")
    .select("id, lost_report_id, found_report_id")
    .eq(existingColumn, sourceId);

  const existingPairKeys = new Set(
    (existingRows ?? []).map(
      (r) => `${r.lost_report_id}::${r.found_report_id}`
    )
  );

  let matchesSaved = 0;
  for (const item of qualifying) {
    const pairKey = `${item.lost.id}::${item.found.id}`;
    const isNewMatch = !existingPairKeys.has(pairKey);

    const { error } = await db.from("potential_matches").upsert(
      {
        lost_report_id: item.lost.id,
        found_report_id: item.found.id,
        similarity_score: item.score.similarityScore,
        confidence_level: item.score.confidenceLevel,
        score_breakdown: item.score.scoreBreakdown,
        matching_reasons: item.score.matchingReasons,
        common_keywords: item.score.commonKeywords,
      },
      { onConflict: "lost_report_id,found_report_id" }
    );

    if (!error) {
      matchesSaved += 1;

      if (item.lost.status === "active") {
        await db
          .from("lost_reports")
          .update({ status: "matched" })
          .eq("id", item.lost.id);
      }
      if (item.found.status === "active") {
        await db
          .from("found_reports")
          .update({ status: "matched" })
          .eq("id", item.found.id);
      }

      if (isNewMatch && item.score.similarityScore >= 50) {
        await Promise.all([
          createNotification(db, {
            userId: item.lost.user_id,
            type: "potential_match",
            title: `Potential match found (${Math.round(
              item.score.similarityScore
            )}%)`,
            message: `A found "${item.found.item_name}" near ${item.found.found_location} may match your lost "${item.lost.item_name}".`,
            link: "/matches",
            metadata: {
              lost_report_id: item.lost.id,
              found_report_id: item.found.id,
              similarity_score: item.score.similarityScore,
            },
          }),
          createNotification(db, {
            userId: item.found.user_id,
            type: "potential_match",
            title: `Possible owner match (${Math.round(
              item.score.similarityScore
            )}%)`,
            message: `Your found "${item.found.item_name}" matches a lost report for "${item.lost.item_name}".`,
            link: "/matches",
            metadata: {
              lost_report_id: item.lost.id,
              found_report_id: item.found.id,
              similarity_score: item.score.similarityScore,
            },
          }),
        ]);
      }
    }
  }

  // Clean up stale matches if an edit made them drop below threshold
  let matchesRemoved = 0;
  for (const stale of nonQualifying) {
    const pairKey = `${stale.lost.id}::${stale.found.id}`;
    if (existingPairKeys.has(pairKey)) {
      const { error } = await db
        .from("potential_matches")
        .delete()
        .eq("lost_report_id", stale.lost.id)
        .eq("found_report_id", stale.found.id);
      if (!error) matchesRemoved += 1;
    }
  }

  return {
    evaluatedCount: evaluated.length,
    matchesSaved,
    matchesRemoved,
    topMatches: qualifying
      .map((q) => q.score)
      .sort((a, b) => b.similarityScore - a.similarityScore)
      .slice(0, 10),
  };
}
