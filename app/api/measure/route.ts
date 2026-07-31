/**
 * The judge lane: run one real photograph through the same instrument the gallery
 * dossiers were built with.
 *
 * Guarantees this route makes, and keeps:
 *  - The API key is server-side only and never reaches the browser.
 *  - Nothing is persisted. The uploaded image lives in this request's memory and
 *    is gone when the response is written. No storage, no logs of the image.
 *  - A key buys exactly one run, so public traffic cannot drain the budget.
 *  - Failed YouCam calls consume no units, so they are never charged.
 */

import { NextRequest, NextResponse } from "next/server";
import {
  uploadFile,
  downloadResult,
  analyzeSkin,
  analyzeFaceRatios,
  relight,
} from "@/lib/youcam";
import { REQUIRED_FEATURES, scoreAllCanons } from "@/lib/canons";
import { disperse } from "@/lib/stats";
import { skinAnalysisCost, faceAttrCost, type Feature } from "@/lib/costs";
import {
  assertAboveFloor,
  assertAffordable,
  consumeKey,
  keyIsSpent,
  keyIsValid,
  record,
  remaining,
} from "@/lib/ledger";
import type { Dispersion, FacialRatio, SkinReading } from "@/lib/types";

export const runtime = "nodejs";
// Vercel's free tier caps a serverless function at 60s. The relight axis fits
// comfortably (~20s); the capture axis does not, which is why it is pre-computed
// in the gallery rather than run live. Declaring 300 here would be a lie the
// platform silently corrects at the worst possible moment.
export const maxDuration = 60;

const CONCERNS = ["redness", "oiliness", "radiance", "texture"];

/**
 * Everything this run intends to spend, declared up front so the ceiling check is
 * exact. The capture axis (image-to-video, 81 frames) is deliberately absent: it
 * takes ~60-90s on its own and would blow the platform's function timeout. It is
 * pre-computed in the gallery instead, where it costs a judge nothing to inspect.
 */
const PLAN: Feature[] = ["skin-analysis", "face-attr-analysis", "lighting", "skin-analysis"];

function parseSkin(results: any): SkinReading {
  const raw: SkinReading["raw"] = {};
  const ui: SkinReading["ui"] = {};
  for (const o of results?.output ?? []) {
    if (o.raw_score != null) (raw as any)[o.type] = o.raw_score;
    if (o.ui_score != null) (ui as any)[o.type] = o.ui_score;
  }
  return { raw, ui };
}

export async function POST(req: NextRequest) {
  const key = req.headers.get("x-judge-key");

  if (!keyIsValid(key)) {
    return NextResponse.json(
      {
        error:
          "This lane needs a judge key. The full instrument is explorable in the gallery at no cost and with no key.",
      },
      { status: 401 },
    );
  }
  if (keyIsSpent(key!)) {
    return NextResponse.json(
      { error: "That key has already been used for its one run. The gallery remains open." },
      { status: 429 },
    );
  }

  let bytes: Uint8Array;
  try {
    const form = await req.formData();
    const file = form.get("image");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No image supplied." }, { status: 400 });
    }
    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: "Image must be under 10MB." }, { status: 400 });
    }
    bytes = new Uint8Array(await file.arrayBuffer());
  } catch {
    return NextResponse.json({ error: "Could not read the upload." }, { status: 400 });
  }

  try {
    // Per-instance budget (resets on cold start) ...
    assertAffordable(PLAN);
    // ... and the durable floor, checked against the real account balance, which
    // does not reset on cold start and holds even if a judge key leaks.
    await assertAboveFloor(PLAN);
  } catch (e: any) {
    return NextResponse.json({ error: e.message, remaining: remaining() }, { status: 503 });
  }

  consumeKey(key!);

  const readings: { id: string; provenance: string; skin: SkinReading }[] = [];
  let ratios: FacialRatio | undefined;
  let spentHere = 0;

  try {
    // 1. Baseline.
    const originalFid = await uploadFile("skin-analysis", bytes, "upload.jpg");
    const baseSkin = await analyzeSkin(originalFid, CONCERNS);
    if (baseSkin.status !== "success") {
      return NextResponse.json(
        { error: friendly(baseSkin.error), charged: 0 },
        { status: 422 },
      );
    }
    record("baseline:skin", skinAnalysisCost(CONCERNS.length));
    spentHere += skinAnalysisCost(CONCERNS.length);
    readings.push({
      id: "original",
      provenance: "Your photograph, as uploaded.",
      skin: parseSkin(baseSkin.results),
    });

    // 2. Facial ratios for the canon axis.
    const attrFid = await uploadFile("face-attr-analysis", bytes, "upload.jpg");
    const attr = await analyzeFaceRatios(attrFid, [...REQUIRED_FEATURES]);
    if (attr.status === "success") {
      record("baseline:ratios", faceAttrCost(REQUIRED_FEATURES.length));
      spentHere += faceAttrCost(REQUIRED_FEATURES.length);
      ratios = (attr.results as any)?.facialratio;
    }

    // 3. Relight — a real operator on the real file.
    const lightFid = await uploadFile("lighting", bytes, "upload.jpg");
    const relit = await relight(lightFid);
    if (relit.status === "success") {
      record("relight", 2);
      spentHere += 2;
      const relitBytes = await downloadResult((relit.results as any).url);
      const relitFid = await uploadFile("skin-analysis", relitBytes, "relit.jpg");
      const relitSkin = await analyzeSkin(relitFid, CONCERNS);
      if (relitSkin.status === "success") {
        record("relit:skin", skinAnalysisCost(CONCERNS.length));
        spentHere += skinAnalysisCost(CONCERNS.length);
        readings.push({
          id: "relit",
          provenance:
            "The same file re-lit by AI Photo Lighting. A real operator on your real photograph — your skin did not change.",
          skin: parseSkin(relitSkin.results),
        });
      }
    }

    if (readings.length < 2) {
      return NextResponse.json(
        {
          error:
            "Only one usable measurement came back, so there is nothing to compare and no honest variance to report.",
          charged: spentHere,
        },
        { status: 422 },
      );
    }

    // 4. Dispersion across whatever variants succeeded.
    const skinDispersion: Dispersion[] = CONCERNS.map((c) =>
      disperse(
        c,
        readings
          .map((r) => r.skin.raw[c as keyof SkinReading["raw"]])
          .filter((x): x is number => x != null),
      ),
    );

    const canonVerdicts = ratios
      ? scoreAllCanons(ratios).map((s) => ({
          canonId: s.canon.id,
          canonName: s.canon.name,
          conformance: s.conformance,
          contributions: s.contributions,
        }))
      : [];

    return NextResponse.json({
      readings: readings.map((r) => ({ id: r.id, provenance: r.provenance })),
      skinDispersion,
      canonVerdicts,
      unitsSpent: spentHere,
      remaining: remaining(),
      axis: "relight",
      note:
        "This live run used the relighting axis only: a real operator applied to your real photograph. The capture axis - 81 generated frames from one API unit - takes longer than a serverless function may run, so it is pre-computed in the gallery above. Nothing from this run was stored; the image existed only for the duration of this request.",
    });
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message ?? "The instrument failed.", charged: spentHere },
      { status: 500 },
    );
  }
}

/** Turn engine error codes into something a human can act on. */
function friendly(code: string | null | undefined): string {
  switch (code) {
    case "error_src_face_too_small":
      return "The face is too small in the frame. Crop closer so the face fills most of the width, then try again.";
    case "error_no_face":
      return "No face was detected in that image.";
    case "error_pose":
    case "error_face_not_forward_facing":
      return "The face needs to be looking straight at the camera.";
    case "error_nsfw_content_detected":
      return "That image was rejected by the provider's content filter.";
    default:
      return `The analysis could not be completed (${code ?? "unknown"}). No units were charged.`;
  }
}
