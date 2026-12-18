import { describe, expect, it } from "vitest";
import {
  claimCreateSchema,
  foundReportSchema,
  isTrustedStorageImageUrl,
  lostReportSchema,
  validateImageFile,
  validateImageSignature,
} from "@/lib/validations/schemas";
import { safeRedirectPath, sanitizeText } from "@/lib/utils";

describe("Validation Schemas & Security Helpers", () => {
  it("validates a complete lost report payload with trusted Supabase Storage URL", () => {
    const result = lostReportSchema.safeParse({
      item_name: "Black Nike Water Bottle",
      category: "Bottles & Drinkware",
      description: "Matte black water bottle left on 2nd floor library desk.",
      last_seen_location: "Main Campus Library",
      date_lost: "2026-12-15",
      image_url:
        "https://demo-project.supabase.co/storage/v1/object/public/item-images/user-1/bottle.jpg",
      color: "Black",
      brand: "Nike",
    });
    expect(result.success).toBe(true);
  });

  it("rejects untrusted external or non-storage image URLs", () => {
    expect(
      isTrustedStorageImageUrl("https://evil.example.com/tracker.png")
    ).toBe(false);
    expect(
      isTrustedStorageImageUrl(
        "https://demo-project.supabase.co/storage/v1/object/public/other-bucket/x.png"
      )
    ).toBe(false);
    expect(
      isTrustedStorageImageUrl(
        "https://demo-project.supabase.co/storage/v1/object/public/item-images/../secret.png"
      )
    ).toBe(false);

    const badReport = lostReportSchema.safeParse({
      item_name: "Black Nike Water Bottle",
      category: "Bottles & Drinkware",
      description: "Matte black water bottle left on 2nd floor library desk.",
      last_seen_location: "Main Campus Library",
      date_lost: "2026-12-15",
      image_url: "https://evil.example.com/avatar.png",
    });
    expect(badReport.success).toBe(false);
  });

  it("rejects future dates and short descriptions on found reports", () => {
    const result = foundReportSchema.safeParse({
      item_name: "Keys",
      category: "Keys & Access Badges",
      description: "Short",
      found_location: "Student Union",
      date_found: "2099-01-01",
    });
    expect(result.success).toBe(false);
  });

  it("validates claim submission proof length", () => {
    const bad = claimCreateSchema.safeParse({
      found_report_id: "550e8400-e29b-41d4-a716-446655440000",
      identifying_proof: "Mine",
    });
    expect(bad.success).toBe(false);

    const good = claimCreateSchema.safeParse({
      found_report_id: "550e8400-e29b-41d4-a716-446655440000",
      identifying_proof: "Has a scratch near the hinge and a blue keychain tag.",
    });
    expect(good.success).toBe(true);
  });

  it("restricts uploaded image MIME types, empty files, and max size", () => {
    const validFile = new File([new Uint8Array(1024)], "bottle.jpg", {
      type: "image/jpeg",
    });
    expect(validateImageFile(validFile).valid).toBe(true);

    const emptyFile = new File([new Uint8Array(0)], "empty.jpg", {
      type: "image/jpeg",
    });
    expect(validateImageFile(emptyFile).valid).toBe(false);

    const badMime = new File([new Uint8Array(100)], "script.svg", {
      type: "image/svg+xml",
    });
    expect(validateImageFile(badMime).valid).toBe(false);

    const oversized = new File([new Uint8Array(6 * 1024 * 1024)], "huge.png", {
      type: "image/png",
    });
    expect(validateImageFile(oversized).valid).toBe(false);
  });

  it("validates magic-byte file signatures for JPEG, PNG, and WebP", () => {
    const jpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00]);
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const webpBytes = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
    ]);
    const fakeSvgBytes = new TextEncoder().encode("<svg onload=alert(1)>");

    expect(validateImageSignature(jpegBytes, "image/jpeg").valid).toBe(true);
    expect(validateImageSignature(pngBytes, "image/png").valid).toBe(true);
    expect(validateImageSignature(webpBytes, "image/webp").valid).toBe(true);

    // Mismatched MIME vs magic bytes
    expect(validateImageSignature(jpegBytes, "image/png").valid).toBe(false);
    // Disguised SVG/HTML payload
    expect(validateImageSignature(fakeSvgBytes, "image/png").valid).toBe(false);
  });

  it("sanitizes unsafe HTML angle brackets and blocks open redirects", () => {
    expect(sanitizeText("  <script>Nike</script> Bottle  ")).toBe(
      "scriptNike/script Bottle"
    );
    expect(safeRedirectPath("/dashboard")).toBe("/dashboard");
    expect(safeRedirectPath("https://evil.com")).toBe("/dashboard");
    expect(safeRedirectPath("//evil.com")).toBe("/dashboard");
  });
});
