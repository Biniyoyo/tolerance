import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import Instrument from "./components/Instrument";
import type { Dossier } from "@/lib/types";

export const dynamic = "force-static";

function loadDossier(id: string): Dossier | null {
  const p = join(process.cwd(), "public", "gallery", `${id}.json`);
  return existsSync(p) ? (JSON.parse(readFileSync(p, "utf8")) as Dossier) : null;
}

export default function Home() {
  const dossier = loadDossier("aisha");

  return (
    <main>
      <header className="mx-auto max-w-5xl px-6 pt-12">
        <div className="flex items-baseline justify-between">
          <span className="mono text-sm tracking-[0.3em]">TOLERANCE</span>
          <nav className="mono text-xs text-[var(--muted)] flex gap-6">
            <a className="hover:text-[var(--text)]" href="/methodology">METHODOLOGY</a>
          </nav>
        </div>
        <h1 className="mt-16 text-4xl sm:text-5xl font-semibold leading-tight max-w-3xl">
          Beauty apps give you a number.
          <br />
          <span className="text-[var(--muted)]">This measures the number.</span>
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-[var(--muted)]">
          We analysed one face with the same engines licensed by 800+ global beauty brands —
          then re-photographed it 81 ways for a single API unit and ran the identical analysis
          again. What survives that is worth trusting. Most of it doesn&apos;t.
        </p>
      </header>

      {dossier ? (
        <Instrument dossier={dossier} />
      ) : (
        <div className="mx-auto max-w-5xl px-6 py-20 text-[var(--muted)]">
          No dossier built yet. Run <span className="mono">npm run gallery</span>.
        </div>
      )}
    </main>
  );
}
