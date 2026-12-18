import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  MapPin,
  Package,
  Sparkles,
  Tag,
  User as UserIcon,
} from "lucide-react";
import { getSessionContext, isAdminOrModerator } from "@/lib/auth/session";
import { getReportDetail } from "@/lib/data/queries";
import { REPORT_STATUS_LABELS } from "@/lib/constants";
import { formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ItemDetailActions } from "@/components/items/item-detail-actions";

export const dynamic = "force-dynamic";

export default async function ItemDetailPage({
  params,
}: {
  params: Promise<{ type: string; id: string }>;
}) {
  const { type, id } = await params;
  if (type !== "lost" && type !== "found") {
    notFound();
  }

  const [session, detail] = await Promise.all([
    getSessionContext(),
    getReportDetail(type, id),
  ]);

  if (!detail.configured) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <Card className="p-8 text-center">
          <p className="text-sm text-zinc-600 dark:text-zinc-300">
            Configure Supabase in <code className="font-mono">.env.local</code>{" "}
            to view live report details.
          </p>
        </Card>
      </div>
    );
  }

  if (!detail.item) {
    notFound();
  }

  const item = detail.item;
  const isLost = item.type === "lost";

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <Link
        href="/browse"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Browse Reports
      </Link>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main Item Details */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="overflow-hidden">
            {item.image_url ? (
              <div className="h-72 sm:h-80 w-full bg-zinc-100 dark:bg-zinc-900 overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.image_url}
                  alt={item.item_name}
                  className="h-full w-full object-contain"
                />
              </div>
            ) : (
              <div className="flex h-44 w-full flex-col items-center justify-center bg-zinc-100/80 dark:bg-zinc-800/40 text-zinc-400">
                <Package className="h-10 w-10 stroke-[1.5]" />
                <span className="mt-2 text-xs">No image uploaded</span>
              </div>
            )}

            <CardContent className="p-6 space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={isLost ? "rose" : "emerald"}>
                  {isLost ? "Lost Item" : "Found Item"}
                </Badge>
                <Badge
                  variant={
                    item.status === "claimed"
                      ? "emerald"
                      : item.status === "matched"
                      ? "indigo"
                      : "neutral"
                  }
                >
                  {REPORT_STATUS_LABELS[item.status] ?? item.status}
                </Badge>
                <span className="inline-flex items-center gap-1 text-xs text-zinc-500">
                  <Tag className="h-3.5 w-3.5" />
                  {item.category}
                </span>
              </div>

              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                  {item.item_name}
                </h1>
                <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed whitespace-pre-line">
                  {item.description}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 rounded-xl border border-zinc-200/70 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/40 p-4 text-xs">
                <div>
                  <span className="text-zinc-400 block">
                    {isLost ? "Last Seen Location" : "Found Location"}
                  </span>
                  <span className="mt-1 inline-flex items-center gap-1 font-medium text-zinc-900 dark:text-zinc-100">
                    <MapPin className="h-3.5 w-3.5 text-zinc-400" />
                    {item.location}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-400 block">
                    {isLost ? "Date Lost" : "Date Found"}
                  </span>
                  <span className="mt-1 inline-flex items-center gap-1 font-medium text-zinc-900 dark:text-zinc-100">
                    <Calendar className="h-3.5 w-3.5 text-zinc-400" />
                    {formatDate(item.report_date)}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-400 block">Reported By</span>
                  <span className="mt-1 inline-flex items-center gap-1 font-medium text-zinc-900 dark:text-zinc-100">
                    <UserIcon className="h-3.5 w-3.5 text-zinc-400" />
                    {item.reporter?.full_name || "Campus Student"}
                  </span>
                </div>
              </div>

              {(item.color || item.brand || item.model || item.identifying_details) && (
                <div className="space-y-3 border-t border-zinc-100 dark:border-zinc-800 pt-4">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    Attributes &amp; Identifying Notes
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {item.color && <Badge variant="outline">Color: {item.color}</Badge>}
                    {item.brand && <Badge variant="outline">Brand: {item.brand}</Badge>}
                    {item.model && <Badge variant="outline">Model: {item.model}</Badge>}
                  </div>
                  {item.identifying_details && (
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed whitespace-pre-line">
                      {item.identifying_details}
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Related Potential Matches */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                Detected Potential Matches ({detail.matches.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {detail.matches.length === 0 ? (
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  No automatic matches meet the similarity threshold yet. Matches
                  update whenever new opposite-type reports are submitted.
                </p>
              ) : (
                <div className="space-y-3">
                  {detail.matches.map((m) => {
                    const counterpart = isLost ? m.found_report : m.lost_report;
                    const counterpartType = isLost ? "found" : "lost";
                    if (!counterpart) return null;
                    return (
                      <Link
                        key={m.id}
                        href={`/items/${counterpartType}/${counterpart.id}`}
                        className="flex items-center justify-between gap-4 rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 hover:border-indigo-300 dark:hover:border-indigo-500/50 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                              {Math.round(Number(m.similarity_score))}% match
                            </span>
                            <Badge
                              variant={
                                m.confidence_level === "high"
                                  ? "emerald"
                                  : m.confidence_level === "medium"
                                  ? "amber"
                                  : "neutral"
                              }
                            >
                              {m.confidence_level}
                            </Badge>
                          </div>
                          <p className="mt-1 text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                            {counterpart.item_name}
                          </p>
                          <p className="mt-0.5 text-xs text-zinc-500 line-clamp-1">
                            {m.matching_reasons[0]}
                          </p>
                        </div>
                        <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400 shrink-0">
                          Inspect &rarr;
                        </span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar Actions */}
        <div>
          <ItemDetailActions
            item={item}
            claims={detail.claims}
            currentUserId={session.user?.id ?? null}
            isAdmin={isAdminOrModerator(session.profile)}
          />
        </div>
      </div>
    </div>
  );
}
