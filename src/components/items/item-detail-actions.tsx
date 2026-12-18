"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Flag,
  RefreshCw,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import { FLAG_REASONS } from "@/lib/constants";
import type { ClaimRequest, UnifiedReport } from "@/types/database";
import { formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { ClaimModal } from "@/components/matches/claim-modal";
import { useToast } from "@/components/ui/toast-provider";

interface ItemDetailActionsProps {
  item: UnifiedReport;
  claims: ClaimRequest[];
  currentUserId: string | null;
  isAdmin: boolean;
}

export function ItemDetailActions({
  item,
  claims,
  currentUserId,
  isAdmin,
}: ItemDetailActionsProps) {
  const router = useRouter();
  const { toast } = useToast();

  const isOwner = Boolean(currentUserId && item.user_id === currentUserId);
  const canManage = isOwner || isAdmin;
  const canClaim =
    item.type === "found" &&
    Boolean(currentUserId) &&
    !isOwner &&
    ["active", "matched"].includes(item.status);

  const [claimOpen, setClaimOpen] = React.useState(false);
  const [flagOpen, setFlagOpen] = React.useState(false);
  const [flagReason, setFlagReason] = React.useState<string>(FLAG_REASONS[0]);
  const [flagDetails, setFlagDetails] = React.useState("");
  const [busyAction, setBusyAction] = React.useState<string | null>(null);
  const [reviewNoteMap, setReviewNoteMap] = React.useState<Record<string, string>>({});

  const handleStatusChange = async (newStatus: string) => {
    setBusyAction(`status-${newStatus}`);
    try {
      const res = await fetch(`/api/reports/${item.type}/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ type: "error", title: "Update failed", description: data.error });
      } else {
        toast({
          type: "success",
          title: "Report updated",
          description: `Status changed to ${newStatus}.`,
        });
        router.refresh();
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleRescan = async () => {
    setBusyAction("rescan");
    try {
      const res = await fetch("/api/matches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportType: item.type, reportId: item.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ type: "error", title: "Match scan failed", description: data.error });
      } else {
        toast({
          type: "success",
          title: "Match scan complete",
          description: `Evaluated ${data.summary?.evaluatedCount ?? 0} reports, found ${
            data.summary?.matchesSaved ?? 0
          } potential matches.`,
        });
        router.refresh();
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Delete this report permanently?")) return;
    setBusyAction("delete");
    try {
      const res = await fetch(`/api/reports/${item.type}/${item.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        toast({ type: "success", title: "Report deleted" });
        router.push("/dashboard");
        router.refresh();
      } else {
        const data = await res.json();
        toast({ type: "error", title: "Delete failed", description: data.error });
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleClaimDecision = async (
    claimId: string,
    status: "approved" | "rejected"
  ) => {
    setBusyAction(`claim-${claimId}-${status}`);
    try {
      const res = await fetch(`/api/claims/${claimId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          reviewer_note: reviewNoteMap[claimId] ?? "",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ type: "error", title: "Decision failed", description: data.error });
      } else {
        toast({
          type: "success",
          title: status === "approved" ? "Claim approved" : "Claim rejected",
          description:
            status === "approved"
              ? "Item marked as claimed and claimant notified."
              : "Claimant has been notified.",
        });
        router.refresh();
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleFlagSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction("flag");
    try {
      const res = await fetch("/api/flags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          report_type: item.type,
          report_id: item.id,
          reason: flagReason,
          details: flagDetails,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ type: "error", title: "Could not flag report", description: data.error });
      } else {
        toast({
          type: "info",
          title: "Report flagged for review",
          description: "Campus moderators will review this listing.",
        });
        setFlagOpen(false);
        setFlagDetails("");
      }
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Primary Action Card */}
      <Card>
        <CardHeader>
          <CardTitle>Actions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {canClaim && (
            <Button
              variant="primary"
              className="w-full"
              onClick={() => setClaimOpen(true)}
            >
              <ShieldCheck className="h-4 w-4" />
              Claim This Item
            </Button>
          )}

          {!currentUserId && item.type === "found" && ["active", "matched"].includes(item.status) && (
            <Button
              variant="primary"
              className="w-full"
              onClick={() =>
                router.push(`/login?next=/items/${item.type}/${item.id}`)
              }
            >
              Sign in to Submit Claim
            </Button>
          )}

          {canManage && (
            <>
              <Button
                variant="outline"
                className="w-full"
                loading={busyAction === "rescan"}
                onClick={handleRescan}
              >
                <RefreshCw className="h-4 w-4" />
                Run Match Scan
              </Button>

              {item.status !== "closed" && item.status !== "claimed" && (
                <Button
                  variant="outline"
                  className="w-full"
                  loading={busyAction === "status-closed"}
                  onClick={() => handleStatusChange("closed")}
                >
                  Mark as Closed
                </Button>
              )}

              {item.status === "closed" && (
                <Button
                  variant="outline"
                  className="w-full"
                  loading={busyAction === "status-active"}
                  onClick={() => handleStatusChange("active")}
                >
                  Reopen Report
                </Button>
              )}

              <Button
                variant="danger"
                className="w-full"
                loading={busyAction === "delete"}
                onClick={handleDelete}
              >
                <Trash2 className="h-4 w-4" />
                Delete Report
              </Button>
            </>
          )}

          {currentUserId && !isOwner && (
            <Button
              variant="ghost"
              size="sm"
              className="w-full text-zinc-500"
              onClick={() => setFlagOpen(true)}
            >
              <Flag className="h-3.5 w-3.5" />
              Flag inappropriate content
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Claims Section (visible to owner, claimant, or admin via RLS) */}
      {item.type === "found" && claims.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Claim Requests ({claims.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {claims.map((claim) => {
              const badgeVariant =
                claim.status === "approved"
                  ? "emerald"
                  : claim.status === "rejected"
                  ? "rose"
                  : "amber";
              return (
                <div
                  key={claim.id}
                  className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      {claim.claimant?.full_name || "Campus Member"}
                    </span>
                    <Badge variant={badgeVariant}>{claim.status}</Badge>
                  </div>
                  <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                    <strong>Proof:</strong> {claim.identifying_proof}
                  </p>
                  {claim.additional_notes && (
                    <p className="text-xs text-zinc-500">
                      <strong>Notes:</strong> {claim.additional_notes}
                    </p>
                  )}
                  <p className="text-[11px] text-zinc-400">
                    Submitted {formatDate(claim.created_at)}
                  </p>

                  {claim.reviewer_note && (
                    <p className="text-xs text-zinc-500 border-t border-zinc-100 dark:border-zinc-800 pt-2">
                      <strong>Reviewer note:</strong> {claim.reviewer_note}
                    </p>
                  )}

                  {canManage && claim.status === "pending" && (
                    <div className="space-y-2 border-t border-zinc-100 dark:border-zinc-800 pt-2.5">
                      <Textarea
                        placeholder="Optional note for the claimant (e.g., pickup desk location)..."
                        value={reviewNoteMap[claim.id] ?? ""}
                        onChange={(e) =>
                          setReviewNoteMap((prev) => ({
                            ...prev,
                            [claim.id]: e.target.value,
                          }))
                        }
                        className="min-h-[64px] text-xs"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          size="sm"
                          variant="primary"
                          loading={busyAction === `claim-${claim.id}-approved`}
                          onClick={() => handleClaimDecision(claim.id, "approved")}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          loading={busyAction === `claim-${claim.id}-rejected`}
                          onClick={() => handleClaimDecision(claim.id, "rejected")}
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Reject
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {item.type === "found" && (
        <ClaimModal
          open={claimOpen}
          onClose={() => setClaimOpen(false)}
          foundReportId={item.id}
          foundItemName={item.item_name}
        />
      )}

      <Modal
        open={flagOpen}
        onClose={() => setFlagOpen(false)}
        title="Flag Report for Moderation"
        description="Help keep the campus platform accurate and safe."
      >
        <form onSubmit={handleFlagSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Reason
            </label>
            <Select
              value={flagReason}
              onChange={(e) => setFlagReason(e.target.value)}
            >
              {FLAG_REASONS.map((reason) => (
                <option key={reason} value={reason}>
                  {reason}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Additional Details (Optional)
            </label>
            <Textarea
              value={flagDetails}
              onChange={(e) => setFlagDetails(e.target.value)}
              placeholder="Explain why this listing should be reviewed..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setFlagOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={busyAction === "flag"}>
              Submit Flag
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
