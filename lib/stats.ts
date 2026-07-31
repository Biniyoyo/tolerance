/**
 * The measurement-of-the-measurement.
 *
 * Given the same face measured across several plausible variants (relit copies and
 * generated captures), these functions answer the only question that matters:
 * *how much does this number move when nothing about the skin changed?*
 *
 * Everything here is deterministic and unit-tested. No thresholds are invented at
 * render time; they live in TRUST_THRESHOLDS below and are published in the app's
 * methodology page.
 */

import type { Dispersion, TrustLevel } from "./types";

/**
 * Trust bands, expressed on the engine's raw 1-100 score scale.
 *
 * Rationale, stated plainly so a reader can disagree with it: cosmetic efficacy is
 * commonly advertised in the ~20% range. A metric can only support a claim of that
 * size if its own measurement noise is comfortably smaller. We therefore treat the
 * *minimum detectable change* (twice the half-width of the observed interval) as
 * the bar, and compare it to a 20-point reference effect.
 */
export const TRUST_THRESHOLDS = {
  /** Reference effect size that consumer claims are typically made at. */
  referenceEffect: 20,
  /** MDC below this fraction of the reference effect => trustworthy. */
  trustworthyFraction: 0.25,
  /** MDC below this fraction => borderline; at or above => noise. */
  borderlineFraction: 0.5,
} as const;

export function mean(xs: number[]): number {
  if (xs.length === 0) return NaN;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

/** Sample standard deviation (n-1). Returns 0 for a single observation. */
export function stdev(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  const ss = xs.reduce((a, x) => a + (x - m) ** 2, 0);
  return Math.sqrt(ss / (xs.length - 1));
}

/**
 * The smallest change that could be distinguished from measurement noise.
 * We use the full observed range as the interval, which is deliberately
 * conservative for small n: with three captures we cannot honestly claim a tight
 * confidence interval, so we report what we actually saw.
 */
export function minimumDetectableChange(xs: number[]): number {
  if (xs.length < 2) return NaN;
  return Math.max(...xs) - Math.min(...xs);
}

/** Engine scores run 1-100; readings sitting on a rail are not measurements. */
export const SCALE_MIN = 1;
export const SCALE_MAX = 100;

/**
 * A metric pinned to the top (or bottom) of its scale on every variant looks
 * perfectly stable and is in fact telling you nothing: the estimator has run out
 * of range. Reporting that as "trustworthy" would be precisely the overclaim this
 * project exists to expose, so saturation is detected and named.
 */
export function isSaturated(values: number[]): boolean {
  if (values.length === 0) return false;
  return (
    values.every((v) => v >= SCALE_MAX - 1e-6) || values.every((v) => v <= SCALE_MIN + 1e-6)
  );
}

export function classifyTrust(mdc: number, values: number[] = []): TrustLevel {
  const { referenceEffect, trustworthyFraction, borderlineFraction } = TRUST_THRESHOLDS;
  if (isSaturated(values)) return "saturated";
  if (!Number.isFinite(mdc)) return "borderline";
  if (mdc < referenceEffect * trustworthyFraction) return "trustworthy";
  if (mdc < referenceEffect * borderlineFraction) return "borderline";
  return "noise";
}

/** Summarise one metric across variants. */
export function disperse(metric: string, values: number[]): Dispersion {
  const finite = values.filter((v) => Number.isFinite(v));
  const mdc = minimumDetectableChange(finite);
  const lo = finite.length ? Math.min(...finite) : NaN;
  const hi = finite.length ? Math.max(...finite) : NaN;
  return {
    metric,
    n: finite.length,
    mean: mean(finite),
    min: lo,
    max: hi,
    spread: Number.isFinite(mdc) ? mdc : 0,
    sd: stdev(finite),
    halfWidth: Number.isFinite(mdc) ? mdc / 2 : 0,
    trust: classifyTrust(mdc, finite),
  };
}

/**
 * Plain-language verdict for one metric. This is the product's actual advice, so
 * it must never overstate: we say what moved, and what that means for a user
 * deciding whether a product "worked".
 */
export function verdictFor(d: Dispersion): string {
  const spread = d.spread.toFixed(1);
  switch (d.trust) {
    case "trustworthy":
      return `Moved ${spread} points across ${d.n} captures of the same face. Small enough that a real change would stand out — you can follow this one over time.`;
    case "borderline":
      return `Moved ${spread} points with nothing about the skin changing. Treat single readings with caution; only large, repeated shifts mean anything.`;
    case "noise":
      return `Moved ${spread} points across ${d.n} captures taken seconds apart, with nothing about the skin changing. A single reading of this number tells you almost nothing.`;
    case "saturated":
      return `Returned the same value at the very top or bottom of the scale on all ${d.n} captures. That is not stability — the score has run out of range here, so it cannot show improvement or decline either way.`;
  }
}

/** Round for display without pretending to more precision than we have. */
export function fmt(x: number, dp = 1): string {
  return Number.isFinite(x) ? x.toFixed(dp) : "—";
}
