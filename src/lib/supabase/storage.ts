import type { SupabaseClient } from "@supabase/supabase-js";
import { MAX_IMAGE_SIZE_BYTES } from "@/lib/constants";
import {
  validateImageFile,
  validateImageSignature,
} from "@/lib/validations/schemas";

const EXT_MAP: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const MAX_AVATAR_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB (matches avatars bucket limit)

export async function uploadImageToStorage(
  supabase: SupabaseClient,
  userId: string,
  file: File,
  bucket: "item-images" | "avatars" = "item-images"
): Promise<{ url?: string; error?: string }> {
  const maxBytes =
    bucket === "avatars" ? MAX_AVATAR_SIZE_BYTES : MAX_IMAGE_SIZE_BYTES;
  const check = validateImageFile(file, maxBytes);
  if (!check.valid) {
    return { error: check.error };
  }

  const buffer = await file.arrayBuffer();
  const signatureCheck = validateImageSignature(new Uint8Array(buffer), file.type);
  if (!signatureCheck.valid) {
    return { error: signatureCheck.error };
  }

  const ext = EXT_MAP[file.type] || "jpg";
  const fileName = `${userId}/${Date.now()}-${crypto.randomUUID()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(fileName, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    return { error: uploadError.message };
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(fileName);
  return { url: data.publicUrl };
}
