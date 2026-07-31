/**
 * YouCam (Perfect Corp) S2S client.
 *
 * Every quirk below was verified against the live API on 2026-07-29/30 — several
 * contradict the published OpenAPI bundles, which is why this file documents the
 * behaviour rather than the docs.
 *
 * Contract:
 *   POST /s2s/v2.0/file/<feature>   -> { file_id, requests:[{method,url,headers}] }
 *   PUT  <presigned url>            -> upload the actual bytes (the file API does NOT upload)
 *   POST /s2s/v2.0/task/<feature>   -> { task_id }
 *   GET  /s2s/v2.0/task/<feature>/<task_id> -> poll until task_status success|error
 *
 * Money rules, verified:
 *   - Units are consumed ONLY on task_status === "success". Failures are free, so
 *     retrying is free. Never treat a 4xx/5xx as spend.
 *   - Result URLs are signed S3 links that expire in ~2h. Download inside the poll
 *     loop; never persist the URL.
 *   - Rate limits: 250 requests / 300s and ~5 QPS. Keep concurrency <= 4.
 */

import { UNIT_COST, type Feature } from "./costs";

const BASE = process.env.YOUCAM_API_BASE ?? "https://yce-api-01.makeupar.com";

function apiKey(): string {
  const k = process.env.YOUCAM_API_KEY;
  if (!k) throw new Error("YOUCAM_API_KEY is not set (server-side only).");
  return k;
}

function headers(): Record<string, string> {
  // V2 auth is a plain bearer key. The RSA/id_token handshake in older docs and
  // blog posts is the deprecated v1 flow and is NOT needed.
  return { Authorization: `Bearer ${apiKey()}`, "Content-Type": "application/json" };
}

export class YouCamError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    /** True when the call definitely consumed no units. */
    readonly free = true,
  ) {
    super(message);
    this.name = "YouCamError";
  }
}

async function req<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: headers(),
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const text = await res.text();
  let json: any;
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    throw new YouCamError(`Non-JSON response (${res.status}): ${text.slice(0, 200)}`, res.status);
  }
  if (!res.ok) {
    throw new YouCamError(json?.error ?? `HTTP ${res.status}`, res.status, json?.error_code);
  }
  return json as T;
}

/**
 * Register a file then PUT its bytes to the presigned URL.
 * Calling the file API alone does NOT upload anything — skipping the PUT yields a
 * confusing 500/404 later, which is the single most common integration mistake.
 */
export async function uploadFile(
  feature: Feature,
  bytes: Uint8Array,
  fileName: string,
  contentType = "image/jpeg",
): Promise<string> {
  const meta = await req<any>("POST", `/s2s/v2.0/file/${feature}`, {
    files: [{ content_type: contentType, file_name: fileName, file_size: bytes.byteLength }],
  });
  const file = (meta.data?.files ?? meta.files)?.[0];
  if (!file?.file_id) throw new YouCamError("File API returned no file_id", 500);

  const put = file.requests?.[0];
  if (!put?.url) throw new YouCamError("File API returned no upload URL", 500);

  const putRes = await fetch(put.url, {
    method: put.method ?? "PUT",
    headers: Object.fromEntries(
      Object.entries(put.headers ?? {}).map(([k, v]) => [k, String(v)]),
    ),
    body: bytes as unknown as BodyInit,
  });
  if (!putRes.ok) throw new YouCamError(`Presigned upload failed (${putRes.status})`, putRes.status);

  return file.file_id as string;
}

export interface TaskResult<T = any> {
  status: "success" | "error";
  results?: T;
  error?: string | null;
  /** Units this task consumed. 0 unless it succeeded. */
  unitsSpent: number;
}

/** Create a task and poll it to completion. */
export async function runTask<T = any>(
  feature: Feature,
  /** Task path when it differs from the file feature, e.g. "image-to-video/youcam". */
  taskPath: string,
  payload: Record<string, unknown>,
  opts: { timeoutMs?: number; signal?: AbortSignal } = {},
): Promise<TaskResult<T>> {
  const created = await req<any>("POST", `/s2s/v2.0/task/${taskPath}`, payload);
  const taskId = created.data?.task_id;
  if (!taskId) throw new YouCamError("Task creation returned no task_id", 500);

  const timeoutMs = opts.timeoutMs ?? 8 * 60_000;
  const started = Date.now();
  let delay = 2_000;

  while (Date.now() - started < timeoutMs) {
    if (opts.signal?.aborted) throw new YouCamError("Aborted", 499);
    await sleep(delay);
    delay = Math.min(delay * 1.3, 8_000);

    const polled = await req<any>("GET", `/s2s/v2.0/task/${taskPath}/${taskId}`);
    const state = polled.data?.task_status as string | undefined;

    if (state === "success") {
      return {
        status: "success",
        results: polled.data?.results as T,
        unitsSpent: UNIT_COST[feature] ?? 0,
      };
    }
    if (state === "error") {
      // Engine failures consume no units — safe (and correct) to retry.
      return {
        status: "error",
        error: polled.data?.error ?? polled.data?.error_message ?? "engine error",
        unitsSpent: 0,
      };
    }
  }
  throw new YouCamError("Polling timed out", 504);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Download a signed result URL immediately — these expire in ~2 hours. */
export async function downloadResult(url: string): Promise<Uint8Array> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new YouCamError(`Result download failed (${res.status})`, res.status);
  return new Uint8Array(await res.arrayBuffer());
}

/* ------------------------------------------------------------------ *
 * Feature wrappers. Payload shapes are the *verified live* ones.
 * ------------------------------------------------------------------ */

/** AI Skin Analysis. `format: "json"` returns scores inline instead of a ZIP. */
export async function analyzeSkin(fileId: string, concerns: string[]) {
  return runTask("skin-analysis", "skin-analysis", {
    src_file_id: fileId,
    dst_actions: concerns,
    format: "json",
  });
}

/**
 * AI Face Attribute & Ratio Analysis.
 * The published bundle documents a legacy `{request_id, payload:{file_sets,actions}}`
 * envelope — the live V2 endpoint REJECTS it. The working shape is flat, with
 * camelCase feature names.
 */
export async function analyzeFaceRatios(fileId: string, features: string[]) {
  return runTask("face-attr-analysis", "face-attr-analysis", {
    src_file_id: fileId,
    features,
    face_angle_strictness_level: "flexible",
  });
}

/** AI Photo Lighting — a real operator on the real file (our strongest evidence axis). */
export async function relight(fileId: string) {
  return runTask("lighting", "lighting", { src_file_id: fileId });
}

/**
 * AI Video Generator (image-to-video). Used here as a *capture-variance
 * instrument*: one call yields 81 frames of the same person, so we can measure
 * how much a score moves across plausible captures.
 * `resolution` and `dst_duration` are REQUIRED.
 */
export async function generateCaptures(
  fileId: string,
  prompt: string,
  resolution: "480" | "720" | "1080" = "480",
) {
  return runTask("image-to-video", "image-to-video/youcam", {
    src_file_id: fileId,
    resolution,
    dst_duration: 5,
    prompt,
    model: "youcam-video-v2",
  });
}

/** AI Photo Background Removal. Flat payload — not the nested file_sets envelope. */
export async function removeBackground(fileId: string) {
  return runTask("sod", "sod", { src_file_id: fileId });
}
