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
