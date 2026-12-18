"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Compass,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  SearchCheck,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { Profile } from "@/types/database";
import { ThemeToggle } from "./theme-toggle";
import { NotificationBell } from "./notification-bell";
import { Button } from "@/components/ui/button";

interface NavbarProps {
  profile: Profile | null;
  isAuthenticated: boolean;
  configured: boolean;
}

export function Navbar({ profile, isAuthenticated, configured }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);

  const isAdmin =
    profile?.is_active &&
    (profile.role === "admin" || profile.role === "moderator");

  const navLinks = [
    { href: "/browse", label: "Browse Items", icon: Compass },
    { href: "/matches", label: "Potential Matches", icon: Sparkles },
    ...(isAuthenticated
      ? [{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard }]
      : []),
    ...(isAdmin ? [{ href: "/admin", label: "Admin", icon: ShieldCheck }] : []),
  ];

  const handleLogout = async () => {
    const supabase = createClient();
    if (!supabase) return;
    setSigningOut(true);
    await supabase.auth.signOut();
    setMobileOpen(false);
    router.push("/");
    router.refresh();
    setSigningOut(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white/85 dark:bg-zinc-950/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs group-hover:bg-indigo-700 transition-colors">
              <SearchCheck className="h-5 w-5" />
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 leading-none">
                Lost &amp; Found
              </span>
              <span className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 leading-tight mt-0.5">
                Campus Matcher
              </span>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-1" aria-label="Main">
            {navLinks.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
                    active
                      ? "bg-zinc-100 dark:bg-zinc-800/90 text-zinc-900 dark:text-zinc-100"
                      : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-900"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-2 shrink-0">
            <Link href="/report/lost">
              <Button variant="outline" size="sm" className="whitespace-nowrap">
                Report Lost
              </Button>
            </Link>
            <Link href="/report/found">
              <Button variant="primary" size="sm" className="whitespace-nowrap">
                <PlusCircle className="h-3.5 w-3.5" />
                Report Found
              </Button>
            </Link>
          </div>

          <ThemeToggle />
          <NotificationBell enabled={configured && isAuthenticated} />

          {isAuthenticated ? (
            <div className="hidden lg:flex items-center gap-2 pl-1 shrink-0">
              <Link
                href="/profile"
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
              >
                <UserIcon className="h-3.5 w-3.5 text-zinc-500" />
                <span className="max-w-[110px] truncate">
                  {profile?.full_name || "Profile"}
                </span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                disabled={signingOut}
                title="Sign out"
                aria-label="Sign out"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="hidden lg:flex items-center gap-2 pl-1 shrink-0">
              <Link href="/login">
                <Button variant="ghost" size="sm" className="whitespace-nowrap">
                  Sign in
                </Button>
              </Link>
              <Link href="/signup">
                <Button variant="secondary" size="sm" className="whitespace-nowrap">
                  Get started
                </Button>
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            className="inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 cursor-pointer"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Menu className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-4 py-4 space-y-3">
          <div className="flex flex-col gap-1">
            {navLinks.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium",
                    active
                      ? "bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
                      : "text-zinc-600 dark:text-zinc-400"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
            <Link href="/report/lost" onClick={() => setMobileOpen(false)}>
              <Button variant="outline" size="sm" className="w-full">
                Report Lost
              </Button>
            </Link>
            <Link href="/report/found" onClick={() => setMobileOpen(false)}>
              <Button variant="primary" size="sm" className="w-full">
                Report Found
              </Button>
            </Link>
          </div>

          {isAuthenticated ? (
            <div className="flex items-center justify-between pt-2 border-t border-zinc-100 dark:border-zinc-800">
              <Link
                href="/profile"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 text-sm font-medium text-zinc-800 dark:text-zinc-200"
              >
                <UserIcon className="h-4 w-4" />
                {profile?.full_name || "My Profile"}
              </Link>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                loading={signingOut}
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
              <Link href="/login" onClick={() => setMobileOpen(false)}>
                <Button variant="outline" size="sm" className="w-full">
                  Sign in
                </Button>
              </Link>
              <Link href="/signup" onClick={() => setMobileOpen(false)}>
                <Button variant="secondary" size="sm" className="w-full">
                  Sign up
                </Button>
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
