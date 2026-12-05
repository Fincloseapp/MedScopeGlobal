/**
 * ViaLongeVita-only static overlays (protocol photo sheets, icons, inzerce).
 * Routes are limited to vialongevita.com — never medscopeglobal.com.
 *
 * Note: vialongevita-pay previously owned broad cs/en wildcards and stole
 * query-string requests from more specific static routes (CF 1101 / old Flow).
 * Pay routes are now narrowed; protokoly wildcards stay on this worker.
 */

function vlvFooter(locale) {
  const lang = locale === "en" ? "en" : "cs";
  const cs = lang === "cs";
  const home = `/${lang}/vialongevita`;
  return `<footer class="vlv-site-footer" data-vlv-footer="1">
<p class="vlv-footer-brand">ViaLongeVita</p>
<p class="vlv-domain"><a href="https://vialongevita.com/${lang}">vialongevita.com</a></p>
<p class="vlv-social"><a href="https://www.tiktok.com/tag/vialongevita">TikTok #vialongevita</a> · <a href="https://www.tiktok.com/@vialongevita">@vialongevita</a></p>
<nav aria-label="${cs ? "Vydavatel a právo" : "Publisher & legal"}">
<a href="${home}">${cs ? "Časopis" : "Magazine"}</a>
<a href="/${lang}/privacy">${cs ? "Ochrana soukromí" : "Privacy"}</a>
<a href="/${lang}/terms">${cs ? "Obchodní podmínky" : "Terms"}</a>
<a href="/${lang}/inzerce">${cs ? "Inzerce" : "Advertise"}</a>
<a href="/${lang}/${cs ? "partneri" : "partners"}">${cs ? "Tržiště pro firmy" : "Partner market"}</a>
<a href="/${lang}/predplatne">${cs ? "Předplatné" : "Subscribe"}</a>
</nav>
<p class="vlv-fine">${cs ? "Vydává ViaLongeVita na vialongevita.com." : "Published by ViaLongeVita on vialongevita.com."}</p>
<p class="vlv-fine">Al Synaptica Research Institute s.r.o. · <a href="mailto:info@vialongevita.com">info@vialongevita.com</a></p>
</footer>`;
}

const FOOTER_CSS = `<style id="data-vlv-footer-css">.vlv-site-footer{margin-top:2.5rem;padding:1.75rem 1.25rem 2.75rem;border-top:1px solid rgba(28,20,12,.14);background:#f3ecdf;color:#5c4a32;font:0.9rem/1.45 system-ui,sans-serif}.vlv-site-footer a{color:#8a6a2f}.vlv-footer-brand{margin:0 0 .35rem;font:700 1.05rem/1.2 Georgia,"Times New Roman",serif;color:#1c140c}.vlv-domain{margin:0 0 .5rem}.vlv-social{margin:0 0 .85rem}.vlv-site-footer nav{display:flex;flex-wrap:wrap;gap:.55rem 1rem;margin:0 0 1rem}.vlv-site-footer nav a{text-decoration:none}.vlv-fine{margin:.35rem 0 0;font-size:.8rem;opacity:.92}</style>`;

function rewriteHtmlFooter(html, locale) {
  let out = String(html || "");
  out = out.replace(/https?:\/\/(www\.)?medscopeglobal\.com/gi, "https://vialongevita.com");
  out = out.replace(/\/assets\/logo\/Logo_Transparent[^"'\\\s>]*/g, "/assets/vialongevita/lockup.png");
  out = out.replace(/\/assets\/logo\/Logo_Negative[^"'\\\s>]*/g, "/assets/vialongevita/lockup.png");
  out = out.replace(/Stejný vydavatel vydává i (?:MedScopeGlobal\.com|vialongevita\.com)\.?/gi, "Vydává ViaLongeVita na vialongevita.com.");
  out = out.replace(/MedScopeGlobal\.com/gi, "vialongevita.com");
  out = out.replace(/MedScopeGlobal/gi, "ViaLongeVita");
  if (!out.includes("data-vlv-footer-css") && /<\/head>/i.test(out)) {
    out = out.replace(/<\/head>/i, `${FOOTER_CSS}</head>`);
  }
  const footer = vlvFooter(locale);
  if (/<footer\b/i.test(out)) {
    out = out.replace(/<footer\b[\s\S]*?<\/footer>/gi, footer);
  } else if (/<\/body>/i.test(out)) {
    out = out.replace(/<\/body>/i, `${footer}</body>`);
  }
  return out;
}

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

    const isInzerce = lower === "/cs/inzerce" || lower === "/en/inzerce" || lower === "/en-us/inzerce";
    const isPartneri =
      lower === "/cs/partneri" ||
      lower === "/en/partneri" ||
      lower === "/en/partners" ||
      lower === "/en-us/partners" ||
      lower === "/en-us/partneri";
    const rubrikaMatch = lower.match(/^\/(cs|en|en-us)\/rubrika\/(spanek|pohyb|jidlo|starnuti|prevence|aktuality)$/);
    const isRubrika = Boolean(rubrikaMatch);
    const isAdvertise =
      lower === "/advertise" ||
      lower === "/cs/advertise" ||
      lower === "/en/advertise" ||
      lower === "/en-us/advertise";

    if (isAdvertise) {
      const dest = new URL(request.url);
      dest.hostname = "vialongevita.com";
      dest.protocol = "https:";
      dest.pathname = lower.startsWith("/en") ? "/en/inzerce" : "/cs/inzerce";
      dest.search = "";
      return Response.redirect(dest.toString(), 302);
    }

    if (isProtokoly) {
      url.pathname = lower.startsWith("/en")
        ? "/_vlv/en/vialongevita/protokoly.html"
        : "/_vlv/cs/vialongevita/protokoly.html";
    } else if (isHome) {
      url.pathname = lower.startsWith("/en") ? "/_vlv/en.html" : "/_vlv/cs.html";
    } else if (lower === "/cs/inzerce") {
      url.pathname = "/_vlv/cs/inzerce.html";
    } else if (lower === "/en/inzerce" || lower === "/en-us/inzerce") {
      url.pathname = "/_vlv/en/inzerce.html";
    } else if (lower === "/cs/partneri") {
      url.pathname = "/_vlv/cs/partneri.html";
    } else if (
      lower === "/en/partneri" ||
      lower === "/en/partners" ||
      lower === "/en-us/partners" ||
      lower === "/en-us/partneri"
    ) {
      url.pathname = "/_vlv/en/partneri.html";
    } else if (rubrikaMatch) {
      const lang = rubrikaMatch[1].startsWith("en") ? "en" : "cs";
      // Flat ASSETS path — nested rubrika/*.html uploaded but 404'd on the binding.
      url.pathname = `/_vlv/${lang}/rubrika-${rubrikaMatch[2]}.html`;
    }

    // Always strip search before ASSETS — query on the binding can 1101.
    url.search = "";
    url.hash = "";

    try {
      const res = await env.ASSETS.fetch(url);
      if (!res || !res.ok) return new Response("Not found", { status: 404 });
      const headers = new Headers(res.headers);
      const isHtml = url.pathname.endsWith(".html");
      if (isHtml) {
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
      if (isProtokoly || isInzerce) headers.set("x-vlv-photo-sheets", "1");
      if (isPartneri) headers.set("x-vlv-partneri", "1");
      if (isRubrika) headers.set("x-vlv-rubrika", "1");
      if (isHome) {
        headers.set("x-vlv-home", "1");
        headers.set("cache-control", "public, max-age=60, must-revalidate");
        headers.set("cdn-cache-control", "no-cache");
      }

      if (isHtml && (isProtokoly || isInzerce || isHome || isPartneri || isRubrika)) {
        const locale = lower.startsWith("/en") ? "en" : "cs";
        const html = rewriteHtmlFooter(await res.text(), locale);
        headers.set("x-vlv-footer", "1");
        headers.delete("content-length");
        if (request.method === "HEAD") return new Response(null, { status: 200, headers });
        return new Response(html, { status: 200, headers });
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
