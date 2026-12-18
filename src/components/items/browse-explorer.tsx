"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Compass,
  LayoutGrid,
  List as ListIcon,
  RotateCcw,
  Search,
} from "lucide-react";
import { CAMPUS_LOCATIONS, ITEM_CATEGORIES } from "@/lib/constants";
import type { UnifiedReport } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { ItemCard } from "@/components/items/item-card";

interface BrowseExplorerProps {
  initialItems: UnifiedReport[];
  configured: boolean;
}

export function BrowseExplorer({
  initialItems,
  configured,
}: BrowseExplorerProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [q, setQ] = React.useState(searchParams.get("q") ?? "");
  const [type, setType] = React.useState<"all" | "lost" | "found">(
    (searchParams.get("type") as "all" | "lost" | "found") || "all"
  );
  const [category, setCategory] = React.useState(
    searchParams.get("category") ?? "all"
  );
  const [location, setLocation] = React.useState(
    searchParams.get("location") ?? ""
  );
  const [dateFrom, setDateFrom] = React.useState(
    searchParams.get("dateFrom") ?? ""
  );
  const [dateTo, setDateTo] = React.useState(
    searchParams.get("dateTo") ?? ""
  );
  const [sort, setSort] = React.useState<"newest" | "oldest">(
    (searchParams.get("sort") as "newest" | "oldest") || "newest"
  );
  const [view, setView] = React.useState<"grid" | "list">("grid");

  const applyFilters = (overrides?: Partial<Record<string, string>>) => {
    const params = new URLSearchParams();
    const next = {
      q,
      type,
      category,
      location,
      dateFrom,
      dateTo,
      sort,
      ...overrides,
    };

    if (next.q.trim()) params.set("q", next.q.trim());
    if (next.type !== "all") params.set("type", next.type);
    if (next.category !== "all") params.set("category", next.category);
    if (next.location.trim()) params.set("location", next.location.trim());
    if (next.dateFrom) params.set("dateFrom", next.dateFrom);
    if (next.dateTo) params.set("dateTo", next.dateTo);
    if (next.sort !== "newest") params.set("sort", next.sort);

    const qs = params.toString();
    router.push(qs ? `/browse?${qs}` : "/browse");
  };

  const resetFilters = () => {
    setQ("");
    setType("all");
    setCategory("all");
    setLocation("");
    setDateFrom("");
    setDateTo("");
    setSort("newest");
    router.push("/browse");
  };

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          applyFilters();
        }}
        className="rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 p-4 sm:p-5 space-y-4 shadow-2xs"
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
            <Input
              type="search"
              placeholder="Search item name, description, color, brand..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="pl-9"
            />
          </div>

          <div className="md:col-span-2">
            <Select
              aria-label="Filter by Lost or Found"
              value={type}
              onChange={(e) => {
                const v = e.target.value as "all" | "lost" | "found";
                setType(v);
                applyFilters({ type: v });
              }}
            >
              <option value="all">All Reports</option>
              <option value="lost">Lost Only</option>
              <option value="found">Found Only</option>
            </Select>
          </div>

          <div className="md:col-span-3">
            <Select
              aria-label="Filter by Category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                applyFilters({ category: e.target.value });
              }}
            >
              <option value="all">All Categories</option>
              {ITEM_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </Select>
          </div>

          <div className="md:col-span-2">
            <Select
              aria-label="Sort order"
              value={sort}
              onChange={(e) => {
                const v = e.target.value as "newest" | "oldest";
                setSort(v);
                applyFilters({ sort: v });
              }}
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 items-end">
          <div className="lg:col-span-4 space-y-1">
            <label className="text-[11px] font-medium text-zinc-500">
              Location
            </label>
            <Input
              list="browse-locations"
              placeholder="Any campus location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
            <datalist id="browse-locations">
              {CAMPUS_LOCATIONS.map((loc) => (
                <option key={loc} value={loc} />
              ))}
            </datalist>
          </div>

          <div className="lg:col-span-3 space-y-1">
            <label className="text-[11px] font-medium text-zinc-500">
              From Date
            </label>
            <Input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
          </div>

          <div className="lg:col-span-3 space-y-1">
            <label className="text-[11px] font-medium text-zinc-500">
              To Date
            </label>
            <Input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
          </div>

          <div className="lg:col-span-2 flex items-center gap-2">
            <Button type="submit" variant="primary" className="flex-1">
              Apply
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={resetFilters}
              title="Reset filters"
              aria-label="Reset filters"
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </form>

      {/* Toolbar: count + grid/list switch */}
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Showing{" "}
          <span className="font-semibold text-zinc-900 dark:text-zinc-100">
            {initialItems.length}
          </span>{" "}
          {initialItems.length === 1 ? "report" : "reports"}
        </p>

        <div className="inline-flex rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-0.5">
          <button
            type="button"
            onClick={() => setView("grid")}
            aria-label="Grid view"
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
              view === "grid"
                ? "bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
                : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Grid
          </button>
          <button
            type="button"
            onClick={() => setView("list")}
            aria-label="List view"
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
              view === "list"
                ? "bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
                : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
            }`}
          >
            <ListIcon className="h-3.5 w-3.5" />
            List
          </button>
        </div>
      </div>

      {/* Results */}
      {initialItems.length > 0 ? (
        view === "grid" ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {initialItems.map((item) => (
              <ItemCard key={`${item.type}-${item.id}`} item={item} view="grid" />
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {initialItems.map((item) => (
              <ItemCard key={`${item.type}-${item.id}`} item={item} view="list" />
            ))}
          </div>
        )
      ) : (
        <EmptyState
          icon={Compass}
          title={
            configured
              ? "No matching reports found"
              : "Connect Supabase to browse live reports"
          }
          description={
            configured
              ? "Try broadening your search terms, clearing date filters, or switching between Lost and Found reports."
              : "Once your Supabase project is configured in .env.local, reported lost and found items will appear here."
          }
          action={
            <div className="flex flex-wrap justify-center gap-2">
              {configured && (
                <Button variant="outline" size="sm" onClick={resetFilters}>
                  Clear Filters
                </Button>
              )}
              <Link href="/report/lost">
                <Button variant="primary" size="sm">
                  Report Lost Item
                </Button>
              </Link>
            </div>
          }
        />
      )}
    </div>
  );
}
