import type { SupabaseClient } from "@supabase/supabase-js";
import type { NotificationType } from "@/types/database";

export interface CreateNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  metadata?: Record<string, unknown>;
}

export async function createNotification(
  supabase: SupabaseClient,
  input: CreateNotificationInput
): Promise<void> {
  try {
    await supabase.from("notifications").insert({
      user_id: input.userId,
      type: input.type,
      title: input.title.slice(0, 160),
      message: input.message.slice(0, 600),
      link: input.link?.slice(0, 300) ?? null,
      metadata: input.metadata ?? {},
    });
  } catch (err) {
    console.error("Failed to create notification:", err);
  }
}
