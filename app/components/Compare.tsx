import type { Dossier } from "@/lib/types";

const TRUST_COLOR: Record<string, string> = {
  trustworthy: "var(--trust)",
  borderline: "var(--border-warn)",
  noise: "var(--accent)",
  saturated: "var(--muted)",
};

const TRUST_SHORT: Record<string, string> = {
  trustworthy: "TRUSTWORTHY",
  borderline: "BORDERLINE",
  noise: "NOISE",
  saturated: "SATURATED",
};

/**
 * The claim this section exists to prove: which of your scores can be trusted is
 * not a fixed property of the app. It differs face to face, which is exactly why
 * a single number handed to you without an error bar is not information.
 */
export default function Compare({ dossiers }: { dossiers: Dossier[] }) {
  if (dossiers.length < 2) return null;

  const metrics = Array.from(
    new Set(dossiers.flatMap((d) => d.skinDispersion.map((s) => s.metric))),
  );

  return (
    <section className="border-t rule mt-16 pt-12">
      <h2 className="text-2xl font-semibold">The same instrument, three faces.</h2>
      <p className="mt-2 max-w-2xl text-[var(--muted)]">
        Every subject below went through an identical pipeline. If a metric were simply
        reliable or unreliable, these rows would match. They do not — so the trustworthiness
        of a beauty score is a property of the photograph, not of the metric.
      </p>

      <div className="mt-8 overflow-x-auto">
        <table className="w-full min-w-[520px] border-collapse text-sm">
          <thead>
            <tr className="text-left">
              <th className="mono pb-3 pr-4 text-xs tracking-widest text-[var(--muted)]">
                METRIC
              </th>
              {dossiers.map((d) => (
                <th
                  key={d.id}
                  className="mono pb-3 pr-4 text-xs tracking-widest text-[var(--muted)]"
                >
                  {d.label.toUpperCase()}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {metrics.map((m) => (
              <tr key={m} className="border-t rule">
                <td className="py-3 pr-4 capitalize">{m}</td>
                {dossiers.map((d) => {
                  const s = d.skinDispersion.find((x) => x.metric === m);
                  if (!s)
                    return (
                      <td key={d.id} className="py-3 pr-4 text-[var(--muted)]">
                        —
                      </td>
                    );
                  return (
                    <td key={d.id} className="py-3 pr-4">
                      <span className="mono" style={{ color: TRUST_COLOR[s.trust] }}>
                        {TRUST_SHORT[s.trust]}
                      </span>
                      <span className="mono ml-2 text-[var(--muted)]">
                        ±{s.halfWidth.toFixed(1)}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-6 text-sm text-[var(--muted)]">
        All subjects are synthetic, generated for this project. No real person is scored
        against a beauty canon here.
      </p>
    </section>
  );
}
