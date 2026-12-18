import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  CheckCircle2,
  ClipboardList,
  Compass,
  Lock,
  PlusCircle,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ItemCard } from "@/components/items/item-card";
import { getPlatformStats, getRecentReports } from "@/lib/data/queries";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const [stats, recent] = await Promise.all([
    getPlatformStats(),
    getRecentReports(6),
  ]);

  return (
    <div className="flex flex-col">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-950">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-22 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 dark:border-indigo-500/30 bg-indigo-50/80 dark:bg-indigo-500/10 px-3.5 py-1 text-xs font-medium text-indigo-700 dark:text-indigo-300">
              <Sparkles className="h-3.5 w-3.5" />
              Automated Campus Item Matching Engine
            </div>

            <h1 className="mt-6 text-4xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-5xl lg:text-6xl leading-[1.1]">
              Reuniting lost campus items with their rightful owners.
            </h1>

            <p className="mt-5 text-base sm:text-lg text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Post a lost or found report in seconds. Our weighted matching
              engine automatically analyzes item names, descriptions, attributes,
              campus locations, and dates to surface high-confidence matches.
            </p>

            {/* Quick Search Form */}
            <form
              action="/browse"
              method="GET"
              className="mt-8 mx-auto flex max-w-xl flex-col sm:flex-row gap-2.5"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                <input
                  type="search"
                  name="q"
                  placeholder="Search e.g. black Nike water bottle, AirPods, library..."
                  className="h-11 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900 pl-10 pr-4 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                />
              </div>
              <Button type="submit" size="lg" variant="secondary">
                Search Reports
              </Button>
            </form>

            {/* Primary CTAs */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link href="/report/lost">
                <Button size="lg" variant="outline">
                  Report Lost Item
                </Button>
              </Link>
              <Link href="/report/found">
                <Button size="lg" variant="primary">
                  <PlusCircle className="h-4 w-4" />
                  Report Found Item
                </Button>
              </Link>
              <Link href="/matches">
                <Button size="lg" variant="ghost">
                  View Potential Matches
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>

          {/* Example Match Preview Card */}
          <div className="mx-auto mt-14 max-w-4xl rounded-2xl border border-zinc-200/90 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60 p-4 sm:p-6">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-zinc-200/70 dark:border-zinc-800">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                How automatic matching works on a real campus report
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 font-mono">
                91% High Confidence Match
              </span>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4">
                <span className="inline-block rounded-full bg-rose-50 dark:bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-medium text-rose-700 dark:text-rose-300">
                  Lost Report
                </span>
                <p className="mt-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Black Nike Water Bottle
                </p>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  Matte black insulated water bottle left near Main Campus Library study tables.
                </p>
              </div>
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4">
                <span className="inline-block rounded-full bg-emerald-50 dark:bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                  Found Report
                </span>
                <p className="mt-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Black Water Bottle (Nike)
                </p>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  Found a matte black bottle on the 2nd floor of the College Library.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Database Statistics Section */}
      <section className="border-b border-zinc-200/80 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-950">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6">
            <div>
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                Live Campus Recovery Metrics
              </h2>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                Real-time counts queried directly from the PostgreSQL database.
              </p>
            </div>
            {!stats.configured && (
              <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">
                Connect Supabase in .env.local to populate live metrics
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              { label: "Lost Reports", value: stats.totalLost, accent: "text-rose-600 dark:text-rose-400" },
              { label: "Found Reports", value: stats.totalFound, accent: "text-emerald-600 dark:text-emerald-400" },
              { label: "Potential Matches", value: stats.totalMatches, accent: "text-indigo-600 dark:text-indigo-400" },
              { label: "Items Recovered", value: stats.recoveredItems, accent: "text-zinc-900 dark:text-zinc-100" },
            ].map((stat) => (
              <Card key={stat.label}>
                <CardContent className="p-5">
                  <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    {stat.label}
                  </p>
                  <p className={`mt-2 text-3xl font-semibold font-mono tracking-tight ${stat.accent}`}>
                    {stat.value}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Recently Reported Items */}
      <section className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
              Recently Reported Items
            </h2>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              Latest lost and found submissions across campus buildings.
            </p>
          </div>
          <Link href="/browse">
            <Button variant="outline" size="sm">
              Browse all items
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>

        {recent.items.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {recent.items.map((item) => (
              <ItemCard key={`${item.type}-${item.id}`} item={item} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Compass}
            title={
              recent.configured
                ? "No items reported yet"
                : "Database awaiting Supabase connection"
            }
            description={
              recent.configured
                ? "Be the first to report a lost or found item on campus. Automatic matching begins immediately on submission."
                : "Once NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are configured and migrations are applied, live campus reports will appear here."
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
      </section>

      {/* How It Works */}
      <section className="border-y border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-950">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
              How Lost &amp; Found Matcher Works
            </h2>
            <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
              A structured recovery workflow designed for speed, accuracy, and campus privacy.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                step: "01",
                icon: ClipboardList,
                title: "Submit a Lost or Found Report",
                description:
                  "Enter the item name, category, campus location, date, distinctive color/brand attributes, and an optional photo.",
              },
              {
                step: "02",
                icon: SlidersHorizontal,
                title: "Automatic Weighted Scoring",
                description:
                  "The matching engine compares opposite-type reports using tokenized Jaccard similarity, fuzzy matching, location overlap, and date proximity.",
              },
              {
                step: "03",
                icon: CheckCircle2,
                title: "Verify Ownership & Recover",
                description:
                  "Owners submit private identifying proof through the claim workflow. Finders or campus admins review and approve recovery securely.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.step} className="p-6">
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-mono text-xs font-semibold text-zinc-400">
                      STEP {item.step}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-zinc-900 dark:text-zinc-100">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400 leading-relaxed">
                    {item.description}
                  </p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Built for Real Campus Operations
          </h2>
          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
            Every workflow from discovery to claim verification is backed by PostgreSQL Row Level Security.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Sparkles,
              title: "Explainable Match Scores",
              desc: "See exact 0–100 similarity scores, confidence tiers, and shared keywords explaining why two items matched.",
            },
            {
              icon: BellRing,
              title: "In-App Notifications",
              desc: "Instant database-backed alerts when a potential match is detected or when a claim changes status.",
            },
            {
              icon: Lock,
              title: "Privacy-First Claims",
              desc: "Student email addresses and IDs stay hidden while owners submit private verification proof.",
            },
            {
              icon: ShieldCheck,
              title: "Role-Based Moderation",
              desc: "Campus administrators can review flagged listings, manage users, and oversee claim resolutions.",
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-5"
              >
                <Icon className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                <h3 className="mt-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {feat.title}
                </h3>
                <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  {feat.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
