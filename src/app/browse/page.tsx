import * as React from "react";
import type { Metadata } from "next";
import { getBrowseReports } from "@/lib/data/queries";
import { BrowseExplorer } from "@/components/items/browse-explorer";

export const metadata: Metadata = {
  title: "Browse Items",
};

export const dynamic = "force-dynamic";

export default async function BrowsePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const pick = (key: string) => {
    const v = sp[key];
    return typeof v === "string" ? v : undefined;
  };

  const result = await getBrowseReports({
    q: pick("q"),
    type: (pick("type") as "all" | "lost" | "found" | undefined) ?? "all",
    category: pick("category") ?? "all",
    location: pick("location"),
    dateFrom: pick("dateFrom"),
    dateTo: pick("dateTo"),
    sort: (pick("sort") as "newest" | "oldest" | undefined) ?? "newest",
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
          Browse Campus Reports
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Search and filter all active lost and found submissions across campus.
        </p>
      </div>

      <React.Suspense fallback={<div className="text-sm text-zinc-500">Loading filters...</div>}>
        <BrowseExplorer
          initialItems={result.items}
          configured={result.configured}
        />
      </React.Suspense>
    </div>
  );
}
