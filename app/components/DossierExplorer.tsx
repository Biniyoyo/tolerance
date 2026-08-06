"use client";

import { useState } from "react";
import Instrument from "./Instrument";
import type { Dossier } from "@/lib/types";

/**
 * All three dossiers, reachable. The footer promises three pre-computed
 * dossiers, so all three must be explorable — a promise the page previously
 * broke by rendering only the first.
 */
export default function DossierExplorer({ dossiers }: { dossiers: Dossier[] }) {
  const [activeId, setActiveId] = useState(dossiers[0]?.id);
  const active = dossiers.find((d) => d.id === activeId) ?? dossiers[0];

  if (!active) return null;

  return (
    <div>
      <div className="mx-auto max-w-5xl px-6 pt-14">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mono text-xs tracking-widest text-[var(--muted)] mr-2">DOSSIER</span>
          {dossiers.map((d) => (
            <button
              key={d.id}
              onClick={() => setActiveId(d.id)}
              className={`mono rounded border px-4 py-2 text-sm transition-colors ${
                d.id === active.id
                  ? "border-[var(--text)] text-[var(--text)]"
                  : "border-[var(--line)] text-[var(--muted)] hover:border-[var(--muted)]"
              }`}
            >
              {d.label.toUpperCase()}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm text-[var(--muted)]">
          Every subject is synthetic and went through the identical pipeline. Switching
          costs nothing — all three dossiers are pre-computed.
        </p>
      </div>
      {/* key remounts the staged reveal per subject */}
      <Instrument key={active.id} dossier={active} />
    </div>
  );
}
