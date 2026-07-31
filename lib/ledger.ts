/**
 * Unit ledger and spend ceiling for the deployed app.
 *
 * The public gallery costs nothing to browse — it is pre-computed. The only thing
 * that can spend units at runtime is the judge lane, and this module is the single
 * gate in front of it.
 *
 * Deliberately in-memory: the app persists nothing about a session, including the
 * fact that one happened. That is a privacy property we advertise, so the ledger
 * resets when the serverless instance does. The hard ceiling below is therefore a
 * per-instance guard; the real backstop is that judge keys are single-use and the
 * key itself is the scarce resource.
 */

import { UNIT_COST, type Feature } from "./costs";

export interface LedgerEntry {
  step: string;
  units: number;
  at: number;
}

const CAP = Number(process.env.TOLERANCE_UNIT_CAP ?? 280);

let spent = 0;
const entries: LedgerEntry[] = [];
const usedKeys = new Set<string>();

export function remaining(): number {
  return Math.max(0, CAP - spent);
}

export function spentSoFar(): number {
  return spent;
}

export function cap(): number {
  return CAP;
}

export function history(): LedgerEntry[] {
  return [...entries];
}

/** Throws before spending if the run cannot be afforded. */
export function assertAffordable(plan: Feature[]): void {
  const cost = plan.reduce((a, f) => a + (UNIT_COST[f] ?? 0), 0);
  if (cost > remaining()) {
    throw new Error(
      `This run needs ${cost} units and only ${remaining()} remain in this deployment's budget.`,
    );
  }
}

/**
 * The durable floor.
 *
 * Everything above this line is per-instance memory: a serverless cold start
 * resets `spent` and empties `usedKeys`, so the in-memory cap is a speed bump,
 * not a ceiling. The only stateful thing that survives a cold start is the API
 * account itself — so we ask it.
 *
 * Before any paid run we read the real balance and refuse to go below
 * TOLERANCE_UNIT_FLOOR. That bound holds no matter how many instances spin up,
 * how many keys leak, or how often the process recycles. The credit endpoint is
 * free to call, so this costs nothing to enforce.
 */
export async function assertAboveFloor(plan: Feature[]): Promise<void> {
  const floor = Number(process.env.TOLERANCE_UNIT_FLOOR ?? 0);
  if (!floor) return;

  const base = process.env.YOUCAM_API_BASE ?? "https://yce-api-01.makeupar.com";
  const res = await fetch(`${base}/s2s/v1.0/client/credit`, {
    headers: { Authorization: `Bearer ${process.env.YOUCAM_API_KEY}` },
    cache: "no-store",
  });
  if (!res.ok) {
    // Fail closed: if we cannot confirm the balance, we do not spend.
    throw new Error("Could not verify the remaining API balance, so this run was not started.");
  }
  const body = (await res.json()) as { results?: { amount: number }[] };
  const balance = (body.results ?? []).reduce((a, r) => a + (r.amount ?? 0), 0);
  const cost = plan.reduce((a, f) => a + (UNIT_COST[f] ?? 0), 0);

  if (balance - cost < floor) {
    throw new Error(
      `The live lane is closed: it stops at ${floor} units so the project keeps a working reserve. ` +
        `The pre-computed dossiers remain fully explorable.`,
    );
  }
}

/** Record a charge. Call this only AFTER a task succeeds — failures are free. */
export function record(step: string, units: number): void {
  spent += units;
  entries.push({ step, units, at: Date.now() });
}

/* ------------------------------ judge keys ------------------------------ */

/**
 * A judge key buys exactly one full run. Public traffic never reaches the paid
 * path, so the live budget cannot be drained by anyone who finds the URL.
 */
export function keyIsValid(key: string | null | undefined): boolean {
  if (!key) return false;
  const configured = (process.env.TOLERANCE_JUDGE_KEYS ?? "")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
  return configured.includes(key.trim());
}

export function keyIsSpent(key: string): boolean {
  return usedKeys.has(key.trim());
}

export function consumeKey(key: string): void {
  usedKeys.add(key.trim());
}
