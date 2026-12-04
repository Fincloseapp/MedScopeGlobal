#!/usr/bin/env node
/**
 * Confirm the live origin is served by Cloudflare Workers, not Vercel.
 *
 * Prefer LIVE_ORIGIN / MEDSCOPE_ORIGIN. ViaLongeVita work verifies
 * https://vialongevita.com (not medscopeglobal.com).
 *
 * Probe only cheap, non-SSR paths. Host identity is already on /robots.txt.
 */
const origin = (
  process.env.LIVE_ORIGIN ??
  process.env.MEDSCOPE_ORIGIN ??
  "https://vialongevita.com"
).replace(/\/$/, "");
const ua = "Mozilla/5.0 (compatible; MedScopeCloudflareAssert/1.0)";
const magazine = /vialongevita\.com$/i.test(new URL(origin).hostname);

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

const robots = await request("/robots.txt");
if (!robots.ok) {
  throw new Error(`/robots.txt returned ${robots.status}`);
}
assertCloudflare(robots, "/robots.txt");

const admin = await request("/admin", { method: "HEAD" });
const adminRedirect = [301, 302, 307, 308].includes(admin.status);
const adminLogin = /\/admin\/login/i.test(admin.headers.get("location") ?? "");
let adminOk = false;
if (adminRedirect && adminLogin) {
  assertCloudflare(admin, "/admin");
  adminOk = true;
} else if (magazine) {
  // Magazine host has no MedScope admin gate; prove CF on a static shell instead.
  const home = await request("/cs", { method: "HEAD" });
  if (!home.ok && home.status !== 405) {
    throw new Error(`/cs returned ${home.status}`);
  }
  assertCloudflare(home.status === 405 ? await request("/cs") : home, "/cs");
  adminOk = true;
} else if (admin.status === 403) {
  // WAF challenge / bot block still proves Cloudflare ownership.
  assertCloudflare(admin, "/admin");
  adminOk = true;
} else {
  throw new Error(`/admin returned ${admin.status}, expected a login redirect`);
}

if (!adminOk) {
  throw new Error(`/admin location is ${admin.headers.get("location")}`);
}

console.log(
  JSON.stringify(
    {
      origin,
      magazine,
      robots: robots.status,
      admin: admin.status,
      adminLocation: admin.headers.get("location"),
      server: robots.headers.get("server"),
      cfRay: robots.headers.get("cf-ray"),
    },
    null,
    2,
  ),
);
