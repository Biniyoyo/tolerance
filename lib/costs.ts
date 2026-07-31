/**
 * Unit costs, read from the live `GET /s2s/v2.0/credit/feature-cost` endpoint on
 * 2026-07-29 (full 98-SKU dump kept in the project's internal notes).
 *
 * The strategic shape of this price list is the reason TOLERANCE exists:
 * measurement is expensive and generation is cheap. That asymmetry is what makes
 * "measure the measurement" affordable at all — we can buy 81 plausible captures
 * of a face for 1 unit, then spend the real money re-measuring them.
 */

export type Feature =
  | "skin-analysis"
  | "face-attr-analysis"
  | "skin-tone-analysis"
  | "lighting"
  | "image-to-video"
  | "sod"
  | "hair-style"
  | "hair-color"
  | "hair-bang"
  | "makeup-vto"
  | "face-reshape"
  | "face-lift"
  | "text-to-image";

/** Units per *successful* task. Failures cost nothing. */
export const UNIT_COST: Record<Feature, number> = {
  // Measurement — expensive.
  "skin-analysis": 9, // SD, 1-4 concerns. 5-8 = 12, HD 1-4 = 12, HD 9-12 = 20.
  "face-attr-analysis": 10, // 1-5 features. 6-14 = 20, 15-28 = 30.
  "skin-tone-analysis": 20,
  // Generation — cheap.
  lighting: 2,
  "image-to-video": 1, // 480p/5s. 720p = 2, 1080p = 3.
  sod: 1,
  "hair-style": 1,
  "hair-color": 1,
  "hair-bang": 1,
  "makeup-vto": 1,
  "face-reshape": 1,
  "face-lift": 1,
  "text-to-image": 1,
};

/** Skin Analysis is tiered by how many concerns you request. */
export function skinAnalysisCost(concernCount: number, hd = false): number {
  const bandsSD = [9, 12, 14, 16];
  const bandsHD = [12, 16, 20, 22];
  const band = Math.min(Math.ceil(concernCount / 4) - 1, 3);
  return (hd ? bandsHD : bandsSD)[Math.max(band, 0)];
}

/** Face Attribute & Ratio Analysis is tiered by requested feature count. */
export function faceAttrCost(featureCount: number): number {
  if (featureCount <= 5) return 10;
  if (featureCount <= 14) return 20;
  return 30;
}
