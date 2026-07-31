import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import Instrument from "./components/Instrument";
import Compare from "./components/Compare";
import JudgeLane from "./components/JudgeLane";
import type { Dossier } from "@/lib/types";

export const dynamic = "force-static";

function loadDossiers(): Dossier[] {
  const dir = join(process.cwd(), "public", "gallery");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json") && !f.endsWith(".manifest.json"))
    .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")) as Dossier)
    .sort((a, b) => a.label.localeCompare(b.label));
}

export default function Home() {
  const dossiers = loadDossiers();
  const featured = dossiers[0];
  const totalUnits = dossiers.reduce((a, d) => a + d.unitsSpent, 0);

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

      {featured ? (
        <>
          <Instrument dossier={featured} />
          <div className="mx-auto max-w-5xl px-6 pb-32">
            <Compare dossiers={dossiers} />
            <JudgeLane />
            <footer className="mt-20 border-t rule pt-8 text-sm text-[var(--muted)]">
              <p>
                {dossiers.length} pre-computed dossiers, built with{" "}
                <span className="mono text-[var(--text)]">{totalUnits} YouCam API units</span>.
                Browsing them costs nothing.
              </p>
              <p className="mt-2">
                Built for the YouCam API Skin AI &amp; Apparel VTO Hackathon · Skin AI track ·{" "}
                <a className="underline" href="/methodology">methodology and citations</a>
              </p>
            </footer>
          </div>
        </>
      ) : (
        <div className="mx-auto max-w-5xl px-6 py-20 text-[var(--muted)]">
          No dossier built yet. Run <span className="mono">npm run gallery</span>.
        </div>
      )}
    </main>
  );
}
