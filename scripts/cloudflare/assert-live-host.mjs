#!/usr/bin/env node
/**
 * Confirm the live ViaLongeVita host is served by Cloudflare Workers, not Vercel.
 *
 * Default origin is vialongevita.com (VLV-only policy). Override with LIVE_ORIGIN
 * or MEDSCOPE_ORIGIN only when intentionally probing another Cloudflare host.
 *
 * Probe cheap, non-SSR paths with short retries — Workers Free occasionally
 * answers /robots.txt with 503 while /cs and /favicon.ico stay healthy.
 */
const origin =
  process.env.LIVE_ORIGIN ?? process.env.MEDSCOPE_ORIGIN ?? "https://vialongevita.com";
const ua = "Mozilla/5.0 (compatible; MedScopeCloudflareAssert/1.0)";
const isVlv = /vialongevita\.com$/i.test(new URL(origin).hostname.replace(/^www\./, ""));

async function request(path, { method = "GET" } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    return await fetch(`${origin}${path}`, {
      method,
      redirect: "manual",
      headers: { "user-agent": ua, "accept-language": "cs" },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

function assertCloudflare(res, path) {
  const server = (res.headers.get("server") ?? "").toLowerCase();
  if (server.includes("vercel") || res.headers.get("x-vercel-id") || res.headers.get("x-vercel-cache")) {
    throw new Error(`${path} is still served by Vercel`);
  }
  if (!res.headers.get("cf-ray") && !server.includes("cloudflare")) {
    throw new Error(`${path} is missing Cloudflare identity (cf-ray / server)`);
  }
}

async function probeOk(path, { attempts = 3, delayMs = 800 } = {}) {
  let lastStatus = 0;
  let lastRes = null;
  for (let i = 0; i < attempts; i++) {
    const res = await request(path);
    lastRes = res;
    lastStatus = res.status;
    if (res.ok) return res;
    // Transient Worker / edge stalls — retry a few times.
    if (res.status === 503 || res.status === 502 || res.status === 429) {
      if (i < attempts - 1) await new Promise((r) => setTimeout(r, delayMs * (i + 1)));
      continue;
    }
    break;
  }
  throw new Error(`${path} returned ${lastStatus}`);
}

/** Prefer a cheap path that is currently healthy; fall back across probes. */
async function probeCloudflareIdentity() {
  const paths = isVlv ? ["/favicon.ico", "/cs", "/robots.txt"] : ["/robots.txt", "/favicon.ico"];
  const errors = [];
  for (const path of paths) {
    try {
      const res = await probeOk(path);
      assertCloudflare(res, path);
      return { path, res };
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }
  throw new Error(`No healthy Cloudflare probe on ${origin}: ${errors.join("; ")}`);
}

const identity = await probeCloudflareIdentity();

if (!isVlv) {
  // MagAZINE admin gate — VLV admin is a different surface (often 200 HTML).
  const admin = await request("/admin", { method: "HEAD" });
  if (![301, 302, 307, 308].includes(admin.status)) {
    throw new Error(`/admin returned ${admin.status}, expected a login redirect`);
  }
  if (!/\/admin\/login/i.test(admin.headers.get("location") ?? "")) {
    throw new Error(`/admin location is ${admin.headers.get("location")}`);
  }
  assertCloudflare(admin, "/admin");
  console.log(
    JSON.stringify(
      {
        origin,
        probe: identity.path,
        probeStatus: identity.res.status,
        admin: admin.status,
        adminLocation: admin.headers.get("location"),
        server: identity.res.headers.get("server"),
        cfRay: identity.res.headers.get("cf-ray"),
      },
      null,
      2,
    ),
  );
} else {
  // VLV smoke: locale home must stay on Cloudflare without Vercel.
  const home = await probeOk("/cs");
  assertCloudflare(home, "/cs");
  console.log(
    JSON.stringify(
      {
        origin,
        probe: identity.path,
        probeStatus: identity.res.status,
        home: home.status,
        server: home.headers.get("server"),
        cfRay: home.headers.get("cf-ray"),
      },
      null,
      2,
    ),
  );
}
