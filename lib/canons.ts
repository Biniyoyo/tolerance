/**
 * Beauty canons, encoded numerically — with citations.
 *
 * HONESTY CONTRACT (this is the whole point of the project, so it is enforced in
 * the type system rather than left to good intentions):
 *
 *  - Every canon carries a real, checkable citation. Nothing is asserted.
 *  - Every canon carries a `status` saying what kind of claim it is. An
 *    anthropometric *description* of faces is not the same kind of object as a
 *    commercial *prescription* or an internet *scorecard*, and we never let them
 *    look alike in the UI.
 *  - We report **conformance** (how closely a measured face matches the canon's
 *    stated ideal) and, separately, the **published conformity rate** (how many
 *    real measured faces meet the canon at all). We do NOT report a percentile:
 *    we have no population distribution, and inventing one would be the exact sin
 *    this project exists to expose.
 *
 * The literature does most of the work for us. Farkas measured real faces against
 * the neoclassical canons and found they apply to a small minority — and the rate
 * varies sharply by ancestry. The "ideal" was never a description of people.
 */

import type { FacialRatio } from "./types";

export type CanonStatus =
  /** A proportion documented in the peer-reviewed anthropometric literature. */
  | "anthropometric"
  /** A prescriptive ideal promoted commercially; not an empirical finding. */
  | "prescriptive"
  /** A scorecard circulated online with no peer-reviewed basis. */
  | "vernacular";

export interface Citation {
  text: string;
  url?: string;
}

export interface Canon {
  id: string;
  name: string;
  origin: string;
  status: CanonStatus;
  /** What the canon claims the ideal face looks like, in words. */
  claim: string;
  /** Exactly how we turned that claim into arithmetic. Shown in the UI. */
  encoding: string;
  citations: Citation[];
  /** Measured conformity of real faces, where published. */
  publishedConformity?: { population: string; rate: string; citation: Citation }[];
  /** Honest caveat shown alongside every verdict from this canon. */
  caveat?: string;
  /** Returns null when the required measurements are absent. */
  score: (r: FacialRatio) => CanonScore | null;
}

export interface CanonScore {
  /** 0-100: how closely the measured face matches this canon's stated ideal. */
  conformance: number;
  contributions: { label: string; ideal: string; measured: string; penalty: number }[];
}

/** Map a total deviation (in percentage points) to a 0-100 conformance. */
function conformanceFromDeviation(totalDeviation: number, tolerance: number): number {
  const c = 100 * (1 - totalDeviation / tolerance);
  return Math.max(0, Math.min(100, c));
}

const FARKAS_1985: Citation = {
  text:
    "Farkas LG, Hreczko TA, Kolar JC, Munro IR (1985). Vertical and horizontal proportions of the face in young adult North American Caucasians: revision of neoclassical canons. Plast Reconstr Surg 75: 328-338.",
};
const FARKAS_2000: Citation = {
  text:
    "Farkas LG, Forrest CR, Litsas L (2000). Revision of neoclassical facial canons in young adult Afro-Americans. Aesthetic Plast Surg 24: 179-184.",
};
const JAYARATNE_2012: Citation = {
  text:
    "Jayaratne YSN, Deutsch CK, McGrath CPJ, Zwahlen RA (2012). Are Neoclassical Canons Valid for Southern Chinese Faces? PLoS ONE 7(12): e52593.",
  url: "https://doi.org/10.1371/journal.pone.0052593",
};

export const CANONS: Canon[] = [
  {
    id: "neoclassical-thirds",
    name: "The Neoclassical Thirds",
    origin: "Renaissance art theory, formalised in 19th-century anthropometry",
    status: "anthropometric",
    claim:
      "The face divides into three equal horizontal parts: hairline to brow, brow to base of nose, base of nose to chin.",
    encoding:
      "Perfect Corp's horizontal_third returns the three sections as percentages. The canon's ideal is [33.3, 33.3, 33.3]; we sum the absolute deviation of each section and map it to conformance over a 30-point tolerance.",
    citations: [FARKAS_1985, JAYARATNE_2012],
    publishedConformity: [
      {
        population: "Southern Chinese adults",
        rate: "0% met the facial three-section canon",
        citation: JAYARATNE_2012,
      },
      {
        population: "North American Caucasian adults",
        rate: "met by only a minority; Farkas concluded the canons cannot serve as normative standards",
        citation: FARKAS_1985,
      },
    ],
    caveat:
      "This is the canon most often quoted as a beauty standard. It was tested against real faces and found to describe almost nobody.",
    score: (r) => {
      const t = r.horizontal_third;
      if (!t || t.length !== 3) return null;
      const ideal = 100 / 3;
      const contributions = t.map((v, i) => ({
        label: ["Upper third", "Middle third", "Lower third"][i],
        ideal: `${ideal.toFixed(1)}%`,
        measured: `${v}%`,
        penalty: Math.abs(v - ideal),
      }));
      const total = contributions.reduce((a, c) => a + c.penalty, 0);
      return { conformance: conformanceFromDeviation(total, 30), contributions };
    },
  },
  {
    id: "rule-of-fifths",
    name: "The Rule of Fifths",
    origin: "Classical proportion theory; the orbital canon in modern anthropometry",
    status: "anthropometric",
    claim:
      "Face width divides into five equal vertical parts, each one eye-width across.",
    encoding:
      "vertical_fifth returns the five sections as percentages. The ideal is [20, 20, 20, 20, 20]; we sum absolute deviations and map over a 40-point tolerance.",
    citations: [FARKAS_1985, FARKAS_2000, JAYARATNE_2012],
    publishedConformity: [
      {
        population: "Southern Chinese adults",
        rate: "0% met the orbital canon",
        citation: JAYARATNE_2012,
      },
      {
        population: "Afro-American adults",
        rate: "conformity substantially lower than in the original Caucasian sample",
        citation: FARKAS_2000,
      },
    ],
    caveat:
      "Conformity to this canon varies sharply by ancestry. A face that 'fails' it is not deviant; the canon was drawn from a narrow sample.",
    score: (r) => {
      const f = r.vertical_fifth;
      if (!f || f.length !== 5) return null;
      const contributions = f.map((v, i) => ({
        label: `Fifth ${i + 1}`,
        ideal: "20.0%",
        measured: `${v}%`,
        penalty: Math.abs(v - 20),
      }));
      const total = contributions.reduce((a, c) => a + c.penalty, 0);
      return { conformance: conformanceFromDeviation(total, 40), contributions };
    },
  },
  {
    id: "golden-ratio",
    name: "The Golden Ratio",
    origin: "Promoted commercially from the 1990s as a mask of ideal proportion",
    status: "prescriptive",
    claim: "The ideal face is phi (about 1.618) times as long as it is wide.",
    encoding:
      "face_aspect_ratio is returned as [width, height] normalised to width = 1. We compare the height term to 1.618 and map the absolute difference over a 0.6 tolerance.",
    citations: [
      {
        text:
          "The phi-mask proposition is a commercial and popular-science claim rather than an anthropometric finding; reviews of facial proportion note it is not supported as a measured property of attractive faces.",
      },
      FARKAS_1985,
    ],
    caveat:
      "This one is a marketing artefact wearing a mathematician's clothes. It is included precisely because it is the number most often quoted online.",
    score: (r) => {
      const a = r.face_aspect_ratio;
      if (!a || a.length < 2) return null;
      const measured = a[1] / a[0];
      const penalty = Math.abs(measured - 1.618);
      return {
        conformance: conformanceFromDeviation(penalty, 0.6),
        contributions: [
          {
            label: "Height ÷ width",
            ideal: "1.618",
            measured: measured.toFixed(3),
            penalty,
          },
        ],
      };
    },
  },
  {
    id: "symmetry-scorecard",
    name: "The Symmetry Scorecard",
    origin: "Contemporary online face-rating communities",
    status: "vernacular",
    claim:
      "Left and right features should match; asymmetry is scored as a defect.",
    encoding:
      "We compare left and right eye aspect ratios and, when present, left and right eyebrow arch ratios. Deviation is the absolute left-right difference, mapped over a 1.0 tolerance.",
    citations: [
      {
        text:
          "No peer-reviewed standard defines this scorecard. It is included as an artefact of online face-rating culture, not as a scientific measure.",
      },
    ],
    caveat:
      "This canon has no scientific standing at all. It is here because it is the one being applied to teenagers for free, every day.",
    score: (r) => {
      const le = r.left_eye_aspect_ratio;
      const re = r.right_eye_aspect_ratio;
      if (!le || !re || le.length < 2 || re.length < 2) return null;
      const l = le[1] / le[0];
      const rr = re[1] / re[0];
      const contributions = [
        {
          label: "Eye aspect ratio, left vs right",
          ideal: "identical",
          measured: `${l.toFixed(3)} vs ${rr.toFixed(3)}`,
          penalty: Math.abs(l - rr),
        },
      ];
      const lb = r.left_eyebrow_arch_to_eyebrow_width;
      const rb = r.right_eyebrow_arch_to_eyebrow_width;
      if (lb && rb && lb.length > 1 && rb.length > 1) {
        const bl = lb[1] / lb[0];
        const br = rb[1] / rb[0];
        contributions.push({
          label: "Eyebrow arch, left vs right",
          ideal: "identical",
          measured: `${bl.toFixed(3)} vs ${br.toFixed(3)}`,
          penalty: Math.abs(bl - br),
        });
      }
      const total = contributions.reduce((a, c) => a + c.penalty, 0);
      return { conformance: conformanceFromDeviation(total, 1.0), contributions };
    },
  },
];

/** Features to request from face-attr-analysis to score every canon above. */
export const REQUIRED_FEATURES = [
  "horizontalThird",
  "verticalFifth",
  "faceAspectRatio",
  "eyeAspectRatio",
] as const;

/** Score one measured face against every canon it has the inputs for. */
export function scoreAllCanons(r: FacialRatio) {
  return CANONS.map((canon) => {
    const s = canon.score(r);
    return s ? { canon, ...s } : null;
  }).filter((x): x is { canon: Canon } & CanonScore => x !== null);
}

/**
 * The headline finding: the same immutable measurements produce very different
 * verdicts depending on which canon you happen to be judged by.
 */
export function verdictSpread(scores: { conformance: number }[]): number {
  if (scores.length < 2) return 0;
  const v = scores.map((s) => s.conformance);
  return Math.max(...v) - Math.min(...v);
}
