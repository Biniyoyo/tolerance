import { describe, it, expect, beforeEach, vi } from "vitest";

/**
 * The ledger is the only thing standing between a public URL and a drained API
 * budget, so its failure modes are tested rather than assumed.
 */
describe("spend gating", () => {
  beforeEach(() => {
    vi.resetModules();
    process.env.TOLERANCE_UNIT_CAP = "50";
    process.env.TOLERANCE_JUDGE_KEYS = "alpha, beta";
  });

  it("rejects a run that would exceed the deployment ceiling, before spending", async () => {
    const l = await import("../lib/ledger");
    // 9 + 10 + 2 + 9 + 1 = 31 units for a full plan; two of them exceed 50.
    l.record("first-run", 31);
    expect(() =>
      l.assertAffordable([
        "skin-analysis",
        "face-attr-analysis",
        "lighting",
        "skin-analysis",
        "image-to-video",
      ]),
    ).toThrow(/needs 31 units and only 19 remain/i);
  });

  it("allows a run that fits", async () => {
    const l = await import("../lib/ledger");
    expect(() => l.assertAffordable(["skin-analysis", "lighting"])).not.toThrow();
  });

  it("never reports negative headroom", async () => {
    const l = await import("../lib/ledger");
    l.record("overspend", 999);
    expect(l.remaining()).toBe(0);
  });

  it("accepts only configured judge keys, trimming whitespace", async () => {
    const l = await import("../lib/ledger");
    expect(l.keyIsValid("alpha")).toBe(true);
    expect(l.keyIsValid(" beta ")).toBe(true);
    expect(l.keyIsValid("gamma")).toBe(false);
    expect(l.keyIsValid("")).toBe(false);
    expect(l.keyIsValid(null)).toBe(false);
  });

  it("treats an unset key list as accepting nothing", async () => {
    process.env.TOLERANCE_JUDGE_KEYS = "";
    vi.resetModules();
    const l = await import("../lib/ledger");
    expect(l.keyIsValid("alpha")).toBe(false);
    expect(l.keyIsValid("")).toBe(false);
  });

  it("burns a key after one run", async () => {
    const l = await import("../lib/ledger");
    expect(l.keyIsSpent("alpha")).toBe(false);
    l.consumeKey("alpha");
    expect(l.keyIsSpent("alpha")).toBe(true);
    expect(l.keyIsSpent(" alpha ")).toBe(true);
    expect(l.keyIsSpent("beta")).toBe(false);
  });

  it("records history for the public ledger", async () => {
    const l = await import("../lib/ledger");
    l.record("baseline:skin", 9);
    l.record("relight", 2);
    const h = l.history();
    expect(h.map((e) => e.step)).toEqual(["baseline:skin", "relight"]);
    expect(l.spentSoFar()).toBe(11);
  });
});

describe("durable floor (survives cold starts and leaked keys)", () => {
  beforeEach(() => {
    vi.resetModules();
    process.env.YOUCAM_API_KEY = "test";
    process.env.TOLERANCE_UNIT_FLOOR = "400";
  });

  it("refuses a run that would push the real balance below the floor", async () => {
    vi.stubGlobal("fetch", async () =>
      new Response(JSON.stringify({ results: [{ amount: 420 }] }), { status: 200 }),
    );
    const l = await import("../lib/ledger");
    // 420 - 30 = 390, which is below the 400 floor.
    await expect(l.assertAboveFloor(["skin-analysis", "face-attr-analysis", "lighting"])).rejects.toThrow(
      /live lane is closed/i,
    );
  });

  it("allows a run that stays above the floor", async () => {
    vi.stubGlobal("fetch", async () =>
      new Response(JSON.stringify({ results: [{ amount: 900 }] }), { status: 200 }),
    );
    const l = await import("../lib/ledger");
    await expect(l.assertAboveFloor(["skin-analysis"])).resolves.toBeUndefined();
  });

  it("fails CLOSED when the balance cannot be verified", async () => {
    vi.stubGlobal("fetch", async () => new Response("nope", { status: 500 }));
    const l = await import("../lib/ledger");
    await expect(l.assertAboveFloor(["skin-analysis"])).rejects.toThrow(/could not verify/i);
  });

  it("is inert when no floor is configured", async () => {
    process.env.TOLERANCE_UNIT_FLOOR = "";
    vi.resetModules();
    const l = await import("../lib/ledger");
    await expect(l.assertAboveFloor(["skin-analysis"])).resolves.toBeUndefined();
  });
});
