export const ITEM_CATEGORIES = [
  "Electronics",
  "Bottles & Drinkware",
  "ID Cards & Wallets",
  "Keys & Access Badges",
  "Bags & Backpacks",
  "Books & Stationery",
  "Clothing & Accessories",
  "Glasses & Eyewear",
  "Sports & Fitness",
  "Other",
] as const;

export const CAMPUS_LOCATIONS = [
  "Main Campus Library",
  "Student Union Building",
  "Science & Engineering Hall",
  "Central Cafeteria",
  "Athletic & Recreation Center",
  "Arts & Humanities Wing",
  "North Residence Halls",
  "South Parking & Transit Hub",
  "Auditorium & Lecture Complex",
  "Campus Quad",
] as const;

export const REPORT_STATUS_LABELS: Record<string, string> = {
  active: "Active",
  matched: "Potential Match",
  claimed: "Recovered / Claimed",
  closed: "Closed",
};

export const CLAIM_STATUS_LABELS: Record<string, string> = {
  pending: "Pending Review",
  approved: "Approved",
  rejected: "Rejected",
};

export const CONFIDENCE_THRESHOLDS = {
  high: 75,
  medium: 52,
  low: 35,
} as const;

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
export const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const FLAG_REASONS = [
  "Spam or fake listing",
  "Inappropriate or offensive content",
  "Contains sensitive personal data",
  "Duplicate submission",
  "Suspicious or misleading claim",
] as const;
