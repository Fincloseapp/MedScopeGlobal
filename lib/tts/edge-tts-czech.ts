/**
 * Microsoft Edge neural TTS — post-2026 endpoint (api.msedgeservices.com).
 * Used when the PC has no locale-matched SAPI / Web Speech voice (common for Czech on EN Windows).
 */

import { createHash, randomBytes } from "node:crypto";
import WebSocket from "ws";

export const CZECH_EDGE_VOICES = {
  female: "cs-CZ-VlastaNeural",
  male: "cs-CZ-AntoninNeural",
} as const;

export type CzechEdgeGender = keyof typeof CZECH_EDGE_VOICES;

/** ShortName neural voices by content locale + gender. */
const LOCALE_EDGE_VOICES: Record<string, { female: string; male: string; ssmlLang: string }> = {
  cs: {
    female: "cs-CZ-VlastaNeural",
    male: "cs-CZ-AntoninNeural",
    ssmlLang: "cs-CZ",
  },
  sk: {
    female: "sk-SK-ViktoriaNeural",
    male: "sk-SK-LukasNeural",
    ssmlLang: "sk-SK",
  },
  de: {
    female: "de-DE-KatjaNeural",
    male: "de-DE-ConradNeural",
    ssmlLang: "de-DE",
  },
  en: {
    female: "en-US-JennyNeural",
    male: "en-US-GuyNeural",
    ssmlLang: "en-US",
  },
};

const TRUSTED_CLIENT_TOKEN = "6A5AA1D4EAFF4E9FB37E23D68491D6F4";
const WIN_EPOCH = 11644473600;
const S_TO_NS = 1e9;
const CHROMIUM_FULL_VERSION = "143.0.3650.75";
const DEFAULT_TIMEOUT_MS = 35_000;

function generateSecMsGec(): string {
  let ticks = Date.now() / 1000;
  ticks += WIN_EPOCH;
  ticks -= ticks % 300;
  ticks = (ticks * (S_TO_NS / 100));
  const str = `${Math.floor(ticks)}${TRUSTED_CLIENT_TOKEN}`;
  return createHash("sha256").update(str, "ascii").digest("hex").toUpperCase();
}

function connectId(): string {
  return randomBytes(16).toString("hex");
}

function dateToString(): string {
  return new Date().toString();
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function friendlyVoiceName(shortName: string): string {
  // cs-CZ-VlastaNeural → Microsoft Server Speech Text to Speech Voice (cs-CZ, VlastaNeural)
  const m = shortName.match(/^([a-z]{2}-[A-Z]{2})-(.+)$/);
  if (!m) return shortName;
  return `Microsoft Server Speech Text to Speech Voice (${m[1]}, ${m[2]})`;
}

function resolveLocalePack(lang?: string | null) {
  const primary = (lang ?? "cs").toLowerCase().slice(0, 2);
  return LOCALE_EDGE_VOICES[primary] ?? LOCALE_EDGE_VOICES.cs!;
}

function resolveEdgeVoice(
  gender: CzechEdgeGender = "female",
  lang?: string | null,
  explicit?: string
): { shortName: string; ssmlLang: string } {
  if (explicit?.trim()) {
    const short = explicit.trim();
    const pack = resolveLocalePack(short.slice(0, 2));
    return { shortName: short, ssmlLang: pack.ssmlLang };
  }
  const env = process.env.EDGE_TTS_VOICE?.trim();
  if (env && /^[a-z]{2}-[A-Z]{2}-/.test(env)) {
    const pack = resolveLocalePack(env.slice(0, 2));
    return { shortName: env, ssmlLang: pack.ssmlLang };
  }
  const pack = resolveLocalePack(lang);
  return { shortName: pack[gender], ssmlLang: pack.ssmlLang };
}

export type EdgeTtsOptions = {
  gender?: CzechEdgeGender;
  voice?: string;
  /** BCP-47 or primary of the opened page (cs, en, sk, de…). */
  lang?: string;
  rate?: string;
  pitch?: string;
  timeoutMs?: number;
};

async function synthesizeOnce(
  trimmed: string,
  opts: EdgeTtsOptions
): Promise<Buffer> {
  const gender = opts.gender ?? "female";
  const { shortName, ssmlLang } = resolveEdgeVoice(gender, opts.lang, opts.voice);
  const rate = opts.rate ?? "-8%";
  const pitch = opts.pitch ?? "+0Hz";
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const voice = friendlyVoiceName(shortName);

  const gec = generateSecMsGec();
  const url =
    `wss://api.msedgeservices.com/tts/cognitiveservices/websocket/v1` +
    `?Ocp-Apim-Subscription-Key=${TRUSTED_CLIENT_TOKEN}` +
    `&Sec-MS-GEC=${gec}` +
    `&Sec-MS-GEC-Version=1-${CHROMIUM_FULL_VERSION}` +
    `&ConnectionId=${connectId()}`;

  const chunks: Buffer[] = [];

  await new Promise<void>((resolve, reject) => {
    let settled = false;
    const finish = (err?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
          ws.close();
        }
      } catch {
        /* ignore */
      }
      if (err) reject(err);
      else resolve();
    };

    const timer = setTimeout(() => finish(new Error("Edge TTS timeout")), timeoutMs);

    const ws = new WebSocket(url, {
      headers: {
        "User-Agent":
          `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0`,
        Origin: "chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold",
        Pragma: "no-cache",
        "Cache-Control": "no-cache",
      },
    });

    ws.on("unexpected-response", (_req: unknown, res: { statusCode?: number }) => {
      finish(new Error(`Edge TTS handshake ${res.statusCode}`));
    });
    ws.on("error", (err: Error) => finish(err instanceof Error ? err : new Error(String(err))));
    ws.on("open", () => {
      ws.send(
        `X-Timestamp:${dateToString()}\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"true"},"outputFormat":"audio-24khz-48kbitrate-mono-mp3"}}}}\r\n`
      );
      const ssml =
        `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='${ssmlLang}'>` +
        `<voice name='${voice}'>` +
        `<prosody pitch='${pitch}' rate='${rate}' volume='+0%'>${escapeXml(
          trimmed.slice(0, 4096)
        )}</prosody>` +
        `</voice></speak>`;
      ws.send(
        `X-RequestId:${connectId()}\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:${dateToString()}Z\r\nPath:ssml\r\n\r\n${ssml}`
      );
    });
    ws.on("message", (message: Buffer | ArrayBuffer | string, isBinary: boolean) => {
      if (!isBinary) {
        const str = message.toString();
        if (str.includes("Path:turn.end")) finish();
        return;
      }
      const buf = Buffer.isBuffer(message) ? message : Buffer.from(message as ArrayBuffer);
      if (buf.length < 2) return;
      const headerLength = buf.readUInt16BE(0);
      if (headerLength + 2 > buf.length) return;
      const data = buf.subarray(headerLength + 2);
      if (data.length) chunks.push(data);
    });
    ws.on("close", () => finish());
  });

  if (!chunks.length) throw new Error("Edge TTS returned no audio");
  return Buffer.concat(chunks);
}

/** Synthesize locale-matched neural speech via Microsoft Edge TTS. */
export async function synthesizeCzechEdgeTts(
  text: string,
  opts: EdgeTtsOptions = {}
): Promise<Buffer> {
  const trimmed = text.trim();
  if (!trimmed) throw new Error("Empty text for Edge TTS");

  let lastError: Error | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await synthesizeOnce(trimmed, opts);
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      const msg = lastError.message;
      // Retry once on rate-limit / transient handshake failure.
      if (!/429|timeout|handshake 5\d\d/i.test(msg) || attempt === 1) break;
      await new Promise((r) => setTimeout(r, 1200));
    }
  }
  throw lastError ?? new Error("Edge TTS failed");
}

export function isEdgeTtsAvailable(): boolean {
  return typeof process !== "undefined" && Boolean(process.versions?.node);
}

export function edgeVoiceForLocale(
  lang: string | null | undefined,
  gender: CzechEdgeGender = "female"
): string {
  return resolveEdgeVoice(gender, lang).shortName;
}
