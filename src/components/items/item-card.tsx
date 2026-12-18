import Link from "next/link";
import { Calendar, MapPin, Package, Tag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { REPORT_STATUS_LABELS } from "@/lib/constants";
import { cn, formatDate } from "@/lib/utils";
import type { UnifiedReport } from "@/types/database";

interface ItemCardProps {
  item: UnifiedReport;
  view?: "grid" | "list";
}

export function ItemCard({ item, view = "grid" }: ItemCardProps) {
  const isLost = item.type === "lost";
  const statusVariant =
    item.status === "claimed"
      ? "emerald"
      : item.status === "matched"
      ? "indigo"
      : item.status === "closed"
      ? "neutral"
      : "outline";

  if (view === "list") {
    return (
      <Link
        href={`/items/${item.type}/${item.id}`}
        className="group flex flex-col sm:flex-row sm:items-center gap-4 rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 p-4 hover:border-indigo-300 dark:hover:border-indigo-500/50 transition-all shadow-2xs"
      >
        <div className="h-20 w-full sm:w-24 shrink-0 overflow-hidden rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center">
          {item.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.image_url}
              alt={item.item_name}
              className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-200"
            />
          ) : (
            <Package className="h-6 w-6 text-zinc-400" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={isLost ? "rose" : "emerald"}>
              {isLost ? "Lost" : "Found"}
            </Badge>
            <Badge variant={statusVariant}>
              {REPORT_STATUS_LABELS[item.status] ?? item.status}
            </Badge>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              {item.category}
            </span>
          </div>
          <h3 className="mt-1.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 truncate">
            {item.item_name}
          </h3>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400 line-clamp-1">
            {item.description}
          </p>
        </div>

        <div className="flex sm:flex-col items-start sm:items-end justify-between gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 shrink-0">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" />
            {item.location}
          </span>
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" />
            {formatDate(item.report_date)}
          </span>
        </div>
      </Link>
    );
  }

  return (
    <Link
      href={`/items/${item.type}/${item.id}`}
      className={cn(
        "group flex flex-col overflow-hidden rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 hover:border-indigo-300 dark:hover:border-indigo-500/50 hover:shadow-md transition-all shadow-2xs"
      )}
    >
      <div className="relative h-44 w-full overflow-hidden bg-zinc-100 dark:bg-zinc-800/80 flex items-center justify-center">
        {item.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.image_url}
            alt={item.item_name}
            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="flex flex-col items-center gap-1.5 text-zinc-400">
            <Package className="h-8 w-8 stroke-[1.5]" />
            <span className="text-[11px] font-medium">No photo provided</span>
          </div>
        )}
        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          <Badge variant={isLost ? "rose" : "emerald"}>
            {isLost ? "Lost Item" : "Found Item"}
          </Badge>
        </div>
        <div className="absolute top-3 right-3">
          <Badge variant={statusVariant}>
            {REPORT_STATUS_LABELS[item.status] ?? item.status}
          </Badge>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
          <span className="inline-flex items-center gap-1 truncate">
            <Tag className="h-3 w-3 shrink-0" />
            {item.category}
          </span>
          <span className="shrink-0 font-mono text-[11px]">
            {formatDate(item.report_date)}
          </span>
        </div>

        <h3 className="mt-2 text-base font-semibold text-zinc-900 dark:text-zinc-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 line-clamp-1">
          {item.item_name}
        </h3>

        <p className="mt-1.5 text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2 leading-relaxed flex-1">
          {item.description}
        </p>

        {(item.color || item.brand) && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {item.color && (
              <span className="rounded-md bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-600 dark:text-zinc-300">
                {item.color}
              </span>
            )}
            {item.brand && (
              <span className="rounded-md bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-600 dark:text-zinc-300">
                {item.brand}
              </span>
            )}
          </div>
        )}

        <div className="mt-4 flex items-center justify-between border-t border-zinc-100 dark:border-zinc-800 pt-3 text-xs text-zinc-500 dark:text-zinc-400">
          <span className="inline-flex items-center gap-1 truncate">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
            <span className="truncate">{item.location}</span>
          </span>
          {item.reporter?.full_name && (
            <span className="shrink-0 text-[11px] text-zinc-400">
              by {item.reporter.full_name}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
