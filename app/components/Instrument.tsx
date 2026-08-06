"use client";

import { useEffect, useState } from "react";
import type { Dossier, Dispersion, CanonVerdict } from "@/lib/types";
import { verdictFor } from "@/lib/stats";
import { CANONS } from "@/lib/canons";

const TRUST_STYLE: Record<string, { label: string; color: string; bar: string }> = {
  trustworthy: { label: "TRUSTWORTHY", color: "var(--trust)", bar: "var(--trust)" },
  borderline: { label: "BORDERLINE", color: "var(--border-warn)", bar: "var(--border-warn)" },
  noise: { label: "NOISE", color: "var(--accent)", bar: "var(--accent)" },
  saturated: { label: "SATURATED", color: "var(--muted)", bar: "var(--muted)" },
};

/** Reveal stages. Each contradiction arrives; it is not merely present. */
type Stage = 0 | 1 | 2 | 3;

export default function Instrument({ dossier }: { dossier: Dossier }) {
  const [stage, setStage] = useState<Stage>(0);

  useEffect(() => {
    const timers = [
      setTimeout(() => setStage(1), 1400),
      setTimeout(() => setStage(2), 3200),
      setTimeout(() => setStage(3), 5000),
    ];
    return () => timers.forEach(clearTimeout);
  }, []);

  const canons = dossier.canonVerdicts;
  const best = canons.length ? canons.reduce((a, b) => (b.conformance > a.conformance ? b : a)) : null;
  const worst = canons.length ? canons.reduce((a, b) => (b.conformance < a.conformance ? b : a)) : null;
  const spread = best && worst ? best.conformance - worst.conformance : 0;

  return (
    <div className="mx-auto max-w-5xl px-6 pb-32">
      {/* Stage 0 — the number, alone. */}
      <section className="pt-20 pb-16 rise">
        <p className="mono text-xs tracking-[0.2em] text-[var(--muted)] uppercase">
          {dossier.label} · synthetic subject · measured with YouCam Face Attribute &amp; Ratio Analysis
        </p>
        {best && (
          <div className="mt-8 flex items-baseline gap-5">
            <span className="mono text-[6rem] leading-none font-semibold">
              {best.conformance.toFixed(0)}
              <span className="text-3xl text-[var(--muted)]">%</span>
            </span>
            <span className="text-lg text-[var(--muted)] max-w-xs">
              conformance to <span className="text-[var(--text)]">{best.canonName}</span>
            </span>
          </div>
        )}
        <p className="mt-6 text-[var(--muted)] max-w-xl">
          That is the kind of number a face-rating app would hand you, and stop.
        </p>
      </section>

      {/* Stage 1 — the same face, every canon. */}
      {stage >= 1 && (
        <section className="rise border-t rule pt-12">
          <h2 className="text-2xl font-semibold">Same face. Every canon.</h2>
          <p className="mt-2 text-[var(--muted)] max-w-2xl">
            Nothing about the measurements changed between these rows. Only the standard
            being applied changed.
          </p>

          <div className="mt-8 space-y-5">
            {canons.map((c, i) => {
              const canon = CANONS.find((x) => x.id === c.canonId);
              return (
                <div key={c.canonId} className="rise" style={{ animationDelay: `${i * 90}ms` }}>
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="font-medium">{c.canonName}</span>
                    <span className="mono text-sm text-[var(--muted)]">
                      {canon?.status}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-4">
                    <div className="h-2 flex-1 bg-[var(--line)] rounded-full overflow-hidden">
                      <div
                        className="h-full bar-grow rounded-full"
                        style={{
                          width: `${c.conformance}%`,
                          background:
                            canon?.status === "vernacular" ? "var(--accent)" : "var(--text)",
                          animationDelay: `${i * 90}ms`,
                        }}
                      />
                    </div>
                    <span className="mono w-14 text-right">{c.conformance.toFixed(0)}%</span>
                  </div>
                </div>
              );
            })}
          </div>

          {spread > 0 && (
            <p className="mt-8 text-xl">
              <span className="mono text-[var(--accent)]">{spread.toFixed(0)} points</span> of
              disagreement about one face that never moved.
            </p>
          )}
        </section>
      )}

      {/* Stage 2 — the noise floor. */}
      {stage >= 2 && (
        <section className="rise border-t rule mt-16 pt-12">
          <h2 className="text-2xl font-semibold">Now the same face, captured 81 more ways &mdash; generated.</h2>
          <p className="mt-2 text-[var(--muted)] max-w-2xl">
            One API unit of video generation produced 81 frames of this person — generated
            re-captures, not photographs. We re-lit the original (a real operator on the real
            file), sampled two frames, and ran the <em>identical</em> skin analysis on all four
            variants — each cropped and scaled the same way, so the only thing varying is the
            capture.
          </p>

          {/* The evidence itself. These are the exact files that were measured. */}
          <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {dossier.variants.map((v, i) => (
              <figure key={v.id} className="rise" style={{ animationDelay: `${i * 80}ms` }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/${v.imagePath}`}
                  alt={`Variant ${v.id}: ${v.provenance}`}
                  className="w-full rounded-md border border-[var(--line)]"
                  loading="lazy"
                />
                <figcaption className="mono mt-2 text-[10px] leading-relaxed text-[var(--muted)]">
                  <span
                    className="tracking-widest"
                    style={{ color: v.kind === "frame" ? "var(--border-warn)" : "var(--muted)" }}
                  >
                    {v.kind === "original"
                      ? "AS GENERATED"
                      : v.kind === "relight"
                        ? "RELIT · REAL OPERATOR"
                        : "GENERATED FRAME"}
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
          <p className="mt-3 text-xs text-[var(--muted)]">
            These four files are exactly what produced the numbers below — same crop, same
            scale, same analysis. Two are generated frames, and they are labelled as such.
            Look closely at the last one: the expression has drifted. That drift is part of
            what the capture axis is measuring, so it overstates pure capture noise. The
            relight pair is the cleaner comparison, and it moves too.
          </p>

          <div className="mt-8 grid gap-3">
            {dossier.skinDispersion.map((d: Dispersion, i) => {
              const s = TRUST_STYLE[d.trust];
              return (
                <div
                  key={d.metric}
                  className="panel rounded-lg p-4 rise"
                  style={{ animationDelay: `${i * 110}ms` }}
                >
                  <div className="flex items-baseline justify-between">
                    <span className="font-medium capitalize">{d.metric}</span>
                    <span className="mono text-xs tracking-widest" style={{ color: s.color }}>
                      {s.label}
                    </span>
                  </div>
                  <div className="mt-3 flex items-center gap-4">
                    <span className="mono text-2xl">
                      {d.mean.toFixed(1)}
                      <span className="text-[var(--muted)] text-base">
                        {" "}± {d.halfWidth.toFixed(1)}
                      </span>
                    </span>
                    <div className="flex-1 h-1.5 bg-[var(--line)] rounded-full relative overflow-hidden">
                      <div
                        className="absolute h-full rounded-full bar-grow"
                        style={{
                          left: `${Math.max(0, d.min)}%`,
                          width: `${Math.max(1, d.spread)}%`,
                          background: s.bar,
                          animationDelay: `${i * 110}ms`,
                        }}
                      />
                    </div>
                  </div>
                  <p className="mt-3 text-sm text-[var(--muted)]">{verdictFor(d)}</p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Stage 3 — the actionable answer. */}
      {stage >= 3 && (
        <section className="rise border-t rule mt-16 pt-12">
          <h2 className="text-2xl font-semibold">So what should you actually do?</h2>
          <Advice dossier={dossier} />
          <p className="mt-10 text-sm text-[var(--muted)]">
            This dossier cost{" "}
            <span className="mono text-[var(--text)]">{dossier.unitsSpent} API units</span> to
            produce and is served pre-computed, so exploring it costs nothing.{" "}
            <a className="underline" href="/methodology">
              Every threshold, citation and raw response is published.
            </a>
          </p>
        </section>
      )}
    </div>
  );
}

function Advice({ dossier }: { dossier: Dossier }) {
  const usable = dossier.skinDispersion.filter((d) => d.trust === "trustworthy");
  const unusable = dossier.skinDispersion.filter((d) => d.trust === "noise");
  const saturated = dossier.skinDispersion.filter((d) => d.trust === "saturated");

  return (
    <div className="mt-6 space-y-4 max-w-2xl">
      {usable.length > 0 && (
        <p>
          <span className="mono text-[var(--trust)]">FOLLOW</span> —{" "}
          {usable.map((d) => d.metric).join(", ")}. Stable enough here that a real change
          would stand out against the noise.
        </p>
      )}
      {unusable.length > 0 && (
        <p>
          <span className="mono text-[var(--accent)]">IGNORE A SINGLE READING</span> —{" "}
          {unusable.map((d) => d.metric).join(", ")}. These moved by more than a product
          claim's worth between photographs of the same face, seconds apart. Do not buy
          anything because one of these numbers moved.
        </p>
      )}
      {saturated.length > 0 && (
        <p>
          <span className="mono text-[var(--muted)]">NO INFORMATION</span> —{" "}
          {saturated.map((d) => d.metric).join(", ")}. Pinned to the end of the scale on
          every capture. That is not a perfect score; it is a score that has run out of
          room and cannot show change in either direction.
        </p>
      )}
      <p className="pt-2 text-[var(--muted)]">
        Which metrics land in which group differs from face to face. That is the point:
        the trustworthiness of a beauty score is not a property of the app, it is a
        property of your photograph.
      </p>
    </div>
  );
}
