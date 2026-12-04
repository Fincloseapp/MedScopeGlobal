/**
 * ViaLongeVita-only static overlays (icons, install/PWA, inzerce shell).
 * Routes are limited to vialongevita.com — never medscopeglobal.com.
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

    if (lower === "/cs/inzerce") {
      url.pathname = "/_vlv/cs/inzerce.html";
    } else if (lower === "/en/inzerce" || lower === "/en-us/inzerce") {
      url.pathname = "/_vlv/en/inzerce.html";
    }

    const assetReq = new Request(url.toString(), { method: "GET" });
    const res = await env.ASSETS.fetch(assetReq);
    if (!res.ok) {
      return new Response("Not found", { status: 404 });
    }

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
    } else if (/\.(png|jpg|jpeg|svg|webp)$/i.test(url.pathname)) {
      headers.set("cache-control", "public, max-age=300, must-revalidate");
    }
    headers.set("x-vlv-static-overlay", "1");
    return new Response(res.body, { status: 200, headers });
  },
};
