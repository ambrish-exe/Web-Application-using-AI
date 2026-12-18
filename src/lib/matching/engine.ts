import { CONFIDENCE_THRESHOLDS } from "@/lib/constants";
import type {
  ConfidenceLevel,
  FoundReport,
  LostReport,
  ScoreBreakdown,
} from "@/types/database";

export interface MatchingWeights {
  name: number;
  description: number;
  category: number;
  location: number;
  date: number;
}

export interface MatchingConfig {
  weights: MatchingWeights;
  minScoreThreshold: number;
}

export interface MatchCandidateResult {
  lostReportId: string;
  foundReportId: string;
  similarityScore: number;
  confidenceLevel: ConfidenceLevel;
  scoreBreakdown: ScoreBreakdown;
  matchingReasons: string[];
  commonKeywords: string[];
}

export interface MatcherProvider {
  readonly name: string;
  scorePair(
    lost: LostReport,
    found: FoundReport,
    config?: Partial<MatchingConfig>
  ): MatchCandidateResult;
}

const DEFAULT_WEIGHTS: MatchingWeights = {
  name: parseWeight(process.env.MATCH_WEIGHT_NAME, 0.3),
  description: parseWeight(process.env.MATCH_WEIGHT_DESCRIPTION, 0.25),
  category: parseWeight(process.env.MATCH_WEIGHT_CATEGORY, 0.15),
  location: parseWeight(process.env.MATCH_WEIGHT_LOCATION, 0.15),
  date: parseWeight(process.env.MATCH_WEIGHT_DATE, 0.15),
};

function parseWeight(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const num = Number(raw);
  return Number.isFinite(num) && num >= 0 && num <= 1 ? num : fallback;
}

export function getDefaultMatchingConfig(): MatchingConfig {
  const rawThreshold = Number(process.env.MATCH_MIN_SCORE_THRESHOLD);
  const minScoreThreshold =
    Number.isFinite(rawThreshold) && rawThreshold >= 0 && rawThreshold <= 100
      ? rawThreshold
      : CONFIDENCE_THRESHOLDS.low;

  const sum =
    DEFAULT_WEIGHTS.name +
    DEFAULT_WEIGHTS.description +
    DEFAULT_WEIGHTS.category +
    DEFAULT_WEIGHTS.location +
    DEFAULT_WEIGHTS.date;

  // Normalize weights if environment overrides do not sum to 1
  const divisor = sum > 0 ? sum : 1;
  return {
    weights: {
      name: DEFAULT_WEIGHTS.name / divisor,
      description: DEFAULT_WEIGHTS.description / divisor,
      category: DEFAULT_WEIGHTS.category / divisor,
      location: DEFAULT_WEIGHTS.location / divisor,
      date: DEFAULT_WEIGHTS.date / divisor,
    },
    minScoreThreshold,
  };
}

const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "by",
  "for",
  "from",
  "found",
  "had",
  "has",
  "have",
  "i",
  "in",
  "is",
  "it",
  "its",
  "item",
  "last",
  "lost",
  "my",
  "near",
  "of",
  "on",
  "or",
  "placed",
  "left",
  "reported",
  "seen",
  "some",
  "someone",
  "that",
  "the",
  "their",
  "there",
  "this",
  "to",
  "was",
  "with",
  "around",
  "inside",
  "outside",
  "table",
  "floor",
  "building",
  "campus",
  "college",
]);

const KNOWN_COLORS = new Set([
  "black",
  "white",
  "silver",
  "gray",
  "grey",
  "blue",
  "navy",
  "red",
  "crimson",
  "green",
  "olive",
  "yellow",
  "gold",
  "pink",
  "purple",
  "orange",
  "brown",
  "tan",
  "beige",
  "clear",
  "transparent",
  "matte",
  "stainless",
]);

const KNOWN_BRANDS = new Set([
  "nike",
  "adidas",
  "puma",
  "apple",
  "iphone",
  "ipad",
  "macbook",
  "airpods",
  "samsung",
  "galaxy",
  "sony",
  "bose",
  "jbl",
  "anker",
  "dell",
  "hp",
  "lenovo",
  "asus",
  "acer",
  "logitech",
  "hydroflask",
  "yeti",
  "stanley",
  "nalgene",
  "contigo",
  "thermos",
  "jansport",
  "herschel",
  "northface",
  "patagonia",
  "rayban",
  "oakley",
  "casio",
  "texas",
]);

const TOKEN_SYNONYMS: Record<string, string> = {
  grey: "gray",
  thermos: "bottle",
  flask: "bottle",
  hydroflask: "bottle",
  tumbler: "bottle",
  earbuds: "earphones",
  airpods: "earphones",
  headphones: "earphones",
  rucksack: "backpack",
  bagpack: "backpack",
  knapsack: "backpack",
  cellphone: "phone",
  smartphone: "phone",
  mobile: "phone",
  spectacles: "glasses",
  eyeglasses: "glasses",
  sunglasses: "glasses",
  notebook: "book",
  textbook: "book",
  hall: "building",
  bldg: "building",
  lib: "library",
  cafe: "cafeteria",
  canteen: "cafeteria",
  dorm: "residence",
  dorms: "residence",
  gym: "athletic",
};

function singularize(token: string): string {
  if (token.length > 4 && token.endsWith("ies")) {
    return `${token.slice(0, -3)}y`;
  }
  if (
    token.length > 3 &&
    token.endsWith("s") &&
    !token.endsWith("ss") &&
    !token.endsWith("us")
  ) {
    return token.slice(0, -1);
  }
  return token;
}

export function normalizeAndTokenize(text: string | null | undefined): string[] {
  if (!text) return [];
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/-/g, " ");

  const tokens = cleaned
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t))
    .map((t) => singularize(t))
    .map((t) => TOKEN_SYNONYMS[t] ?? t);

  return Array.from(new Set(tokens));
}

export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  const curr = new Array<number>(b.length + 1);

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost
      );
    }
    for (let j = 0; j <= b.length; j++) {
      prev[j] = curr[j];
    }
  }
  return prev[b.length];
}

export function tokenSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  if (a.includes(b) || b.includes(a)) {
    const minLen = Math.min(a.length, b.length);
    const maxLen = Math.max(a.length, b.length);
    if (minLen >= 3) return minLen / maxLen;
  }
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 0;
  const dist = levenshteinDistance(a, b);
  const ratio = 1 - dist / maxLen;
  return ratio >= 0.72 ? ratio : 0;
}

export function computeTextSimilarity(
  textA: string,
  textB: string
): { score: number; matchedKeywords: string[] } {
  const tokensA = normalizeAndTokenize(textA);
  const tokensB = normalizeAndTokenize(textB);

  if (tokensA.length === 0 || tokensB.length === 0) {
    return { score: 0, matchedKeywords: [] };
  }

  const setB = new Set(tokensB);
  const exactMatches = tokensA.filter((t) => setB.has(t));
  const unionSize = new Set([...tokensA, ...tokensB]).size;
  const jaccard = unionSize > 0 ? exactMatches.length / unionSize : 0;

  // Fuzzy token alignment (handles minor spelling differences & partial overlaps)
  let fuzzySumA = 0;
  const fuzzyMatched = new Set<string>(exactMatches);

  for (const ta of tokensA) {
    let best = 0;
    for (const tb of tokensB) {
      const sim = tokenSimilarity(ta, tb);
      if (sim > best) best = sim;
      if (sim >= 0.8 && ta !== tb) {
        fuzzyMatched.add(ta);
      }
    }
    fuzzySumA += best;
  }

  let fuzzySumB = 0;
  for (const tb of tokensB) {
    let best = 0;
    for (const ta of tokensA) {
      const sim = tokenSimilarity(tb, ta);
      if (sim > best) best = sim;
    }
    fuzzySumB += best;
  }

  const fuzzyAvg =
    (fuzzySumA / tokensA.length + fuzzySumB / tokensB.length) / 2;

  const blended = Math.min(1, 0.45 * jaccard + 0.55 * fuzzyAvg);
  return {
    score: Number((blended * 100).toFixed(2)),
    matchedKeywords: Array.from(fuzzyMatched),
  };
}

export function computeLocationSimilarity(locA: string, locB: string): number {
  const normA = locA.trim().toLowerCase();
  const normB = locB.trim().toLowerCase();
  if (!normA || !normB) return 0;
  if (normA === normB) return 100;
  if (normA.includes(normB) || normB.includes(normA)) return 88;

  const { score } = computeTextSimilarity(locA, locB);
  return score;
}

export function computeDateProximity(
  dateLostStr: string,
  dateFoundStr: string
): { score: number; diffDays: number } {
  const lostTime = Date.parse(dateLostStr);
  const foundTime = Date.parse(dateFoundStr);
  if (Number.isNaN(lostTime) || Number.isNaN(foundTime)) {
    return { score: 50, diffDays: 0 };
  }

  const diffDays = Math.round((foundTime - lostTime) / (1000 * 60 * 60 * 24));

  // Found slightly before reported loss date (e.g. off-by-one timezone/recall)
  if (diffDays < -2) {
    return { score: 0, diffDays };
  }
  if (diffDays < 0) {
    return { score: 45, diffDays };
  }

  if (diffDays === 0) return { score: 100, diffDays };
  if (diffDays === 1) return { score: 94, diffDays };
  if (diffDays <= 3) return { score: 85, diffDays };
  if (diffDays <= 7) return { score: 70, diffDays };
  if (diffDays <= 14) return { score: 50, diffDays };
  if (diffDays <= 30) return { score: 28, diffDays };
  return { score: 10, diffDays };
}

function extractAttributes(report: LostReport | FoundReport) {
  const combined = `${report.item_name} ${report.description} ${
    report.identifying_details ?? ""
  } ${report.color ?? ""} ${report.brand ?? ""} ${report.model ?? ""}`.toLowerCase();

  const tokens = combined.replace(/[^a-z0-9\s-]/g, " ").split(/\s+/);
  const colors = new Set<string>();
  const brands = new Set<string>();

  if (report.color) {
    normalizeAndTokenize(report.color).forEach((c) => colors.add(c));
  }
  if (report.brand) {
    normalizeAndTokenize(report.brand).forEach((b) => brands.add(b));
  }

  for (const t of tokens) {
    const normalized = TOKEN_SYNONYMS[t] ?? t;
    if (KNOWN_COLORS.has(normalized)) colors.add(normalized);
    if (KNOWN_BRANDS.has(normalized)) brands.add(normalized);
  }

  const model = report.model?.trim().toLowerCase() || "";

  return { colors, brands, model };
}

export function determineConfidenceLevel(score: number): ConfidenceLevel {
  if (score >= CONFIDENCE_THRESHOLDS.high) return "high";
  if (score >= CONFIDENCE_THRESHOLDS.medium) return "medium";
  return "low";
}

export class WeightedTextMatcher implements MatcherProvider {
  readonly name = "weighted-text-matcher-v1";

  scorePair(
    lost: LostReport,
    found: FoundReport,
    overrideConfig?: Partial<MatchingConfig>
  ): MatchCandidateResult {
    const defaults = getDefaultMatchingConfig();
    const weights = overrideConfig?.weights ?? defaults.weights;

    // 1. Item Name Similarity (30%)
    const nameSim = computeTextSimilarity(lost.item_name, found.item_name);

    // 2. Description & Identifying Details Similarity (25%)
    const lostDescFull = [
      lost.description,
      lost.identifying_details,
      lost.color,
      lost.brand,
      lost.model,
    ]
      .filter(Boolean)
      .join(" ");
    const foundDescFull = [
      found.description,
      found.identifying_details,
      found.color,
      found.brand,
      found.model,
    ]
      .filter(Boolean)
      .join(" ");
    const descSim = computeTextSimilarity(lostDescFull, foundDescFull);

    // 3. Category Match (15%)
    const sameCategory =
      lost.category.trim().toLowerCase() === found.category.trim().toLowerCase();
    const categoryScore = sameCategory
      ? 100
      : lost.category === "Other" || found.category === "Other"
      ? 35
      : 0;

    // 4. Location Similarity (15%)
    const locationScore = computeLocationSimilarity(
      lost.last_seen_location,
      found.found_location
    );

    // 5. Date Proximity (15%)
    const { score: dateScore, diffDays } = computeDateProximity(
      lost.date_lost,
      found.date_found
    );

    // 6. Distinctive Attributes (Color, Brand, Model)
    const lostAttrs = extractAttributes(lost);
    const foundAttrs = extractAttributes(found);
    const matchedAttributes: string[] = [];
    let attributeBonus = 0;

    const commonColors = [...lostAttrs.colors].filter((c) =>
      foundAttrs.colors.has(c)
    );
    if (commonColors.length > 0) {
      attributeBonus += 6;
      matchedAttributes.push(`Color: ${commonColors.join(", ")}`);
    } else if (
      lostAttrs.colors.size > 0 &&
      foundAttrs.colors.size > 0
    ) {
      // Explicit color conflict penalty
      attributeBonus -= 8;
    }

    const commonBrands = [...lostAttrs.brands].filter((b) =>
      foundAttrs.brands.has(b)
    );
    if (commonBrands.length > 0) {
      attributeBonus += 7;
      matchedAttributes.push(`Brand: ${commonBrands.join(", ")}`);
    }

    if (
      lostAttrs.model &&
      foundAttrs.model &&
      (lostAttrs.model === foundAttrs.model ||
        lostAttrs.model.includes(foundAttrs.model) ||
        foundAttrs.model.includes(lostAttrs.model))
    ) {
      attributeBonus += 8;
      matchedAttributes.push(`Model: ${lost.model || found.model}`);
    }

    const weightedRaw =
      nameSim.score * weights.name +
      descSim.score * weights.description +
      categoryScore * weights.category +
      locationScore * weights.location +
      dateScore * weights.date +
      attributeBonus;

    const clampedScore = Number(
      Math.max(0, Math.min(100, weightedRaw)).toFixed(2)
    );

    const commonKeywords = Array.from(
      new Set([...nameSim.matchedKeywords, ...descSim.matchedKeywords])
    ).slice(0, 12);

    const reasons: string[] = [];
    if (nameSim.score >= 45) {
      reasons.push(
        `Item name overlap (${Math.round(nameSim.score)}%): ${
          nameSim.matchedKeywords.slice(0, 4).join(", ") || "similar naming"
        }`
      );
    }
    if (sameCategory) {
      reasons.push(`Same category (${lost.category})`);
    }
    if (matchedAttributes.length > 0) {
      reasons.push(`Matching attributes: ${matchedAttributes.join(" • ")}`);
    }
    if (descSim.score >= 30 && descSim.matchedKeywords.length > 0) {
      reasons.push(
        `Shared description keywords: ${descSim.matchedKeywords
          .slice(0, 5)
          .join(", ")}`
      );
    }
    if (locationScore >= 50) {
      reasons.push(
        `Location proximity (${Math.round(locationScore)}%): "${lost.last_seen_location}" vs "${found.found_location}"`
      );
    }
    if (dateScore >= 70) {
      reasons.push(
        diffDays === 0
          ? "Reported on the exact same day"
          : `Reported within ${Math.abs(diffDays)} day${
              Math.abs(diffDays) === 1 ? "" : "s"
            }`
      );
    }

    if (reasons.length === 0) {
      reasons.push("Partial keyword and timeline overlap");
    }

    return {
      lostReportId: lost.id,
      foundReportId: found.id,
      similarityScore: clampedScore,
      confidenceLevel: determineConfidenceLevel(clampedScore),
      scoreBreakdown: {
        nameScore: nameSim.score,
        descriptionScore: descSim.score,
        categoryScore,
        locationScore,
        dateScore,
        attributeBonus,
        matchedAttributes,
      },
      matchingReasons: reasons,
      commonKeywords,
    };
  }
}

export const defaultMatcher: MatcherProvider = new WeightedTextMatcher();
