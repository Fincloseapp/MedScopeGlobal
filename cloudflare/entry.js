import worker from "../.open-next/worker.js";
import { checkout, goRedirect, listShops, saveLead, saveShop, saveSubscriber, stripeWebhook } from "./vlv-live.js";
import {
  handleDailyArticleCron,
  handleLiveIssue,
  handleMonthlyIssueCron,
  renderDbArticle,
} from "./vlv-editorial.js";
import { handleGrowthRequest, runGrowthCron } from "./vlv-growth.js";
import { apiNotFoundResponse, localeFromPath, looksLikeLegacyNotFound, vlvNotFoundResponse } from "./vlv-not-found.js";

export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from "../.open-next/worker.js";

const MAGAZINE_HOSTS = new Set(["vialongevita.com", "www.vialongevita.com"]);

function pulsePaths() {
  return ["/api/cron/agent-arena"];
}

async function runScheduledJobs(cron, scheduledTime, env) {
  const secret = env.CRON_SECRET;
  if (!secret) return;
  const authHeaders = { Authorization: `Bearer ${secret}` };
  if (cron === "0 * * * *") {
    await runGrowthCron(env);
    return;
  }
  if (cron === "0 5 1 * *") {
    await handleMonthlyIssueCron(
      new Request("https://vialongevita.com/api/cron/monthly-issue", { method: "GET", headers: authHeaders }),
      env
    );
    return;
  }
  if (cron === "0 6,18 * * *" && new Date(scheduledTime || Date.now()).getUTCHours() === 6) {
    await handleDailyArticleCron(
      new Request("https://vialongevita.com/api/cron/daily-article", { method: "GET", headers: authHeaders }),
      env
    );
    await runGrowthCron(env);
  }
  const origin = (env.NEXT_PUBLIC_SITE_URL || "https://medscopeglobal.com").replace(/\/$/, "");
  const fetcher = env.WORKER_SELF_REFERENCE?.fetch?.bind(env.WORKER_SELF_REFERENCE) ?? fetch;
  for (const path of pulsePaths()) {
    await fetcher(
      new Request(`${origin}${path}`, {
        method: "GET",
        headers: authHeaders,
      })
    );
  }
}

function hostnameOf(request) {
  return (request.headers.get("host") || new URL(request.url).hostname).split(":")[0].toLowerCase();
}

function homeLocale(request) {
  const first = (request.headers.get("accept-language") || "cs").split(",")[0].trim().toLowerCase();
  return first.startsWith("en") ? "en" : "cs";
}

/** Paths served by the Next app on the magazine host (not static `/_vlv/*.html`). */
function mapMagazineAppPath(pathname) {
  const raw = pathname.split("?")[0];
  const lower = (raw.length > 1 && raw.endsWith("/") ? raw.slice(0, -1) : raw).toLowerCase();
  const localeMatch = lower.match(/^\/(cs|en)(\/.*)?$/);
  const locale = localeMatch ? localeMatch[1] : null;
  const rest = localeMatch ? localeMatch[2] || "/" : lower;

  // Locale apex and magazine home → Next /vialongevita (static _vlv/*.html is not in ASSETS).
  if (rest === "/" || rest === "") {
    return locale ? `/${locale}/vialongevita` : "/vialongevita";
  }
  if (rest === "/protokoly" || rest.startsWith("/protokoly/")) {
    return locale ? `/${locale}/vialongevita${rest}` : `/vialongevita${rest}`;
  }
  if (rest === "/vialongevita" || rest.startsWith("/vialongevita/")) {
    return locale ? `/${locale}${rest}` : rest;
  }
  if (rest === "/salon" || rest.startsWith("/salon/")) {
    return locale ? `/${locale}/vialongevita${rest}` : `/vialongevita${rest}`;
  }
  if (rest === "/trziste" || rest.startsWith("/trziste/")) {
    return locale ? `/${locale}/vialongevita${rest}` : `/vialongevita${rest}`;
  }
  return null;
}

/** Static magazine home shell — OpenNext SSR on Free Workers returns CF 1101. */
function magazineHomeShellAsset(pathname) {
  let path = pathname.split("?")[0];
  if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  const lower = path.toLowerCase();
  if (lower === "/cs" || lower === "/cs/vialongevita") return "/_vlv/cs.html";
  if (
    lower === "/en" ||
    lower === "/en-us" ||
    lower === "/en-uk" ||
    lower === "/en/vialongevita" ||
    lower === "/en-us/vialongevita"
  ) {
    return "/_vlv/en.html";
  }
  return null;
}

/** Static Flow HTML shell — avoids OpenNext SSR on Free Workers (cold-start 1101). */
function protokolyShellAsset(pathname) {
  let path = pathname.split("?")[0];
  if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  const lower = path.toLowerCase();
  if (
    lower === "/protokoly" ||
    lower === "/vialongevita/protokoly" ||
    lower === "/cs/protokoly" ||
    lower === "/cs/vialongevita/protokoly"
  ) {
    return "/_vlv/cs/vialongevita/protokoly.html";
  }
  if (
    lower === "/en/protokoly" ||
    lower === "/en/vialongevita/protokoly" ||
    lower === "/en-us/vialongevita/protokoly" ||
    lower === "/en-uk/vialongevita/protokoly"
  ) {
    return "/_vlv/en/vialongevita/protokoly.html";
  }
  return null;
}

function magazineAsset(pathname) {
  let path = pathname.split("?")[0];
  if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  const lower = path.toLowerCase();
  if (lower === "/cs" || lower === "/cs/vialongevita") return "/_vlv/cs.html";
  if (
    lower === "/en" ||
    lower === "/en-us" ||
    lower === "/en-uk" ||
    lower === "/en/vialongevita" ||
    lower === "/en-us/vialongevita"
  ) {
    return "/_vlv/en.html";
  }
  const match = lower.match(/^\/(cs|en-us|en-uk|en)(\/.*)$/);
  if (!match) return null;
  const locale = match[1] === "cs" ? "cs" : "en";
  const rest = match[2].replace(/[^a-z0-9/_-]+/g, "-").replace(/\/+$/g, "");
  if (!rest) return `/_vlv/${locale}.html`;
  return `/_vlv/${locale}${rest}.html`;
}

async function serveAsset(request, env, assetPath) {
  const url = new URL(request.url);
  url.pathname = assetPath;
  url.search = "";
  const response = await env.ASSETS.fetch(new Request(url.toString(), { method: "GET" }));
  if (!response.ok) return null;
  const headers = new Headers(response.headers);
  headers.set("content-type", "text/html; charset=utf-8");
  // Flow shells change with figure deploys — keep edge cache short so Free ASSETS stay fresh.
  const flowShell = /protokoly\.html$/i.test(assetPath);
  headers.set(
    "cache-control",
    flowShell ? "public, max-age=60, s-maxage=60, must-revalidate" : "public, max-age=300"
  );
  headers.set("x-vlv-static", "1");
  return new Response(response.body, { status: 200, headers });
}

function aliasAsset(pathname) {
  const lower = pathname.toLowerCase();
  if (lower === "/cs/firmy/reklama/nova" || lower === "/cs/inzerce/formular") return "/_vlv/cs/inzerce.html";
  if (lower === "/en/firmy/reklama/nova" || lower === "/en/inzerce/formular" || lower === "/en-us/firmy/reklama/nova") {
    return "/_vlv/en/inzerce.html";
  }
  return null;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (
      (request.method === "GET" || request.method === "POST") &&
      url.pathname === "/api/cron/daily-article"
    ) {
      return handleDailyArticleCron(request, env);
    }
    if (
      (request.method === "GET" || request.method === "POST") &&
      url.pathname === "/api/cron/monthly-issue"
    ) {
      return handleMonthlyIssueCron(request, env);
    }
    const host = hostnameOf(request);
    if (MAGAZINE_HOSTS.has(host)) {
      if (host === "www.vialongevita.com") {
        url.hostname = "vialongevita.com";
        url.protocol = "https:";
        return Response.redirect(url.toString(), 308);
      }
      const growth = await handleGrowthRequest(request, env, ctx);
      if (growth) return growth;
      if (
        (request.method === "GET" || request.method === "POST") &&
        url.pathname === "/api/cron/vlv-growth"
      ) {
        const again = await handleGrowthRequest(request, env, ctx);
        if (again) return again;
      }
      if (request.method === "POST" && url.pathname === "/api/newsletter/subscribe") {
        return saveSubscriber(request, env);
      }
      if (request.method === "GET" && url.pathname === "/api/vlv/live-issue") {
        return handleLiveIssue(env);
      }
      if (request.method === "GET" && url.pathname === "/api/magazine/market") {
        return listShops(env);
      }
      if (request.method === "POST" && url.pathname === "/api/magazine/market") {
        return saveShop(request, env);
      }
      if (request.method === "POST" && url.pathname === "/api/vlv/lead") {
        return saveLead(request, env);
      }
      if ((request.method === "GET" || request.method === "HEAD") && url.pathname === "/api/vlv/checkout") {
        return checkout(request, env);
      }
      if (request.method === "POST" && url.pathname === "/api/vlv/stripe-webhook") {
        return stripeWebhook(request, env);
      }
      if (url.pathname.startsWith("/api/")) {
        return apiNotFoundResponse();
      }
      if ((request.method === "GET" || request.method === "HEAD") && url.pathname.startsWith("/go/")) {
        return goRedirect(url);
      }
      if (request.method === "GET" || request.method === "HEAD") {
        if (url.pathname === "/") {
          const dest = new URL(request.url);
          dest.pathname = `/${homeLocale(request)}`;
          return Response.redirect(dest, 302);
        }
        // Prefer static shells before OpenNext — Free Workers 1101 on magazine home SSR.
        const homeShell = magazineHomeShellAsset(url.pathname);
        if (homeShell) {
          const shelled = await serveAsset(request, env, homeShell);
          if (shelled) {
            return request.method === "HEAD"
              ? new Response(null, { status: 200, headers: shelled.headers })
              : shelled;
          }
        }
        const flowShell = protokolyShellAsset(url.pathname);
        if (flowShell) {
          const shelled = await serveAsset(request, env, flowShell);
          if (shelled) {
            return request.method === "HEAD"
              ? new Response(null, { status: 200, headers: shelled.headers })
              : shelled;
          }
        }
        // Next-backed magazine routes (Flow / salon / market) — never static-miss.
        const nextPath = mapMagazineAppPath(url.pathname);
        if (nextPath) {
          const appUrl = new URL(request.url);
          appUrl.pathname = nextPath;
          return worker.fetch(new Request(appUrl.toString(), request), env, ctx);
        }
        const asset = aliasAsset(url.pathname) || magazineAsset(url.pathname);
        if (asset) {
          const response = await serveAsset(request, env, asset);
          if (response) {
            return request.method === "HEAD" ? new Response(null, { status: 200, headers: response.headers }) : response;
          }
        }
        const dynArticle = url.pathname.match(/^\/(cs|en)\/article\/([a-z0-9-]+)\/?$/i);
        if (dynArticle) {
          const accessMode =
            String(request.headers.get("x-vlv-access") || "lock").toLowerCase() === "open"
              ? "open"
              : "lock";
          const rendered = await renderDbArticle(
            dynArticle[2],
            dynArticle[1].toLowerCase(),
            env,
            { accessMode }
          );
          if (rendered) {
            return request.method === "HEAD"
              ? new Response(null, { status: 200, headers: rendered.headers })
              : rendered;
          }
          // Never OpenNext-SSR magazine articles on Workers Free (Error 1102).
          const missLocale = dynArticle[1].toLowerCase();
          const miss = new Response(
            `<!doctype html><html lang="${missLocale}"><meta charset="utf-8"><title>ViaLongeVita</title><body style="font:18px/1.5 Georgia,serif;background:#f6f1e7;color:#1c140c;padding:2rem"><p>Článek nenalezen.</p><p><a href="/${missLocale}">Zpět na číslo</a></p></body></html>`,
            {
              status: 404,
              headers: {
                "content-type": "text/html; charset=utf-8",
                "cache-control": "public, max-age=60",
                "x-vlv-edge-article": "miss",
              },
            }
          );
          return request.method === "HEAD"
            ? new Response(null, { status: 404, headers: miss.headers })
            : miss;
        }
        // Prefer Next for remaining magazine paths. Static _vlv misses used to return a stub 404
        // that broke the apex home after assets dropped out of the Worker bundle.
      }
      const upstream = await worker.fetch(request, env, ctx);
      if (url.pathname.startsWith("/api/") && upstream.status === 404) return apiNotFoundResponse();
      if (upstream.status >= 300 && upstream.status < 400) {
        const location = String(upstream.headers.get("location") || "");
        const legacyHost = String.fromCharCode(109, 101, 100, 115, 99, 111, 112, 101, 103, 108, 111, 98, 97, 108) + ".com";
        if (location.toLowerCase().includes(legacyHost)) {
          return vlvNotFoundResponse(localeFromPath(url.pathname));
        }
      }
      if (upstream.status === 404) return vlvNotFoundResponse(localeFromPath(url.pathname));
      const ct = upstream.headers.get("content-type") || "";
      if (/text\/html/i.test(ct) && request.method === "GET") {
        const html = await upstream.clone().text();
        if (looksLikeLegacyNotFound(html)) return vlvNotFoundResponse(localeFromPath(url.pathname));
      }
      return upstream;
    }
    return worker.fetch(request, env, ctx);
  },
  scheduled(controller, env, ctx) {
    ctx.waitUntil(runScheduledJobs(controller?.cron ?? "", controller?.scheduledTime, env));
  },
};
