"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  EyeOff,
  Flag,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Users,
  XCircle,
} from "lucide-react";
import type {
  ClaimRequest,
  ContentFlag,
  FoundReport,
  LostReport,
  Profile,
} from "@/types/database";
import { formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast-provider";

interface AdminConsoleProps {
  currentUserId: string;
  isFullAdmin: boolean;
  initialData: {
    users: Profile[];
    lostReports: LostReport[];
    foundReports: FoundReport[];
    totalMatches: number;
    claims: ClaimRequest[];
    flags: ContentFlag[];
  };
}

export function AdminConsole({
  currentUserId,
  isFullAdmin,
  initialData,
}: AdminConsoleProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [tab, setTab] = React.useState<
    "claims" | "reports" | "flags" | "users"
  >("claims");
  const [rescanning, setRescanning] = React.useState(false);

  const pendingClaims = initialData.claims.filter((c) => c.status === "pending");
  const openFlags = initialData.flags.filter((f) => f.status === "open");

  const handleRescanAll = async () => {
    setRescanning(true);
    try {
      const res = await fetch("/api/matches", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        toast({ type: "error", title: "Re-scan failed", description: data.error });
      } else {
        toast({
          type: "success",
          title: "Campus re-scan finished",
          description: `Scanned ${data.rescannedReports} active lost reports, saved ${data.totalMatchesSaved} matches.`,
        });
        router.refresh();
      }
    } finally {
      setRescanning(false);
    }
  };

  const handleClaimDecision = async (
    claimId: string,
    status: "approved" | "rejected"
  ) => {
    const res = await fetch(`/api/claims/${claimId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ type: "error", title: "Error", description: data.error });
    } else {
      toast({ type: "success", title: `Claim ${status}` });
      router.refresh();
    }
  };

  const handleDeleteReport = async (type: "lost" | "found", id: string) => {
    if (!window.confirm("Permanently delete this report?")) return;
    const res = await fetch(`/api/reports/${type}/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ type: "success", title: "Report deleted" });
      router.refresh();
    } else {
      const data = await res.json();
      toast({ type: "error", title: "Delete failed", description: data.error });
    }
  };

  const handleFlagAction = async (
    flagId: string,
    status: "reviewed" | "dismissed" | "action_taken",
    hideReport: boolean
  ) => {
    const res = await fetch(`/api/admin/flags/${flagId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, hide_report: hideReport }),
    });
    if (res.ok) {
      toast({ type: "success", title: "Moderation flag updated" });
      router.refresh();
    } else {
      const data = await res.json();
      toast({ type: "error", title: "Error", description: data.error });
    }
  };

  const handleUserUpdate = async (
    userId: string,
    updates: { role?: string; is_active?: boolean }
  ) => {
    const res = await fetch(`/api/admin/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ type: "error", title: "User update failed", description: data.error });
    } else {
      toast({ type: "success", title: "User updated" });
      router.refresh();
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Admin Operations Console
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Oversee campus reports, claim approvals, flagged listings, and user access.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          loading={rescanning}
          onClick={handleRescanAll}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Re-scan All Active Matches
        </Button>
      </div>

      {/* Admin Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {[
          { label: "Registered Users", value: initialData.users.length },
          { label: "Lost Reports", value: initialData.lostReports.length },
          { label: "Found Reports", value: initialData.foundReports.length },
          { label: "Potential Matches", value: initialData.totalMatches },
          { label: "Pending Claims", value: pendingClaims.length },
        ].map((stat) => (
          <Card key={stat.label}>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-zinc-500">{stat.label}</p>
              <p className="mt-1.5 text-2xl font-semibold font-mono text-zinc-900 dark:text-zinc-100">
                {stat.value}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-zinc-200 dark:border-zinc-800 pb-3">
        {[
          { id: "claims", label: `Pending Claims (${pendingClaims.length})` },
          {
            id: "reports",
            label: `Manage Reports (${
              initialData.lostReports.length + initialData.foundReports.length
            })`,
          },
          { id: "flags", label: `Flagged Content (${openFlags.length} open)` },
          { id: "users", label: `Manage Users (${initialData.users.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() =>
              setTab(t.id as "claims" | "reports" | "flags" | "users")
            }
            className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
              tab === t.id
                ? "bg-indigo-600 text-white"
                : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Claims Tab */}
      {tab === "claims" && (
        <Card>
          <CardHeader>
            <CardTitle>Claim Verification Queue</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {initialData.claims.length === 0 ? (
              <p className="text-sm text-zinc-500">No claim requests recorded.</p>
            ) : (
              initialData.claims.map((claim) => (
                <div
                  key={claim.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-zinc-200 dark:border-zinc-800 p-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/items/found/${claim.found_report_id}`}
                        className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 hover:text-indigo-600"
                      >
                        {claim.found_report?.item_name ?? "Found Item"}
                      </Link>
                      <Badge
                        variant={
                          claim.status === "approved"
                            ? "emerald"
                            : claim.status === "rejected"
                            ? "rose"
                            : "amber"
                        }
                      >
                        {claim.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-zinc-600 dark:text-zinc-300">
                      <strong>Proof:</strong> {claim.identifying_proof}
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      Submitted {formatDate(claim.created_at)}
                    </p>
                  </div>

                  {claim.status === "pending" && (
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        onClick={() => handleClaimDecision(claim.id, "approved")}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleClaimDecision(claim.id, "rejected")}
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </Button>
                    </div>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {/* Reports Tab */}
      {tab === "reports" && (
        <Card>
          <CardHeader>
            <CardTitle>All Campus Reports</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 text-zinc-500">
                    <th className="py-2.5 pr-4 font-medium">Type</th>
                    <th className="py-2.5 pr-4 font-medium">Item</th>
                    <th className="py-2.5 pr-4 font-medium">Category</th>
                    <th className="py-2.5 pr-4 font-medium">Location</th>
                    <th className="py-2.5 pr-4 font-medium">Status</th>
                    <th className="py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {[
                    ...initialData.lostReports.map((r) => ({
                      ...r,
                      _type: "lost" as const,
                      _loc: r.last_seen_location,
                    })),
                    ...initialData.foundReports.map((r) => ({
                      ...r,
                      _type: "found" as const,
                      _loc: r.found_location,
                    })),
                  ]
                    .sort(
                      (a, b) =>
                        new Date(b.created_at).getTime() -
                        new Date(a.created_at).getTime()
                    )
                    .map((r) => (
                      <tr key={`${r._type}-${r.id}`}>
                        <td className="py-3 pr-4">
                          <Badge variant={r._type === "lost" ? "rose" : "emerald"}>
                            {r._type}
                          </Badge>
                        </td>
                        <td className="py-3 pr-4 font-medium text-zinc-900 dark:text-zinc-100">
                          <Link
                            href={`/items/${r._type}/${r.id}`}
                            className="hover:text-indigo-600"
                          >
                            {r.item_name}
                          </Link>
                          {r.is_flagged && (
                            <Badge variant="amber" className="ml-2">
                              Hidden
                            </Badge>
                          )}
                        </td>
                        <td className="py-3 pr-4 text-zinc-500">{r.category}</td>
                        <td className="py-3 pr-4 text-zinc-500">{r._loc}</td>
                        <td className="py-3 pr-4">
                          <Badge variant="outline">{r.status}</Badge>
                        </td>
                        <td className="py-3 text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDeleteReport(r._type, r.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Flags Tab */}
      {tab === "flags" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Flag className="h-4 w-4 text-amber-500" />
              Reported &amp; Inappropriate Content
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {initialData.flags.length === 0 ? (
              <p className="text-sm text-zinc-500">No flagged listings to review.</p>
            ) : (
              initialData.flags.map((flag) => (
                <div
                  key={flag.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-zinc-200 dark:border-zinc-800 p-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{flag.report_type}</Badge>
                      <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {flag.reason}
                      </span>
                      <Badge
                        variant={flag.status === "open" ? "amber" : "neutral"}
                      >
                        {flag.status}
                      </Badge>
                    </div>
                    {flag.details && (
                      <p className="text-xs text-zinc-600 dark:text-zinc-400">
                        {flag.details}
                      </p>
                    )}
                    <Link
                      href={`/items/${flag.report_type}/${flag.report_id}`}
                      className="inline-block text-xs font-medium text-indigo-600 hover:underline"
                    >
                      Inspect reported listing &rarr;
                    </Link>
                  </div>

                  {flag.status === "open" && (
                    <div className="flex flex-wrap gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() =>
                          handleFlagAction(flag.id, "action_taken", true)
                        }
                      >
                        <EyeOff className="h-3.5 w-3.5" />
                        Hide Report
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          handleFlagAction(flag.id, "dismissed", false)
                        }
                      >
                        Dismiss Flag
                      </Button>
                    </div>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {/* Users Tab */}
      {tab === "users" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              Registered Campus Users
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!isFullAdmin && (
              <div className="mb-4 flex items-center gap-2 rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-300">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                Only full administrators can modify user roles or suspend accounts.
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 text-zinc-500">
                    <th className="py-2.5 pr-4 font-medium">Name</th>
                    <th className="py-2.5 pr-4 font-medium">Email</th>
                    <th className="py-2.5 pr-4 font-medium">Role</th>
                    <th className="py-2.5 pr-4 font-medium">Status</th>
                    <th className="py-2.5 text-right font-medium">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {initialData.users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 pr-4 font-medium text-zinc-900 dark:text-zinc-100">
                        {u.full_name}
                      </td>
                      <td className="py-3 pr-4 text-zinc-500">{u.email}</td>
                      <td className="py-3 pr-4">
                        {isFullAdmin && u.id !== currentUserId ? (
                          <Select
                            value={u.role}
                            onChange={(e) =>
                              handleUserUpdate(u.id, { role: e.target.value })
                            }
                            className="h-8 text-xs w-32"
                          >
                            <option value="student">student</option>
                            <option value="moderator">moderator</option>
                            <option value="admin">admin</option>
                          </Select>
                        ) : (
                          <Badge variant="indigo">{u.role}</Badge>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        {isFullAdmin && u.id !== currentUserId ? (
                          <Button
                            size="sm"
                            variant={u.is_active ? "outline" : "danger"}
                            onClick={() =>
                              handleUserUpdate(u.id, {
                                is_active: !u.is_active,
                              })
                            }
                          >
                            {u.is_active ? "Active" : "Suspended"}
                          </Button>
                        ) : (
                          <Badge variant={u.is_active ? "emerald" : "rose"}>
                            {u.is_active ? "Active" : "Suspended"}
                          </Badge>
                        )}
                      </td>
                      <td className="py-3 text-right text-zinc-400">
                        {formatDate(u.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
