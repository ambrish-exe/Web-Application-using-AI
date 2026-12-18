export type UserRole = "student" | "moderator" | "admin";
export type ReportStatus = "active" | "matched" | "claimed" | "closed";
export type ReportType = "lost" | "found";
export type ConfidenceLevel = "high" | "medium" | "low";
export type MatchStatus = "pending" | "confirmed" | "dismissed";
export type ClaimStatus = "pending" | "approved" | "rejected";
export type FlagStatus = "open" | "reviewed" | "dismissed" | "action_taken";

export type NotificationType =
  | "potential_match"
  | "claim_received"
  | "claim_approved"
  | "claim_rejected"
  | "report_updated"
  | "system";

export interface PublicProfile {
  id: string;
  full_name: string;
  avatar_url: string | null;
}

export interface Profile extends PublicProfile {
  email: string;
  campus_id: string | null;
  department: string | null;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface BaseReport {
  id: string;
  user_id: string;
  item_name: string;
  category: string;
  description: string;
  image_url: string | null;
  identifying_details: string | null;
  color: string | null;
  brand: string | null;
  model: string | null;
  status: ReportStatus;
  is_flagged: boolean;
  created_at: string;
  updated_at: string;
  reporter?: PublicProfile | null;
}

export interface LostReport extends BaseReport {
  last_seen_location: string;
  date_lost: string;
}

export interface FoundReport extends BaseReport {
  found_location: string;
  date_found: string;
}

export interface UnifiedReport {
  id: string;
  type: ReportType;
  user_id: string;
  item_name: string;
  category: string;
  description: string;
  location: string;
  report_date: string;
  image_url: string | null;
  identifying_details: string | null;
  color: string | null;
  brand: string | null;
  model: string | null;
  status: ReportStatus;
  is_flagged: boolean;
  created_at: string;
  updated_at: string;
  reporter?: PublicProfile | null;
}

export interface ScoreBreakdown {
  nameScore: number;
  descriptionScore: number;
  categoryScore: number;
  locationScore: number;
  dateScore: number;
  attributeBonus: number;
  matchedAttributes: string[];
}

export interface PotentialMatch {
  id: string;
  lost_report_id: string;
  found_report_id: string;
  similarity_score: number;
  confidence_level: ConfidenceLevel;
  score_breakdown: ScoreBreakdown;
  matching_reasons: string[];
  common_keywords: string[];
  status: MatchStatus;
  created_at: string;
  updated_at: string;
  lost_report?: LostReport | null;
  found_report?: FoundReport | null;
}

export interface ClaimRequest {
  id: string;
  match_id: string | null;
  lost_report_id: string | null;
  found_report_id: string;
  claimant_id: string;
  identifying_proof: string;
  additional_notes: string | null;
  status: ClaimStatus;
  reviewed_by: string | null;
  reviewer_note: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
  found_report?: FoundReport | null;
  lost_report?: LostReport | null;
  claimant?: PublicProfile | null;
}

export interface Notification {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  message: string;
  link: string | null;
  is_read: boolean;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface ContentFlag {
  id: string;
  reporter_id: string;
  report_type: ReportType;
  report_id: string;
  reason: string;
  details: string | null;
  status: FlagStatus;
  reviewed_by: string | null;
  created_at: string;
  updated_at: string;
  reporter?: PublicProfile | null;
}

export interface PlatformStats {
  totalLost: number;
  totalFound: number;
  totalMatches: number;
  recoveredItems: number;
  configured: boolean;
}
