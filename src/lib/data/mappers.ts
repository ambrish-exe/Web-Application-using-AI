import type { FoundReport, LostReport, UnifiedReport } from "@/types/database";

export function toUnifiedLost(r: LostReport): UnifiedReport {
  return {
    id: r.id,
    type: "lost",
    user_id: r.user_id,
    item_name: r.item_name,
    category: r.category,
    description: r.description,
    location: r.last_seen_location,
    report_date: r.date_lost,
    image_url: r.image_url,
    identifying_details: r.identifying_details,
    color: r.color,
    brand: r.brand,
    model: r.model,
    status: r.status,
    is_flagged: r.is_flagged,
    created_at: r.created_at,
    updated_at: r.updated_at,
    reporter: r.reporter ?? null,
  };
}

export function toUnifiedFound(r: FoundReport): UnifiedReport {
  return {
    id: r.id,
    type: "found",
    user_id: r.user_id,
    item_name: r.item_name,
    category: r.category,
    description: r.description,
    location: r.found_location,
    report_date: r.date_found,
    image_url: r.image_url,
    identifying_details: r.identifying_details,
    color: r.color,
    brand: r.brand,
    model: r.model,
    status: r.status,
    is_flagged: r.is_flagged,
    created_at: r.created_at,
    updated_at: r.updated_at,
    reporter: r.reporter ?? null,
  };
}
