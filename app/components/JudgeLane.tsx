"use client";

import { useRef, useState } from "react";
import type { Dispersion } from "@/lib/types";
import { verdictFor } from "@/lib/stats";

interface Result {
  readings: { id: string; provenance: string }[];
  skinDispersion: Dispersion[];
  canonVerdicts: { canonId: string; canonName: string; conformance: number }[];
  unitsSpent: number;
  remaining: number;
  axis?: string;
  note: string;
}

type Gate =
  | { ok: true; width: number; height: number }
  | { ok: false; reason: string };

/**
 * Free, in-browser pre-flight. The API rejects frames whose face is small in the
 * frame, and a rejected call wastes a round trip (and, for a judge, their one
 * run). Everything checkable without spending a unit is checked here first.
 */
async function preflight(file: File): Promise<Gate> {
  if (!/^image\/(jpe?g|png)$/i.test(file.type)) {
    return { ok: false, reason: "Use a JPEG or PNG." };
  }
  if (file.size > 10 * 1024 * 1024) {
    return { ok: false, reason: "That file is over 10MB." };
  }
  const bitmap = await createImageBitmap(file);
  const { width, height } = bitmap;
  bitmap.close?.();

  if (Math.min(width, height) < 480) {
    return {
      ok: false,
      reason: `Short side is ${Math.min(width, height)}px; the analysis needs at least 480px.`,
    };
  }
  const ratio = width / height;
  if (ratio < 1 / 2.5 || ratio > 2.5) {
    return { ok: false, reason: "Aspect ratio is too extreme; use something closer to a portrait crop." };
  }
  return { ok: true, width, height };
}

export default function JudgeLane() {
  const [key, setKey] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function run() {
    const file = fileRef.current?.files?.[0];
    if (!file) return setStatus("Choose a photograph first.");

    setStatus("Checking the image locally — this costs nothing…");
    const gate = await preflight(file);
    if (!gate.ok) {
      setStatus(`Not sent: ${gate.reason} No API units were spent.`);
      return;
    }

    setBusy(true);
    setResult(null);
    setStatus("Measuring, re-lighting, and measuring again — about 20 seconds…");

    try {
      const body = new FormData();
      body.append("image", file);
      const res = await fetch("/api/measure", {
        method: "POST",
        headers: { "x-judge-key": key },
        body,
      });
      const json = await res.json();
      if (!res.ok) {
        setStatus(json.error ?? "That did not work.");
      } else {
        setResult(json as Result);
        setStatus(null);
      }
    } catch {
      setStatus("The request failed before reaching the instrument. No units were spent.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="border-t rule mt-16 pt-12">
      <h2 className="text-2xl font-semibold">Run it on a real photograph</h2>
      <p className="mt-2 text-[var(--muted)] max-w-2xl">
        The gallery above is pre-computed, so browsing it costs nothing. This lane makes
        live API calls, so it is gated by a key — judge keys ship with the hackathon
        submission notes, one run each. A durable spend floor, read from the real API
        balance before any paid call, backstops the budget either way. Your image is held
        in memory for the length of the request and is never stored. The live run uses the
        relighting axis; the 81-frame capture axis takes longer than a serverless function
        may run, so it is pre-computed above.
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <input
          type="password"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder="judge key"
          className="mono panel rounded px-3 py-2 text-sm outline-none focus:border-[var(--muted)]"
        />
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png"
          className="text-sm text-[var(--muted)] file:mono file:mr-3 file:rounded file:border file:border-[var(--line)] file:bg-transparent file:px-3 file:py-2 file:text-[var(--text)]"
        />
        <button
          onClick={run}
          disabled={busy}
          className="mono rounded border border-[var(--line)] px-4 py-2 text-sm hover:border-[var(--muted)] disabled:opacity-40"
        >
          {busy ? "MEASURING…" : "MEASURE"}
        </button>
      </div>

      {status && <p className="mt-4 text-sm text-[var(--border-warn)]">{status}</p>}

      {result && (
        <div className="mt-8 rise">
          <div className="grid gap-3">
            {result.skinDispersion.map((d) => (
              <div key={d.metric} className="panel rounded-lg p-4">
                <div className="flex items-baseline justify-between">
                  <span className="font-medium capitalize">{d.metric}</span>
                  <span className="mono text-xs tracking-widest text-[var(--muted)]">
                    {d.trust.toUpperCase()}
                  </span>
                </div>
                <p className="mono mt-2 text-xl">
                  {d.mean.toFixed(1)}
                  <span className="text-[var(--muted)] text-sm"> ± {d.halfWidth.toFixed(1)}</span>
                </p>
                <p className="mt-2 text-sm text-[var(--muted)]">{verdictFor(d)}</p>
              </div>
            ))}
          </div>

          {result.canonVerdicts.length > 0 && (
            <div className="mt-6 panel rounded-lg p-4">
              <p className="mono text-xs tracking-widest text-[var(--muted)]">CANON VERDICTS</p>
              <div className="mt-3 space-y-1">
                {result.canonVerdicts.map((c) => (
                  <div key={c.canonId} className="flex justify-between">
                    <span>{c.canonName}</span>
                    <span className="mono">{c.conformance.toFixed(0)}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <p className="mt-4 text-sm text-[var(--muted)]">
            <span className="mono">{result.unitsSpent} units</span> spent on this run,{" "}
            <span className="mono">{result.remaining}</span> left in this deployment&apos;s
            budget. {result.note}
          </p>
        </div>
      )}
    </section>
  );
}
