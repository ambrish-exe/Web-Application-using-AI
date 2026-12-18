"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ShieldCheck } from "lucide-react";
import { claimCreateSchema } from "@/lib/validations/schemas";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast-provider";

interface ClaimModalProps {
  open: boolean;
  onClose: () => void;
  foundReportId: string;
  foundItemName: string;
  lostReportId?: string | null;
  matchId?: string | null;
}

export function ClaimModal({
  open,
  onClose,
  foundReportId,
  foundItemName,
  lostReportId = null,
  matchId = null,
}: ClaimModalProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [identifyingProof, setIdentifyingProof] = React.useState("");
  const [additionalNotes, setAdditionalNotes] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = claimCreateSchema.safeParse({
      found_report_id: foundReportId,
      lost_report_id: lostReportId,
      match_id: matchId,
      identifying_proof: identifyingProof,
      additional_notes: additionalNotes,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your claim details.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/claims", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Failed to submit claim.");
        setSubmitting(false);
        return;
      }

      toast({
        type: "success",
        title: "Claim request submitted",
        description:
          "The finder or campus admin will review your verification proof.",
      });
      setIdentifyingProof("");
      setAdditionalNotes("");
      onClose();
      router.refresh();
    } catch {
      setError("Network error while submitting claim.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Submit Claim for "${foundItemName}"`}
      description="Provide private identifying details only the rightful owner would know. Your personal email is never exposed publicly."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-700 dark:text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="rounded-lg border border-indigo-200/70 dark:border-indigo-500/30 bg-indigo-50/60 dark:bg-indigo-950/20 p-3 flex items-start gap-2.5 text-xs text-indigo-800 dark:text-indigo-200">
          <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-indigo-600 dark:text-indigo-400" />
          <span>
            Only the finder and authorized campus administrators can view your
            verification proof.
          </span>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="identifyingProof"
            className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Identifying Proof <span className="text-rose-500">*</span>
          </label>
          <Textarea
            id="identifyingProof"
            placeholder="Describe hidden stickers, serial digits, unique scratches, contents inside a bag, or lockscreen image..."
            value={identifyingProof}
            onChange={(e) => setIdentifyingProof(e.target.value)}
            required
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="additionalNotes"
            className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Preferred Campus Pickup Window (Optional)
          </label>
          <Textarea
            id="additionalNotes"
            placeholder="e.g. Available near Student Union desk weekdays 12:00–3:00 PM"
            value={additionalNotes}
            onChange={(e) => setAdditionalNotes(e.target.value)}
            className="min-h-[76px]"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            Submit Claim Request
          </Button>
        </div>
      </form>
    </Modal>
  );
}
