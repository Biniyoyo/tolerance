/** Shared types for TOLERANCE. */

/** A single skin concern measured by AI Skin Analysis. */
export type SkinConcern =
  | "redness"
  | "oiliness"
  | "radiance"
  | "texture"
  | "acne"
  | "moisture"
  | "pore"
  | "wrinkle";

/** One measurement of one image: concern -> scores. */
export interface SkinReading {
  /** Raw engine score, 1-100, higher = healthier. */
  raw: Partial<Record<SkinConcern, number>>;
  /** Consumer-facing score, deliberately flattered by the vendor. */
  ui: Partial<Record<SkinConcern, number>>;
}

/**
 * Facial ratios as returned by AI Face Attribute & Ratio Analysis.
 * Verified live: horizontal_third [31,31,38], vertical_fifth [25,18,28,17,12],
 * face_aspect_ratio [1,1.244], eye aspect ratios [1,3.457].
 */
export interface FacialRatio {
  horizontal_third?: number[];
  vertical_fifth?: number[];
  face_aspect_ratio?: number[];
  left_eye_aspect_ratio?: number[];
  right_eye_aspect_ratio?: number[];
  left_eyebrow_arch_to_eyebrow_width?: number[];
  right_eyebrow_arch_to_eyebrow_width?: number[];
}

export interface FaceQuality {
  has_face: boolean;
  area?: string;
  frontal?: string;
  lighting?: string;
  faceangle?: string;
}

/**
 * How a variant image was produced from the enrolment photo. This is the
 * provenance label that keeps our claims honest: `relight` is a real operator
 * applied to the real file; `frame` is a *generated* plausible capture.
 */
export type VariantKind = "original" | "relight" | "frame";

export interface Variant {
  id: string;
  kind: VariantKind;
  /** Human-readable provenance, shown in the UI next to every number. */
  provenance: string;
  imagePath: string;
  skin?: SkinReading;
  ratios?: FacialRatio;
  quality?: FaceQuality;
}

/** Per-metric variance across variants — the core output of the instrument. */
export interface Dispersion {
  metric: string;
  n: number;
  mean: number;
  min: number;
  max: number;
  /** max - min, on the raw score scale. */
  spread: number;
  /** Sample standard deviation. */
  sd: number;
  /** Half-width of the reported interval (we report mean +/- halfWidth). */
  halfWidth: number;
  /** Verdict on whether a user should trust this metric's movement. */
  trust: TrustLevel;
}

export type TrustLevel = "trustworthy" | "borderline" | "noise" | "saturated";

/** A scored beauty canon. */
export interface CanonVerdict {
  canonId: string;
  canonName: string;
  /** 0-100 conformance to this canon's ideal. */
  conformance: number;
  /** Percentile-style presentation of conformance, always shown with a range. */
  percentile: number;
  /** Half-width of the percentile interval, derived from variant dispersion. */
  percentileHalfWidth: number;
  /** Which measured quantities drove this verdict. */
  contributions: { label: string; ideal: string; measured: string; penalty: number }[];
}

export interface Dossier {
  id: string;
  label: string;
  /** True when every face in this dossier is synthetic. */
  synthetic: boolean;
  variants: Variant[];
  skinDispersion: Dispersion[];
  canonVerdicts: CanonVerdict[];
  /** Units actually spent producing this dossier. */
  unitsSpent: number;
  builtAt: string;
}
