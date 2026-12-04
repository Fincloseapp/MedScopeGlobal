import {
  isProtocolTier,
  protocolTierDurationMs,
  type ProtocolTierId,
} from "@/lib/protocols/pricing";

export const PROTOCOL_PASS_COOKIE = "vlv_protocol_pass";

export type ProtocolPass = {
  valid: boolean;
  tier?: ProtocolTierId;
  exp?: number;
};

function passSecret(): string {
  // Prefer a dedicated secret; otherwise the Stripe secret key so cookies set by
  // vialongevita-pay (VLV_STRIPE_SECRET_KEY) validate on MagAZINE SSR.
  return (
    process.env.PROTOCOL_PASS_SECRET ||
    process.env.VLV_STRIPE_SECRET_KEY ||
    process.env.STRIPE_SECRET_KEY ||
    process.env.VLV_STRIPE_WEBHOOK_SECRET ||
    process.env.STRIPE_WEBHOOK_SECRET ||
    process.env.CRON_SECRET ||
    ""
  ).trim();
}

function bytesToB64Url(bytes: Uint8Array): string {
  let bin = "";
  for (const byte of bytes) bin += String.fromCharCode(byte);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function sign(body: string): Promise<string> {
  const secret = passSecret();
  if (!secret) throw new Error("PROTOCOL_PASS_SECRET missing");
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  return bytesToB64Url(new Uint8Array(sig));
}

function signaturesMatch(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function signProtocolPass(tier: ProtocolTierId, now = Date.now()): Promise<string> {
  const exp = now + protocolTierDurationMs(tier);
  const body = `${tier}.${exp}`;
  return `${body}.${await sign(body)}`;
}

export async function readProtocolPass(token: string | undefined | null, now = Date.now()): Promise<ProtocolPass> {
  if (!token || !passSecret()) return { valid: false };
  const [tier, expRaw, sig] = token.split(".");
  if (!tier || !expRaw || !sig || !isProtocolTier(tier)) return { valid: false };
  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || exp <= now) return { valid: false };
  try {
    const expected = await sign(`${tier}.${expRaw}`);
    if (!signaturesMatch(expected, sig)) return { valid: false };
  } catch {
    return { valid: false };
  }
  return { valid: true, tier, exp };
}

export function protocolPassCookieOptions(exp: number) {
  const maxAge = Math.max(60, Math.floor((exp - Date.now()) / 1000));
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}
