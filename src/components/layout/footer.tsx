import Link from "next/link";
import { SearchCheck } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-950">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
                <SearchCheck className="h-4 w-4" />
              </div>
              <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Lost &amp; Found Matcher
              </span>
            </div>
            <p className="max-w-sm text-sm text-zinc-500 dark:text-zinc-400 leading-relaxed">
              A centralized campus recovery platform that automatically compares
              lost and found reports using weighted text, attribute, location,
              and date similarity scoring.
            </p>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-900 dark:text-zinc-100">
              Platform
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-zinc-500 dark:text-zinc-400">
              <li>
                <Link href="/browse" className="hover:text-zinc-900 dark:hover:text-zinc-100">
                  Browse Reports
                </Link>
              </li>
              <li>
                <Link href="/matches" className="hover:text-zinc-900 dark:hover:text-zinc-100">
                  Potential Matches
                </Link>
              </li>
              <li>
                <Link href="/report/lost" className="hover:text-zinc-900 dark:hover:text-zinc-100">
                  Report Lost Item
                </Link>
              </li>
              <li>
                <Link href="/report/found" className="hover:text-zinc-900 dark:hover:text-zinc-100">
                  Report Found Item
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-900 dark:text-zinc-100">
              Account
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-zinc-500 dark:text-zinc-400">
              <li>
                <Link href="/dashboard" className="hover:text-zinc-900 dark:hover:text-zinc-100">
                  Dashboard
                </Link>
              </li>
              <li>
                <Link href="/profile" className="hover:text-zinc-900 dark:hover:text-zinc-100">
                  Profile &amp; Claims
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-zinc-900 dark:hover:text-zinc-100">
                  Sign In
                </Link>
              </li>
              <li>
                <Link href="/signup" className="hover:text-zinc-900 dark:hover:text-zinc-100">
                  Create Account
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-4 border-t border-zinc-100 dark:border-zinc-800/80 pt-6 text-xs text-zinc-500 dark:text-zinc-400 sm:flex-row sm:items-center">
          <p>&copy; {new Date().getFullYear()} Lost &amp; Found Matcher. Built for college campuses.</p>
          <p>Privacy-first: reporter contact details are never publicly exposed.</p>
        </div>
      </div>
    </footer>
  );
}
