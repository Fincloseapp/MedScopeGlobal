/**
 * ViaLongeVita-only static overlays (protocol photo sheets, icons, inzerce).
 * Routes are limited to vialongevita.com — never medscopeglobal.com.
 *
 * Note: vialongevita-pay previously owned broad cs/en wildcards and stole
 * query-string requests from more specific static routes (CF 1101 / old Flow).
 * Pay routes are now narrowed; protokoly wildcards stay on this worker.
 */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const host = (request.headers.get("host") || url.hostname).split(":")[0].toLowerCase();
    if (host !== "vialongevita.com" && host !== "www.vialongevita.com") {
      return new Response("ViaLongeVita static only", { status: 404 });
    }

    let path = url.pathname;
    if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
    const lower = path.toLowerCase();

    const isProtokoly =
      lower === "/protokoly" ||
      lower === "/protokoly.html" ||
      lower === "/cs/protokoly" ||
      lower === "/cs/protokoly.html" ||
      lower === "/cs/vlv-protokoly" ||
      lower === "/cs/vlv-protokoly.html" ||
      lower === "/vialongevita/protokoly" ||
      lower === "/cs/vialongevita/protokoly" ||
      lower === "/cs/vialongevita/protokoly.html" ||
      lower === "/cs/vialongevita/protokoly-foto" ||
      lower === "/cs/vialongevita/protokoly-foto.html" ||
      lower === "/en/protokoly" ||
      lower === "/en/vlv-protokoly" ||
      lower === "/en/vlv-protokoly.html" ||
      lower === "/en/vialongevita/protokoly" ||
      lower === "/en/vialongevita/protokoly.html";

    const isHome =
      lower === "/cs" ||
      lower === "/cs/vialongevita" ||
      lower === "/en" ||
      lower === "/en/vialongevita" ||
      lower === "/en-us" ||
      lower === "/en-us/vialongevita";

    if (isProtokoly) {
      url.pathname = lower.startsWith("/en")
        ? "/_vlv/en/vialongevita/protokoly.html"
        : "/_vlv/cs/vialongevita/protokoly.html";
    } else if (isHome) {
      url.pathname = lower.startsWith("/en") ? "/_vlv/en.html" : "/_vlv/cs.html";
      // Prefer locale home shell; fall back handled by ASSETS 404 → worker not_found.
    } else if (lower === "/cs/inzerce") {
      url.pathname = "/_vlv/cs/inzerce.html";
    } else if (lower === "/en/inzerce" || lower === "/en-us/inzerce") {
      url.pathname = "/_vlv/en/inzerce.html";
    }

    // Always strip search before ASSETS — query on the binding can 1101.
    url.search = "";
    url.hash = "";

    try {
      const res = await env.ASSETS.fetch(url);
      if (!res || !res.ok) return new Response("Not found", { status: 404 });
      const headers = new Headers(res.headers);
      if (url.pathname.endsWith(".html")) {
        headers.set("content-type", "text/html; charset=utf-8");
        headers.set("cache-control", "public, max-age=60, must-revalidate");
      } else if (url.pathname.endsWith(".webmanifest") || url.pathname.endsWith(".json")) {
        headers.set("content-type", "application/manifest+json; charset=utf-8");
        headers.set("cache-control", "public, max-age=60, must-revalidate");
      } else if (url.pathname.endsWith(".js")) {
        headers.set("content-type", "text/javascript; charset=utf-8");
        headers.set("cache-control", "public, max-age=60, must-revalidate");
      } else if (url.pathname.endsWith(".css")) {
        headers.set("content-type", "text/css; charset=utf-8");
        headers.set("cache-control", "public, max-age=120, must-revalidate");
      } else if (/\.(png|jpg|jpeg|svg|webp)$/i.test(url.pathname)) {
        headers.set("cache-control", "public, max-age=300, must-revalidate");
      }
      headers.set("x-vlv-static-overlay", "1");
      headers.set("x-vlv-photo-sheets", "1");
      if (isHome) {
        headers.set("x-vlv-home", "1");
        headers.set("cache-control", "public, max-age=60, must-revalidate");
        headers.set("cdn-cache-control", "no-cache");
      }
      return new Response(res.body, { status: 200, headers });
    } catch (err) {
      const msg = err && err.message ? String(err.message) : "worker error";
      return new Response("vlv-static: " + msg, {
        status: 500,
        headers: {
          "content-type": "text/plain; charset=utf-8",
          "x-vlv-static-overlay": "error",
        },
      });
    }
  },
};
