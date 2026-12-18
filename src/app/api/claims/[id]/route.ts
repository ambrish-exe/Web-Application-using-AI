import { NextResponse } from "next/server";
import { getSessionContext, isAdminOrModerator } from "@/lib/auth/session";
import {
  createServerSupabaseClient,
  createServiceRoleClient,
} from "@/lib/supabase/server";
import { claimDecisionSchema } from "@/lib/validations/schemas";
import { sanitizeMultilineText } from "@/lib/utils";
import { createNotification } from "@/lib/notifications/service";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const session = await getSessionContext();
  if (!session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const adminClient = createServiceRoleClient() ?? supabase;
  const { data: claim } = await adminClient
    .from("claim_requests")
    .select(
      `
      *,
      found_report:found_reports(id, user_id, item_name)
    `
    )
    .eq("id", id)
    .maybeSingle();

  if (!claim) {
    return NextResponse.json({ error: "Claim not found" }, { status: 404 });
  }

  const foundOwnerId = (claim.found_report as { user_id?: string } | null)?.user_id;
  const isFinder = foundOwnerId === session.user.id;
  const isAdmin = isAdminOrModerator(session.profile);

  if (!isFinder && !isAdmin) {
    return NextResponse.json(
      { error: "Only the finder or an authorized admin can review this claim." },
      { status: 403 }
    );
  }

  if (claim.claimant_id === session.user.id) {
    return NextResponse.json(
      { error: "You cannot review your own claim." },
      { status: 403 }
    );
  }

  if (claim.status !== "pending") {
    return NextResponse.json(
      { error: "This claim has already been reviewed." },
      { status: 409 }
    );
  }

  // Prevent conflict of interest if an admin also has an active pending claim on this found item
  const { data: ownCompetingClaim } = await adminClient
    .from("claim_requests")
    .select("id")
    .eq("found_report_id", claim.found_report_id)
    .eq("claimant_id", session.user.id)
    .eq("status", "pending")
    .maybeSingle();

  if (ownCompetingClaim) {
    return NextResponse.json(
      {
        error:
          "You cannot review claims for an item while you have a pending claim on it.",
      },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = claimDecisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid decision" },
      { status: 400 }
    );
  }

  const reviewerNote = parsed.data.reviewer_note
    ? sanitizeMultilineText(parsed.data.reviewer_note)
    : null;

  const { data: updatedClaim, error: updateErr } = await adminClient
    .from("claim_requests")
    .update({
      status: parsed.data.status,
      reviewed_by: session.user.id,
      reviewer_note: reviewerNote,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("*")
    .single();

  if (updateErr || !updatedClaim) {
    return NextResponse.json(
      { error: updateErr?.message ?? "Failed to update claim" },
      { status: 500 }
    );
  }

  const itemName =
    (claim.found_report as { item_name?: string } | null)?.item_name ??
    "campus item";

  if (parsed.data.status === "approved") {
    await adminClient
      .from("found_reports")
      .update({ status: "claimed" })
      .eq("id", claim.found_report_id);

    if (claim.lost_report_id) {
      await adminClient
        .from("lost_reports")
        .update({ status: "claimed" })
        .eq("id", claim.lost_report_id);
    }

    if (claim.match_id) {
      await adminClient
        .from("potential_matches")
        .update({ status: "confirmed" })
        .eq("id", claim.match_id);
    }

    // Reject other competing pending claims for the same found item
    const { data: autoRejectedClaims, error: competingErr } = await adminClient
      .from("claim_requests")
      .update({
        status: "rejected",
        reviewed_by: session.user.id,
        reviewer_note: "Another claim for this item was approved.",
        reviewed_at: new Date().toISOString(),
      })
      .eq("found_report_id", claim.found_report_id)
      .eq("status", "pending")
      .neq("id", id)
      .neq("claimant_id", session.user.id)
      .select("id, claimant_id");

    if (competingErr) {
      console.error("Failed to close competing pending claims:", competingErr.message);
    }

    for (const rejected of autoRejectedClaims ?? []) {
      await createNotification(adminClient, {
        userId: rejected.claimant_id,
        type: "claim_rejected",
        title: "Claim closed",
        message: `Another claim for "${itemName}" was approved, so your pending claim was closed.`,
        link: `/items/found/${claim.found_report_id}`,
        metadata: { claim_id: rejected.id },
      });
    }

    await createNotification(adminClient, {
      userId: claim.claimant_id,
      type: "claim_approved",
      title: "Claim approved",
      message: `Your claim for "${itemName}" has been approved! Coordinate campus pickup via the item details page.`,
      link: `/items/found/${claim.found_report_id}`,
      metadata: { claim_id: id },
    });
  } else {
    await createNotification(adminClient, {
      userId: claim.claimant_id,
      type: "claim_rejected",
      title: "Claim not approved",
      message: `Your claim for "${itemName}" was rejected.${
        reviewerNote ? ` Note: ${reviewerNote}` : ""
      }`,
      link: `/items/found/${claim.found_report_id}`,
      metadata: { claim_id: id },
    });
  }

  return NextResponse.json({ claim: updatedClaim });
}
