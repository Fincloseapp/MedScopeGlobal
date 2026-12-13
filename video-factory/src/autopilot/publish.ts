import {
  CURSOR_KEY,
  PUBLISH_BRAND,
  batchObjectKey,
  modeFromLoopKey,
  pickLoopKey,
  pragueStamp,
  type PublishPayload,
  LOOP_SECONDS,
} from "./loops";
import { FPS, HEIGHT, WIDTH } from "../format";

export interface VideosBucket {
  get(key: string): Promise<{ text(): Promise<string> } | null>;
  put(key: string, value: string, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
  list(options?: { prefix?: string; cursor?: string }): Promise<{
    objects: Array<{ key: string }>;
    truncated: boolean;
    cursor?: string;
  }>;
}

export type PublishEnv = {
  AUTO_PUBLISH_WEBHOOK_URL?: string;
  VIDEOS_BUCKET: VideosBucket;
};

type StoredBatch = PublishPayload & { webhookPosted: boolean };

export class MemoryVideosBucket implements VideosBucket {
  readonly objects = new Map<string, string>();

  async get(key: string): Promise<{ text(): Promise<string> } | null> {
    const value = this.objects.get(key);
    if (value === undefined) return null;
    return { text: async () => value };
  }

  async put(key: string, value: string): Promise<void> {
    this.objects.set(key, value);
  }

  async list(): Promise<{ objects: Array<{ key: string }>; truncated: boolean }> {
    return {
      objects: [...this.objects.keys()].sort().map((key) => ({ key })),
      truncated: false,
    };
  }
}

export type PublishResult = {
  status: number;
  body: {
    ok: boolean;
    already?: boolean;
    error?: string;
    payload?: PublishPayload;
  };
};

function jsonHeaders(): { httpMetadata: { contentType: string } } {
  return { httpMetadata: { contentType: "application/json; charset=utf-8" } };
}

async function listLoopKeys(bucket: VideosBucket): Promise<string[]> {
  const keys: string[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 20; page += 1) {
    const listed = await bucket.list({ prefix: "base-loops/", cursor });
    for (const object of listed.objects) {
      if (object.key.endsWith(".mp4")) keys.push(object.key);
    }
    if (!listed.truncated || !listed.cursor) break;
    cursor = listed.cursor;
  }
  return keys.sort();
}

async function readCursor(bucket: VideosBucket): Promise<number> {
  const stored = await bucket.get(CURSOR_KEY);
  if (!stored) return 0;
  try {
    const parsed = JSON.parse(await stored.text()) as { index?: unknown };
    return typeof parsed.index === "number" && Number.isFinite(parsed.index) && parsed.index >= 0 ? Math.floor(parsed.index) : 0;
  } catch {
    return 0;
  }
}

function asStored(raw: string): StoredBatch | null {
  try {
    const value = JSON.parse(raw) as StoredBatch;
    if (!value || value.brand !== PUBLISH_BRAND || typeof value.loopKey !== "string" || typeof value.batchKey !== "string") return null;
    return value;
  } catch {
    return null;
  }
}

function publicPayload(stored: StoredBatch): PublishPayload {
  return {
    brand: stored.brand,
    mode: stored.mode,
    loopKey: stored.loopKey,
    batchKey: stored.batchKey,
    stamp: stored.stamp,
    createdAt: stored.createdAt,
    textFree: true,
    seconds: LOOP_SECONDS,
    width: WIDTH,
    height: HEIGHT,
    fps: FPS,
  };
}

async function postWebhook(env: PublishEnv, payload: PublishPayload, fetchFn: typeof fetch): Promise<boolean> {
  const url = env.AUTO_PUBLISH_WEBHOOK_URL?.trim() ?? "";
  if (!url) return false;
  const response = await fetchFn(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15000),
  });
  return response.ok;
}

async function save(bucket: VideosBucket, key: string, stored: StoredBatch): Promise<void> {
  await bucket.put(key, JSON.stringify(stored), jsonHeaders());
}

export async function publishTick(env: PublishEnv, now = new Date(), fetchFn: typeof fetch = fetch): Promise<PublishResult> {
  const bucket = env.VIDEOS_BUCKET;
  const stamp = pragueStamp(now);
  const batchKey = batchObjectKey(stamp);
  const existing = await bucket.get(batchKey);
  if (existing) {
    const stored = asStored(await existing.text());
    if (!stored) return { status: 500, body: { ok: false, error: "batch in R2 is unreadable" } };
    const payload = publicPayload(stored);
    if (stored.webhookPosted) return { status: 200, body: { ok: true, already: true, payload } };
    const posted = await postWebhook(env, payload, fetchFn).catch(() => false);
    if (!posted) {
      return { status: 502, body: { ok: false, error: "webhook was not accepted", payload } };
    }
    await save(bucket, batchKey, { ...stored, webhookPosted: true });
    return { status: 200, body: { ok: true, already: false, payload } };
  }

  const loops = await listLoopKeys(bucket);
  const index = await readCursor(bucket);
  const loopKey = pickLoopKey(loops, index);
  if (!loopKey) return { status: 409, body: { ok: false, error: "no base loops in R2" } };

  const payload: PublishPayload = {
    brand: PUBLISH_BRAND,
    mode: modeFromLoopKey(loopKey),
    loopKey,
    batchKey,
    stamp,
    createdAt: now.toISOString(),
    textFree: true,
    seconds: LOOP_SECONDS,
    width: WIDTH,
    height: HEIGHT,
    fps: FPS,
  };
  await save(bucket, batchKey, { ...payload, webhookPosted: false });
  await bucket.put(CURSOR_KEY, JSON.stringify({ index: index + 1 }), jsonHeaders());

  const webhookUrl = env.AUTO_PUBLISH_WEBHOOK_URL?.trim() ?? "";
  if (!webhookUrl) {
    return { status: 503, body: { ok: false, error: "AUTO_PUBLISH_WEBHOOK_URL is not configured", payload } };
  }
  const posted = await postWebhook(env, payload, fetchFn).catch(() => false);
  if (!posted) return { status: 502, body: { ok: false, error: "webhook was not accepted", payload } };
  await save(bucket, batchKey, { ...payload, webhookPosted: true });
  return { status: 200, body: { ok: true, already: false, payload } };
}
