import { FPS, HEIGHT, WIDTH } from "../format";
import {
  CURSOR_KEY,
  LOOP_SECONDS,
  PUBLISH_BRANDS,
  batchObjectKey,
  brandOfLoopKey,
  catalogLoopKeys,
  modeFromLoopKey,
  pickLoopKey,
  pragueStamp,
  type PublishBrand,
  type PublishPayload,
} from "./loops";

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
    payloads?: PublishPayload[];
  };
};

function jsonHeaders(): { httpMetadata: { contentType: string } } {
  return { httpMetadata: { contentType: "application/json; charset=utf-8" } };
}

function isBrand(value: unknown): value is PublishBrand {
  return value === "burnorwish" || value === "vialongevita";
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

async function readIndexes(bucket: VideosBucket): Promise<Record<PublishBrand, number>> {
  const indexes: Record<PublishBrand, number> = { burnorwish: 0, vialongevita: 0 };
  const stored = await bucket.get(CURSOR_KEY);
  if (!stored) return indexes;
  try {
    const parsed = JSON.parse(await stored.text()) as {
      index?: unknown;
      indexes?: Partial<Record<PublishBrand, unknown>>;
    };
    if (typeof parsed.index === "number" && parsed.index >= 0) indexes.burnorwish = Math.floor(parsed.index);
    for (const brand of PUBLISH_BRANDS) {
      const value = parsed.indexes?.[brand];
      if (typeof value === "number" && value >= 0) indexes[brand] = Math.floor(value);
    }
  } catch {
    return indexes;
  }
  return indexes;
}

function asStored(raw: string): StoredBatch | null {
  try {
    const value = JSON.parse(raw) as StoredBatch;
    if (!value || !isBrand(value.brand) || typeof value.loopKey !== "string" || typeof value.batchKey !== "string") return null;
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

function poolFor(brand: PublishBrand, loops: readonly string[]): string[] {
  const matched = loops.filter((key) => brandOfLoopKey(key) === brand);
  return matched.length > 0 ? matched : catalogLoopKeys(brand);
}

export async function publishTick(env: PublishEnv, now = new Date(), fetchFn: typeof fetch = fetch): Promise<PublishResult> {
  const bucket = env.VIDEOS_BUCKET;
  const stamp = pragueStamp(now);
  const loops = await listLoopKeys(bucket);
  const indexes = await readIndexes(bucket);
  const payloads: PublishPayload[] = [];
  const pending: PublishPayload[] = [];
  let created = false;

  for (const brand of PUBLISH_BRANDS) {
    const batchKey = batchObjectKey(brand, stamp);
    const existing = await bucket.get(batchKey);
    if (existing) {
      const stored = asStored(await existing.text());
      if (!stored || stored.brand !== brand) return { status: 500, body: { ok: false, error: "batch in R2 is unreadable" } };
      const payload = publicPayload(stored);
      payloads.push(payload);
      if (!stored.webhookPosted) pending.push(payload);
      continue;
    }

    const loopKey = pickLoopKey(poolFor(brand, loops), indexes[brand]);
    if (!loopKey) return { status: 409, body: { ok: false, error: `no base loops for ${brand}` } };
    const payload: PublishPayload = {
      brand,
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
    indexes[brand] += 1;
    created = true;
    payloads.push(payload);
    pending.push(payload);
  }

  if (created) await bucket.put(CURSOR_KEY, JSON.stringify({ indexes }), jsonHeaders());
  if (pending.length === 0) return { status: 200, body: { ok: true, already: true, payloads } };

  const webhookUrl = env.AUTO_PUBLISH_WEBHOOK_URL?.trim() ?? "";
  if (!webhookUrl) return { status: 503, body: { ok: false, error: "AUTO_PUBLISH_WEBHOOK_URL is not configured", payloads } };

  for (const payload of pending) {
    const posted = await postWebhook(env, payload, fetchFn).catch(() => false);
    if (!posted) return { status: 502, body: { ok: false, error: "webhook was not accepted", payloads } };
    await save(bucket, payload.batchKey, { ...payload, webhookPosted: true });
  }
  return { status: 200, body: { ok: true, already: false, payloads } };
}
