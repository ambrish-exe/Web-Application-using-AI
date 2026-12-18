import { z } from "zod";
import {
  ALLOWED_IMAGE_TYPES,
  ITEM_CATEGORIES,
  MAX_IMAGE_SIZE_BYTES,
} from "@/lib/constants";
import { getSupabasePublicEnv } from "@/lib/env";

const TRUSTED_STORAGE_PREFIXES = [
  "/storage/v1/object/public/item-images/",
  "/storage/v1/object/public/avatars/",
] as const;

export function isTrustedStorageImageUrl(rawUrl: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }

  if (parsed.pathname.includes("..")) {
    return false;
  }

  const hasTrustedPath = TRUSTED_STORAGE_PREFIXES.some((prefix) =>
    parsed.pathname.startsWith(prefix)
  );
  if (!hasTrustedPath) {
    return false;
  }

  const configuredEnv = getSupabasePublicEnv();
  if (configuredEnv) {
    try {
      const configuredOrigin = new URL(configuredEnv.url).origin;
      return parsed.origin === configuredOrigin;
    } catch {
      return false;
    }
  }

  if (parsed.protocol === "https:" && parsed.hostname.endsWith(".supabase.co")) {
    return true;
  }
  if (
    parsed.protocol === "http:" &&
    (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
  ) {
    return true;
  }

  return false;
}

const categoryEnum = z.enum(ITEM_CATEGORIES);

const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format")
  .refine((val) => {
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return false;
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return d <= tomorrow;
  }, "Date cannot be in the future");

const optionalShortText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Must be ${max} characters or fewer`)
    .optional()
    .or(z.literal(""));

const optionalImageUrl = z
  .string()
  .trim()
  .max(500, "Image URL is too long")
  .refine(
    (val) => val === "" || isTrustedStorageImageUrl(val),
    "Image URL must reference a trusted Supabase Storage asset"
  )
  .optional()
  .or(z.literal(""))
  .nullable();

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const signupSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(120, "Full name is too long"),
  email: z.string().trim().email("Enter a valid campus email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72, "Password is too long"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});

export const resetPasswordSchema = z
  .object({
    password: z.string().min(8, "Password must be at least 8 characters").max(72),
    confirmPassword: z.string().min(8),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const profileUpdateSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(120, "Name is too long"),
  campus_id: optionalShortText(40),
  department: optionalShortText(100),
  avatar_url: optionalImageUrl,
});

export const lostReportSchema = z.object({
  item_name: z
    .string()
    .trim()
    .min(2, "Item name is required (min 2 characters)")
    .max(140, "Item name must be 140 characters or fewer"),
  category: categoryEnum,
  description: z
    .string()
    .trim()
    .min(10, "Please provide a detailed description (at least 10 characters)")
    .max(2000, "Description cannot exceed 2000 characters"),
  last_seen_location: z
    .string()
    .trim()
    .min(2, "Last seen location is required")
    .max(160, "Location must be 160 characters or fewer"),
  date_lost: dateStringSchema,
  image_url: optionalImageUrl,
  identifying_details: optionalShortText(1000),
  color: optionalShortText(50),
  brand: optionalShortText(80),
  model: optionalShortText(80),
});

export const foundReportSchema = z.object({
  item_name: z
    .string()
    .trim()
    .min(2, "Item name is required (min 2 characters)")
    .max(140, "Item name must be 140 characters or fewer"),
  category: categoryEnum,
  description: z
    .string()
    .trim()
    .min(10, "Please provide a detailed description (at least 10 characters)")
    .max(2000, "Description cannot exceed 2000 characters"),
  found_location: z
    .string()
    .trim()
    .min(2, "Found location is required")
    .max(160, "Location must be 160 characters or fewer"),
  date_found: dateStringSchema,
  image_url: optionalImageUrl,
  identifying_details: optionalShortText(1000),
  color: optionalShortText(50),
  brand: optionalShortText(80),
  model: optionalShortText(80),
});

export const reportStatusUpdateSchema = z.object({
  status: z.enum(["active", "matched", "claimed", "closed"]).optional(),
  item_name: z.string().trim().min(2).max(140).optional(),
  category: categoryEnum.optional(),
  description: z.string().trim().min(10).max(2000).optional(),
  location: z.string().trim().min(2).max(160).optional(),
  report_date: dateStringSchema.optional(),
  identifying_details: optionalShortText(1000),
  color: optionalShortText(50),
  brand: optionalShortText(80),
  model: optionalShortText(80),
  image_url: optionalImageUrl,
});

export const claimCreateSchema = z.object({
  found_report_id: z.string().uuid("Invalid found report reference"),
  lost_report_id: z.string().uuid().optional().nullable(),
  match_id: z.string().uuid().optional().nullable(),
  identifying_proof: z
    .string()
    .trim()
    .min(10, "Describe specific identifying proof (at least 10 characters)")
    .max(1500, "Identifying proof must be 1500 characters or fewer"),
  additional_notes: optionalShortText(1000),
});

export const claimDecisionSchema = z.object({
  status: z.enum(["approved", "rejected"]),
  reviewer_note: optionalShortText(800),
});

export const contentFlagSchema = z.object({
  report_type: z.enum(["lost", "found"]),
  report_id: z.string().uuid("Invalid report ID"),
  reason: z.string().trim().min(3, "Select a reason").max(120),
  details: optionalShortText(1000),
});

export const adminUserUpdateSchema = z.object({
  role: z.enum(["student", "moderator", "admin"]).optional(),
  is_active: z.boolean().optional(),
});

export const adminFlagUpdateSchema = z.object({
  status: z.enum(["open", "reviewed", "dismissed", "action_taken"]),
  hide_report: z.boolean().optional(),
});

export function detectImageSignature(
  bytes: Uint8Array
): "image/jpeg" | "image/png" | "image/webp" | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 && // F
    bytes[8] === 0x57 && // W
    bytes[9] === 0x45 && // E
    bytes[10] === 0x42 && // B
    bytes[11] === 0x50 // P
  ) {
    return "image/webp";
  }

  return null;
}

export function validateImageSignature(
  bytes: Uint8Array,
  declaredMimeType: string
): { valid: boolean; error?: string } {
  const detected = detectImageSignature(bytes);
  if (!detected) {
    return {
      valid: false,
      error: "File content is not a valid JPEG, PNG, or WebP image.",
    };
  }
  if (detected !== declaredMimeType) {
    return {
      valid: false,
      error: "File signature does not match the declared image MIME type.",
    };
  }
  return { valid: true };
}

export function validateImageFile(
  file: File,
  maxBytes: number = MAX_IMAGE_SIZE_BYTES
): { valid: boolean; error?: string } {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_TYPES)[number])) {
    return {
      valid: false,
      error: "Only JPEG, PNG, and WebP images are supported.",
    };
  }
  if (file.size <= 0) {
    return {
      valid: false,
      error: "Image file cannot be empty.",
    };
  }
  if (file.size > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    return {
      valid: false,
      error: `Image size must be ${maxMb} MB or smaller.`,
    };
  }
  return { valid: true };
}
