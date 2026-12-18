"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  MapPin,
  Package,
  Sparkles,
} from "lucide-react";
import type { PotentialMatch } from "@/types/database";
import { formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ClaimModal } from "@/components/matches/claim-modal";

interface MatchCardProps {
  match: PotentialMatch;
  currentUserId: string | null;
}

export function MatchCard({ match, currentUserId }: MatchCardProps) {
  const [claimOpen, setClaimOpen] = React.useState(false);

  const lost = match.lost_report;
  const found = match.found_report;
  if (!lost || !found) return null;

  const score = Math.round(Number(match.similarity_score));
  const confidence = match.confidence_level;
  const confidenceBadgeVariant =
    confidence === "high"
      ? "emerald"
      : confidence === "medium"
      ? "amber"
      : "neutral";

  const confidenceLabel =
    confidence === "high"
      ? "High Confidence"
      : confidence === "medium"
      ? "Medium Confidence"
      : "Low Confidence";

  const canClaim =
    Boolean(currentUserId) &&
    currentUserId !== found.user_id &&
    ["active", "matched"].includes(found.status);

  const breakdown = match.score_breakdown;

  return (
    <>
      <Card className="overflow-hidden">
        {/* Top Score Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-base font-bold text-zinc-900 dark:text-zinc-100">
                  {score}% Match
                </span>
                <Badge variant={confidenceBadgeVariant}>{confidenceLabel}</Badge>
                {match.status === "confirmed" && (
                  <Badge variant="emerald">Confirmed Recovery</Badge>
                )}
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Detected {formatDate(match.updated_at || match.created_at)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link href={`/items/found/${found.id}`}>
              <Button variant="outline" size="sm">
                View Details
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
            {canClaim && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => setClaimOpen(true)}
              >
                Submit Claim
              </Button>
            )}
          </div>
        </div>

        {/* Side-by-side Lost vs Found Comparison */}
        <div className="grid grid-cols-1 divide-y lg:grid-cols-2 lg:divide-y-0 lg:divide-x divide-zinc-100 dark:divide-zinc-800">
          {/* Lost Item Column */}
          <div className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <Badge variant="rose">Lost Report</Badge>
              <span className="text-xs text-zinc-400">{lost.category}</span>
            </div>

            <div className="flex gap-3.5">
              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center">
                {lost.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={lost.image_url}
                    alt={lost.item_name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Package className="h-5 w-5 text-zinc-400" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <Link
                  href={`/items/lost/${lost.id}`}
                  className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 hover:text-indigo-600 dark:hover:text-indigo-400 line-clamp-1"
                >
                  {lost.item_name}
                </Link>
                <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2">
                  {lost.description}
                </p>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-zinc-500">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {lost.last_seen_location}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    {formatDate(lost.date_lost)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Found Item Column */}
          <div className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <Badge variant="emerald">Found Report</Badge>
              <span className="text-xs text-zinc-400">{found.category}</span>
            </div>

            <div className="flex gap-3.5">
              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center">
                {found.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={found.image_url}
                    alt={found.item_name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Package className="h-5 w-5 text-zinc-400" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <Link
                  href={`/items/found/${found.id}`}
                  className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 hover:text-indigo-600 dark:hover:text-indigo-400 line-clamp-1"
                >
                  {found.item_name}
                </Link>
                <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2">
                  {found.description}
                </p>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-zinc-500">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {found.found_location}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    {formatDate(found.date_found)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Matching Reasons & Score Breakdown Footer */}
        <div className="border-t border-zinc-100 dark:border-zinc-800 px-5 py-4 space-y-3 bg-zinc-50/40 dark:bg-zinc-950/30">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 text-[11px]">
            {[
              { label: "Name (30%)", val: breakdown?.nameScore ?? 0 },
              { label: "Desc (25%)", val: breakdown?.descriptionScore ?? 0 },
              { label: "Category (15%)", val: breakdown?.categoryScore ?? 0 },
              { label: "Location (15%)", val: breakdown?.locationScore ?? 0 },
              { label: "Date (15%)", val: breakdown?.dateScore ?? 0 },
            ].map((metric) => (
              <div key={metric.label} className="space-y-1">
                <div className="flex items-center justify-between text-zinc-500 dark:text-zinc-400">
                  <span>{metric.label}</span>
                  <span className="font-mono font-medium text-zinc-800 dark:text-zinc-200">
                    {Math.round(metric.val)}%
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                  <div
                    className="h-full rounded-full bg-indigo-600 dark:bg-indigo-400"
                    style={{ width: `${Math.min(100, Math.max(0, metric.val))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-600 dark:text-zinc-300">
              {match.matching_reasons.map((reason) => (
                <li key={reason} className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  {reason}
                </li>
              ))}
            </ul>

            {match.common_keywords.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {match.common_keywords.slice(0, 6).map((kw) => (
                  <span
                    key={kw}
                    className="rounded-md bg-indigo-50 dark:bg-indigo-500/15 px-2 py-0.5 font-mono text-[10px] text-indigo-700 dark:text-indigo-300"
                  >
                    {kw}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </Card>

      <ClaimModal
        open={claimOpen}
        onClose={() => setClaimOpen(false)}
        foundReportId={found.id}
        foundItemName={found.item_name}
        lostReportId={lost.id}
        matchId={match.id}
      />
    </>
  );
}
