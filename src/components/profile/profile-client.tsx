"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Camera,
  CheckCircle2,
  Loader2,
  Settings,
  User as UserIcon,
  XCircle,
} from "lucide-react";
import { CLAIM_STATUS_LABELS } from "@/lib/constants";
import { profileUpdateSchema, validateImageFile } from "@/lib/validations/schemas";
import { formatDate } from "@/lib/utils";
import type {
  ClaimRequest,
  FoundReport,
  LostReport,
  Profile,
} from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { ItemCard } from "@/components/items/item-card";
import { toUnifiedFound, toUnifiedLost } from "@/lib/data/mappers";
import { useToast } from "@/components/ui/toast-provider";

interface ProfileClientProps {
  profile: Profile;
  lostReports: LostReport[];
  foundReports: FoundReport[];
  myClaims: ClaimRequest[];
  incomingClaims: ClaimRequest[];
}

export function ProfileClient({
  profile,
  lostReports,
  foundReports,
  myClaims,
  incomingClaims,
}: ProfileClientProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [fullName, setFullName] = React.useState(profile.full_name);
  const [campusId, setCampusId] = React.useState(profile.campus_id ?? "");
  const [department, setDepartment] = React.useState(profile.department ?? "");
  const [avatarUrl, setAvatarUrl] = React.useState(profile.avatar_url ?? "");
  const [saving, setSaving] = React.useState(false);
  const [uploadingAvatar, setUploadingAvatar] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState<
    "lost" | "found" | "claims" | "settings"
  >("lost");

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const check = validateImageFile(file);
    if (!check.valid) {
      toast({ type: "error", title: "Invalid image", description: check.error });
      return;
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("bucket", "avatars");

    setUploadingAvatar(true);
    try {
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) {
        toast({ type: "error", title: "Upload failed", description: data.error });
      } else {
        setAvatarUrl(data.url);
        toast({
          type: "success",
          title: "Avatar uploaded",
          description: "Click Save Profile to apply changes.",
        });
      }
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = profileUpdateSchema.safeParse({
      full_name: fullName,
      campus_id: campusId,
      department,
      avatar_url: avatarUrl || null,
    });
    if (!parsed.success) {
      toast({
        type: "error",
        title: "Validation error",
        description: parsed.error.issues[0]?.message,
      });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ type: "error", title: "Save failed", description: data.error });
      } else {
        toast({ type: "success", title: "Profile updated" });
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleIncomingClaimDecision = async (
    claimId: string,
    status: "approved" | "rejected"
  ) => {
    const res = await fetch(`/api/claims/${claimId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      toast({
        type: "success",
        title: status === "approved" ? "Claim approved" : "Claim rejected",
      });
      router.refresh();
    } else {
      const data = await res.json();
      toast({ type: "error", title: "Action failed", description: data.error });
    }
  };

  return (
    <div className="space-y-8">
      {/* Profile Summary Header */}
      <Card>
        <CardContent className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="relative h-16 w-16 rounded-2xl overflow-hidden bg-indigo-50 dark:bg-indigo-500/15 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center shrink-0">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt={profile.full_name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <UserIcon className="h-7 w-7 text-indigo-600 dark:text-indigo-400" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
                  {profile.full_name}
                </h1>
                <Badge variant="indigo">{profile.role}</Badge>
              </div>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                {profile.email}
              </p>
              {(profile.department || profile.campus_id) && (
                <p className="mt-1 text-xs text-zinc-400">
                  {[profile.department, profile.campus_id]
                    .filter(Boolean)
                    .join(" • ")}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setActiveTab("settings")}
            >
              <Settings className="h-3.5 w-3.5" />
              Edit Profile
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-zinc-200 dark:border-zinc-800 pb-3">
        {[
          { id: "lost", label: `My Lost Reports (${lostReports.length})` },
          { id: "found", label: `My Found Reports (${foundReports.length})` },
          {
            id: "claims",
            label: `Claim Requests (${myClaims.length + incomingClaims.length})`,
          },
          { id: "settings", label: "Account Settings" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() =>
              setActiveTab(tab.id as "lost" | "found" | "claims" | "settings")
            }
            className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === tab.id
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === "lost" && (
        <div>
          {lostReports.length > 0 ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {lostReports.map((item) => (
                <ItemCard key={item.id} item={toUnifiedLost(item)} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={UserIcon}
              title="No lost reports"
              description="You haven't reported any lost items."
              action={
                <Link href="/report/lost">
                  <Button size="sm">Report Lost Item</Button>
                </Link>
              }
            />
          )}
        </div>
      )}

      {activeTab === "found" && (
        <div>
          {foundReports.length > 0 ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {foundReports.map((item) => (
                <ItemCard key={item.id} item={toUnifiedFound(item)} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={UserIcon}
              title="No found reports"
              description="You haven't reported any found items."
              action={
                <Link href="/report/found">
                  <Button size="sm">Report Found Item</Button>
                </Link>
              }
            />
          )}
        </div>
      )}

      {activeTab === "claims" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Claims I Submitted ({myClaims.length})</CardTitle>
              <CardDescription>
                Track verification status for items you requested to claim.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {myClaims.length === 0 ? (
                <p className="text-sm text-zinc-500">
                  No claim requests submitted yet.
                </p>
              ) : (
                myClaims.map((claim) => (
                  <div
                    key={claim.id}
                    className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        href={`/items/found/${claim.found_report_id}`}
                        className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 hover:text-indigo-600"
                      >
                        {claim.found_report?.item_name || "Found Item"}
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
                        {CLAIM_STATUS_LABELS[claim.status] ?? claim.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400">
                      {claim.identifying_proof}
                    </p>
                    {claim.reviewer_note && (
                      <p className="text-xs text-indigo-600 dark:text-indigo-400">
                        Reviewer note: {claim.reviewer_note}
                      </p>
                    )}
                    <p className="text-[11px] text-zinc-400">
                      Submitted {formatDate(claim.created_at)}
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>
                Incoming Claims on My Found Items ({incomingClaims.length})
              </CardTitle>
              <CardDescription>
                Review proof submitted by potential owners.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {incomingClaims.length === 0 ? (
                <p className="text-sm text-zinc-500">
                  No incoming claims on your found items.
                </p>
              ) : (
                incomingClaims.map((claim) => (
                  <div
                    key={claim.id}
                    className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        href={`/items/found/${claim.found_report_id}`}
                        className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 hover:text-indigo-600"
                      >
                        {claim.found_report?.item_name || "Found Item"}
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
                        {CLAIM_STATUS_LABELS[claim.status] ?? claim.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400">
                      <strong>Claimant proof:</strong> {claim.identifying_proof}
                    </p>
                    {claim.status === "pending" && (
                      <div className="flex gap-2 pt-1">
                        <Button
                          size="sm"
                          onClick={() =>
                            handleIncomingClaimDecision(claim.id, "approved")
                          }
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            handleIncomingClaimDecision(claim.id, "rejected")
                          }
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
        </div>
      )}

      {activeTab === "settings" && (
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle>Profile &amp; Account Settings</CardTitle>
            <CardDescription>
              Update your campus display details. Your email stays hidden from public listings.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="flex items-center gap-4">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-200 dark:border-zinc-800 px-3 py-2 text-xs font-medium hover:bg-zinc-50 dark:hover:bg-zinc-800">
                  {uploadingAvatar ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Camera className="h-4 w-4" />
                  )}
                  Change Profile Photo
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleAvatarUpload}
                    className="sr-only"
                  />
                </label>
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={() => setAvatarUrl("")}
                    className="text-xs text-rose-600 hover:underline cursor-pointer"
                  >
                    Remove photo
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Full Name
                  </label>
                  <Input
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Email
                  </label>
                  <Input value={profile.email} disabled />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Campus ID (Optional)
                  </label>
                  <Input
                    placeholder="e.g. STU-2026-481"
                    value={campusId}
                    onChange={(e) => setCampusId(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Department (Optional)
                  </label>
                  <Input
                    placeholder="e.g. Computer Science"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <Link
                  href="/reset-password"
                  className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Change password
                </Link>
                <Button type="submit" loading={saving}>
                  Save Profile
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
