import { describe, it, expect } from "vitest";
import {
  mean,
  stdev,
  minimumDetectableChange,
  classifyTrust,
  disperse,
  TRUST_THRESHOLDS,
} from "../lib/stats";
import { CANONS, scoreAllCanons, verdictSpread, REQUIRED_FEATURES } from "../lib/canons";
import { skinAnalysisCost, faceAttrCost, UNIT_COST } from "../lib/costs";
import type { FacialRatio } from "../lib/types";

/**
 * These fixtures are REAL API responses captured on 2026-07-30, not invented
 * numbers. Keeping them in the test suite means the engine is always checked
 * against measurements we can point at.
 */
const REAL_FACE: FacialRatio = {
  horizontal_third: [31, 31, 38],
  vertical_fifth: [25, 18, 28, 17, 12],
  face_aspect_ratio: [1, 1.244],
  left_eye_aspect_ratio: [1, 3.457],
  right_eye_aspect_ratio: [1, 3.511],
};

/** Raw redness scores across three frames of one generated clip. */
const REAL_REDNESS = [57, 63, 61];
/** Raw texture scores across the same three frames. */
const REAL_TEXTURE = [98, 98, 97];

describe("descriptive statistics", () => {
  it("computes mean and sample stdev", () => {
    expect(mean([1, 2, 3])).toBe(2);
    expect(stdev([2, 2, 2])).toBe(0);
    expect(stdev([1, 3])).toBeCloseTo(1.414, 3);
  });

  it("returns 0 stdev and NaN MDC for a single observation", () => {
    expect(stdev([5])).toBe(0);
    expect(minimumDetectableChange([5])).toBeNaN();
  });

  it("handles an empty series without throwing", () => {
    const d = disperse("empty", []);
    expect(d.n).toBe(0);
    expect(d.spread).toBe(0);
  });
});

describe("trust classification", () => {
  it("uses published thresholds, not magic numbers", () => {
    const { referenceEffect, trustworthyFraction, borderlineFraction } = TRUST_THRESHOLDS;
    expect(classifyTrust(referenceEffect * trustworthyFraction - 0.01)).toBe("trustworthy");
    expect(classifyTrust(referenceEffect * borderlineFraction - 0.01)).toBe("borderline");
    expect(classifyTrust(referenceEffect * borderlineFraction + 0.01)).toBe("noise");
  });

  it("classifies our measured texture as trustworthy and redness as not", () => {
    // The empirical claim the whole product rests on.
    const texture = disperse("texture", REAL_TEXTURE);
    const redness = disperse("redness", REAL_REDNESS);
    expect(texture.spread).toBeLessThan(2);
    expect(texture.trust).toBe("trustworthy");
    expect(redness.spread).toBeGreaterThanOrEqual(6);
    expect(redness.trust).not.toBe("trustworthy");
  });
});

describe("canon scoring", () => {
  it("scores every canon from a real measured face", () => {
    const scored = scoreAllCanons(REAL_FACE);
    expect(scored.length).toBe(CANONS.length);
    for (const s of scored) {
      expect(s.conformance).toBeGreaterThanOrEqual(0);
      expect(s.conformance).toBeLessThanOrEqual(100);
      expect(s.contributions.length).toBeGreaterThan(0);
    }
  });

  it("produces materially different verdicts for one immutable face", () => {
    // This is the headline claim: same bones, different verdicts.
    const scored = scoreAllCanons(REAL_FACE);
    expect(verdictSpread(scored)).toBeGreaterThan(15);
  });

  it("gives a perfectly canonical face full marks on the thirds", () => {
    const ideal: FacialRatio = { horizontal_third: [100 / 3, 100 / 3, 100 / 3] };
    const thirds = CANONS.find((c) => c.id === "neoclassical-thirds")!;
    expect(thirds.score(ideal)!.conformance).toBeCloseTo(100, 5);
  });

  it("returns null rather than guessing when inputs are missing", () => {
    for (const canon of CANONS) expect(canon.score({})).toBeNull();
  });

  it("never lets conformance escape 0-100 for absurd input", () => {
    const absurd: FacialRatio = {
      horizontal_third: [0, 0, 100],
      vertical_fifth: [0, 0, 0, 0, 100],
      face_aspect_ratio: [1, 99],
      left_eye_aspect_ratio: [1, 1],
      right_eye_aspect_ratio: [1, 99],
    };
    for (const s of scoreAllCanons(absurd)) {
      expect(s.conformance).toBeGreaterThanOrEqual(0);
      expect(s.conformance).toBeLessThanOrEqual(100);
    }
  });
});

describe("citation integrity (the honesty contract)", () => {
  it("every canon carries at least one citation and a status", () => {
    for (const c of CANONS) {
      expect(c.citations.length).toBeGreaterThan(0);
      expect(c.citations.every((x) => x.text.trim().length > 20)).toBe(true);
      expect(["anthropometric", "prescriptive", "vernacular"]).toContain(c.status);
    }
  });

  it("every canon explains exactly how the claim became arithmetic", () => {
    for (const c of CANONS) expect(c.encoding.length).toBeGreaterThan(40);
  });

  it("non-anthropometric canons must carry a caveat", () => {
    for (const c of CANONS) {
      if (c.status !== "anthropometric") expect(c.caveat && c.caveat.length > 20).toBe(true);
    }
  });
});

describe("unit costs (budget discipline)", () => {
  it("prices the tiered analysis SKUs correctly", () => {
    expect(skinAnalysisCost(4)).toBe(9);
    expect(skinAnalysisCost(8)).toBe(12);
    expect(skinAnalysisCost(4, true)).toBe(12);
    expect(faceAttrCost(4)).toBe(10);
    expect(faceAttrCost(10)).toBe(20);
    expect(faceAttrCost(20)).toBe(30);
  });

  it("keeps generation cheap relative to measurement — the premise of the product", () => {
    expect(UNIT_COST["image-to-video"]).toBeLessThan(UNIT_COST["skin-analysis"]);
    expect(UNIT_COST["lighting"]).toBeLessThan(UNIT_COST["face-attr-analysis"]);
  });

  it("requests exactly the features the canons need", () => {
    expect(REQUIRED_FEATURES.length).toBeLessThanOrEqual(5); // stays in the 10u tier
  });
});

describe("saturation (a metric on the rail is not a stable metric)", () => {
  it("flags a score pinned to the ceiling rather than calling it trustworthy", () => {
    // Real readings: this subject's redness returned exactly 100.0 on all four
    // variants. Zero spread, but the estimator has simply run out of range.
    const d = disperse("redness", [100, 100, 100, 100]);
    expect(d.spread).toBe(0);
    expect(d.trust).toBe("saturated");
    expect(d.trust).not.toBe("trustworthy");
  });

  it("flags the floor too", () => {
    expect(disperse("x", [1, 1, 1]).trust).toBe("saturated");
  });

  it("does not mistake genuinely stable mid-scale readings for saturation", () => {
    expect(disperse("texture", [98, 98, 97]).trust).toBe("trustworthy");
  });
});
