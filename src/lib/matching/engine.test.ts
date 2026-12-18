import { describe, expect, it } from "vitest";
import {
  computeDateProximity,
  computeLocationSimilarity,
  computeTextSimilarity,
  defaultMatcher,
  normalizeAndTokenize,
} from "@/lib/matching/engine";
import type { FoundReport, LostReport } from "@/types/database";

const baseLost: LostReport = {
  id: "lost-1",
  user_id: "user-a",
  item_name: "Black Nike Water Bottle",
  category: "Bottles & Drinkware",
  description:
    "Matte black insulated Nike hyperfuel water bottle with small scratch near cap",
  last_seen_location: "Main Campus Library",
  date_lost: "2026-12-16",
  image_url: null,
  identifying_details: "Small dent on bottom rim",
  color: "Black",
  brand: "Nike",
  model: null,
  status: "active",
  is_flagged: false,
  created_at: "2026-12-16T10:00:00Z",
  updated_at: "2026-12-16T10:00:00Z",
};

const matchingFound: FoundReport = {
  id: "found-1",
  user_id: "user-b",
  item_name: "Black Water Bottle",
  category: "Bottles & Drinkware",
  description:
    "Found a matte black insulated Nike water bottle on the 2nd floor study table",
  found_location: "College Library 2nd Floor",
  date_found: "2026-12-17",
  image_url: null,
  identifying_details: null,
  color: "Black",
  brand: "Nike",
  model: null,
  status: "active",
  is_flagged: false,
  created_at: "2026-12-17T09:00:00Z",
  updated_at: "2026-12-17T09:00:00Z",
};

const unrelatedFound: FoundReport = {
  id: "found-2",
  user_id: "user-c",
  item_name: "Silver MacBook Pro Charger",
  category: "Electronics",
  description: "White USB-C 96W Apple power adapter left in lecture hall",
  found_location: "Science & Engineering Hall",
  date_found: "2026-12-17",
  image_url: null,
  identifying_details: null,
  color: "White",
  brand: "Apple",
  model: "96W USB-C",
  status: "active",
  is_flagged: false,
  created_at: "2026-12-17T12:00:00Z",
  updated_at: "2026-12-17T12:00:00Z",
};

describe("Matching Engine", () => {
  it("normalizes, singularizes, and filters stopwords", () => {
    const tokens = normalizeAndTokenize("Lost my black water bottles near the library");
    expect(tokens).toContain("black");
    expect(tokens).toContain("water");
    expect(tokens).toContain("bottle");
    expect(tokens).toContain("library");
    expect(tokens).not.toContain("the");
    expect(tokens).not.toContain("lost");
  });

  it("scores the canonical campus water bottle pair as a high-confidence match", () => {
    const result = defaultMatcher.scorePair(baseLost, matchingFound);
    expect(result.similarityScore).toBeGreaterThanOrEqual(75);
    expect(result.confidenceLevel).toBe("high");
    expect(result.commonKeywords).toEqual(
      expect.arrayContaining(["black", "water", "bottle", "nike"])
    );
    expect(result.matchingReasons.length).toBeGreaterThanOrEqual(3);
  });

  it("scores unrelated items well below matching threshold", () => {
    const result = defaultMatcher.scorePair(baseLost, unrelatedFound);
    expect(result.similarityScore).toBeLessThan(35);
    expect(result.confidenceLevel).toBe("low");
  });

  it("handles minor typos with fuzzy token alignment", () => {
    const sim = computeTextSimilarity("iPhon 15 Pro", "Apple iPhone 15 Pro");
    expect(sim.score).toBeGreaterThan(60);
  });

  it("applies color conflict penalty when explicit colors differ", () => {
    const redFound: FoundReport = {
      ...matchingFound,
      id: "found-red",
      item_name: "Red Water Bottle",
      color: "Red",
      description: "Bright red water bottle found at library",
    };
    const blackResult = defaultMatcher.scorePair(baseLost, matchingFound);
    const redResult = defaultMatcher.scorePair(baseLost, redFound);
    expect(blackResult.similarityScore - redResult.similarityScore).toBeGreaterThan(15);
  });

  it("scores location and date proximity accurately", () => {
    expect(
      computeLocationSimilarity("Main Campus Library", "College Library 2nd Floor")
    ).toBeGreaterThan(40);
    expect(computeDateProximity("2026-12-16", "2026-12-16").score).toBe(100);
    expect(computeDateProximity("2026-12-16", "2026-12-17").score).toBe(94);
    // Found 10 days before it was lost should score 0
    expect(computeDateProximity("2026-12-16", "2026-12-06").score).toBe(0);
  });

  it("always clamps similarity score between 0 and 100", () => {
    const exactMatch: FoundReport = {
      ...matchingFound,
      item_name: baseLost.item_name,
      description: baseLost.description,
      found_location: baseLost.last_seen_location,
      date_found: baseLost.date_lost,
      identifying_details: baseLost.identifying_details,
      model: "Hyperfuel",
    };
    const lostWithModel = { ...baseLost, model: "Hyperfuel" };
    const result = defaultMatcher.scorePair(lostWithModel, exactMatch);
    expect(result.similarityScore).toBeLessThanOrEqual(100);
    expect(result.similarityScore).toBeGreaterThanOrEqual(0);
  });
});
