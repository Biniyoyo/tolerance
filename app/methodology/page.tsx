import { CANONS } from "@/lib/canons";
import { TRUST_THRESHOLDS } from "@/lib/stats";

export const dynamic = "force-static";

export default function Methodology() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <a className="mono text-sm tracking-[0.3em]" href="/">TOLERANCE</a>
      <h1 className="mt-12 text-3xl font-semibold">Methodology</h1>
      <p className="mt-4 text-[var(--muted)]">
        This project is an argument about measurement, so it publishes its own. Every
        threshold below is the one the code actually uses.
      </p>

      <h2 className="mt-12 text-xl font-semibold">How a variant is made</h2>
      <ul className="mt-4 space-y-3 text-[var(--muted)]">
        <li>
          <span className="text-[var(--text)]">Relight</span> — AI Photo Lighting applied to the
          real file. A real operator on a real photograph; the skin did not change.
        </li>
        <li>
          <span className="text-[var(--text)]">Capture frames</span> — one image-to-video call
          returns 81 frames. These are <em>generated</em>, so this axis measures variance across
          plausible captures of one image, not across genuinely re-shot photographs. Worse, the
          generator lets expression drift between frames — a raised brow, a changed mouth — so
          some of the movement we attribute to capture is really the face doing something
          different. That makes this axis an <em>upper</em> bound on capture noise, not a clean
          estimate of it. We say so because it is the weaker of the two axes and hiding it would
          make the whole project dishonest.
        </li>
        <li>
          <span className="text-[var(--text)]">Identical normalisation</span> — every variant is
          cropped and scaled by the same fixed transform before measurement. Without this, part
          of the reported variance would be our own preprocessing rather than the capture.
        </li>
      </ul>

      <h2 className="mt-12 text-xl font-semibold">What we would fix with more budget</h2>
      <ul className="mt-4 space-y-2 text-[var(--muted)]">
        <li>
          Sample frames closer together, or reject frames whose facial landmarks moved, so the
          capture axis stops absorbing expression drift.
        </li>
        <li>
          Re-shoot genuinely separate photographs of a consenting subject, which is the only way
          to measure real capture variance rather than a generated proxy for it.
        </li>
        <li>
          More than four variants per subject. With four readings the observed range is a coarse
          instrument, which is exactly why we report the range instead of a confidence interval.
        </li>
      </ul>

      <h2 className="mt-12 text-xl font-semibold">Trust thresholds</h2>
      <p className="mt-4 text-[var(--muted)]">
        Cosmetic efficacy is commonly advertised around a 20% improvement. We take{" "}
        <span className="mono text-[var(--text)]">{TRUST_THRESHOLDS.referenceEffect} points</span>{" "}
        on the engine&apos;s raw 1&ndash;100 scale as the reference effect of that size. A metric
        can only support such a claim if its own noise is comfortably smaller, so we compare
        each metric&apos;s observed range to that reference:
      </p>
      <ul className="mt-4 space-y-2 mono text-sm">
        <li>
          range &lt; {TRUST_THRESHOLDS.referenceEffect * TRUST_THRESHOLDS.trustworthyFraction} points
          → trustworthy
        </li>
        <li>
          range &lt; {TRUST_THRESHOLDS.referenceEffect * TRUST_THRESHOLDS.borderlineFraction} points
          → borderline
        </li>
        <li>otherwise → noise</li>
        <li>all readings pinned to the top or bottom of the scale → saturated</li>
      </ul>
      <p className="mt-4 text-[var(--muted)]">
        We report the observed range rather than a confidence interval: with a handful of
        captures, a tight interval would be a fiction.
      </p>

      <h2 className="mt-12 text-xl font-semibold">Raw data</h2>
      <p className="mt-4 text-[var(--muted)]">
        The complete dossiers — every variant&apos;s raw scores, provenance labels and unit
        ledgers — are the exact JSON files the site renders:{" "}
        <a className="underline" href="/gallery/aisha.json">Subject&nbsp;A</a>,{" "}
        <a className="underline" href="/gallery/ren.json">Subject&nbsp;B</a>,{" "}
        <a className="underline" href="/gallery/mara.json">Subject&nbsp;C</a>. The code that
        produced them is at{" "}
        <a className="underline" href="https://github.com/Biniyoyo/tolerance">
          github.com/Biniyoyo/tolerance
        </a>.
      </p>

      <h2 className="mt-12 text-xl font-semibold">The canons</h2>
      <p className="mt-4 text-[var(--muted)]">
        We report conformance to each canon&apos;s stated ideal. We do <em>not</em> report a
        percentile: we have no population distribution, and inventing one would be the exact
        sin this project exists to expose.
      </p>

      <div className="mt-8 space-y-10">
        {CANONS.map((c) => (
          <section key={c.id} className="panel rounded-lg p-6">
            <div className="flex items-baseline justify-between gap-4">
              <h3 className="text-lg font-medium">{c.name}</h3>
              <span className="mono text-xs text-[var(--muted)]">{c.status}</span>
            </div>
            <p className="mt-1 text-sm text-[var(--muted)]">{c.origin}</p>
            <p className="mt-4">{c.claim}</p>
            <p className="mt-3 text-sm text-[var(--muted)]">
              <span className="text-[var(--text)]">Encoding — </span>
              {c.encoding}
            </p>
            {c.caveat && (
              <p className="mt-3 text-sm" style={{ color: "var(--border-warn)" }}>
                {c.caveat}
              </p>
            )}
            {c.publishedConformity && (
              <div className="mt-4 text-sm">
                <p className="text-[var(--text)]">Measured conformity of real faces:</p>
                <ul className="mt-2 space-y-1 text-[var(--muted)]">
                  {c.publishedConformity.map((p, i) => (
                    <li key={i}>
                      <span className="mono">{p.population}</span> — {p.rate}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="mt-4 text-xs text-[var(--muted)] space-y-1">
              {c.citations.map((cit, i) => (
                <p key={i}>
                  {cit.url ? (
                    <a className="underline" href={cit.url} target="_blank" rel="noreferrer">
                      {cit.text}
                    </a>
                  ) : (
                    cit.text
                  )}
                </p>
              ))}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
