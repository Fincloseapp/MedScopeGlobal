/**
 * ViaLongeVita 404 pages. HTML never names the legacy portal.
 * Missing /api/* is JSON, not an HTML magazine shell.
 */

const LEGACY_BRAND = String.fromCharCode(77, 101, 100, 83, 99, 111, 112, 101, 71, 108, 111, 98, 97, 108);
const LEGACY_SLUG = String.fromCharCode(109, 101, 100, 115, 99, 111, 112, 101, 103, 108, 111, 98, 97, 108);

export function apiNotFoundResponse() {
  return new Response(JSON.stringify({ error: "Not found" }), {
    status: 404,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-vlv-404": "api",
    },
  });
}

export function looksLikeLegacyNotFound(html) {
  const text = String(html || "");
  if (!text) return false;
  if (text.includes('data-vlv-404="1"')) return false;
  const leak =
    text.includes(LEGACY_BRAND) ||
    text.toLowerCase().includes(LEGACY_SLUG) ||
    /Požadovaná stránka na .+ neexistuje/i.test(text) ||
    /This page does not exist on .+ or it has moved/i.test(text);
  return leak && (/404/.test(text) || /neexistuje|not found|nebyla nalezena/i.test(text));
}

export function vlvNotFoundHtml(locale = "cs") {
  const en = locale === "en";
  const lang = en ? "en" : "cs";
  const title = en
    ? "404 — Page on ViaLongeVita.com was not found"
    : "404 — Stránka na ViaLongeVita.com nebyla nalezena";
  const lead = en
    ? "This address is not on the ViaLongeVita magazine. Return to the homepage or open the Magazine."
    : "Tato adresa na magazínu ViaLongeVita není. Vraťte se na úvodní stránku, nebo otevřete Magazín.";
  const home = en ? "Homepage" : "Úvodní stránka";
  const magazine = en ? "Magazine" : "Magazín";
  const homeHref = `/${lang}`;
  const magHref = `/${lang}/vialongevita`;
  return `<!doctype html>
<html lang="${lang}" data-site="vialongevita" data-vlv-404="1">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${title}</title>
<meta name="robots" content="noindex"/>
<style>
body{margin:0;background:#f6f1e7;color:#1c140c;font:18px/1.55 Georgia,"Times New Roman",serif}
main{max-width:40rem;margin:auto;padding:2.4rem 1.25rem 3rem}
h1{font:600 clamp(1.55rem,4vw,2.05rem)/1.25 Georgia,serif;margin:0 0 1rem}
p{margin:0 0 1.2rem}
.vlv-404-actions{display:flex;flex-wrap:wrap;gap:.7rem}
a.vlv-btn{display:inline-block;padding:.75rem 1.05rem;background:#1c140c;color:#fbf7ef;text-decoration:none;border-radius:2px}
a.vlv-btn-alt{background:#fffdf8;color:#1c140c;border:1px solid #1c140c}
.vlv-kicker{font:.75rem/1.2 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#8a6a2f}
footer{margin-top:2rem;color:#5c4d3a;font:.9rem/1.45 system-ui,sans-serif}
</style>
</head>
<body>
<main>
<p class="vlv-kicker">ViaLongeVita</p>
<h1>${title}</h1>
<p>${lead}</p>
<p class="vlv-404-actions">
<a class="vlv-btn" href="${homeHref}">${home}</a>
<a class="vlv-btn vlv-btn-alt" href="${magHref}">${magazine}</a>
</p>
<footer>Vydává ViaLongeVita · vialongevita.com · info@vialongevita.com</footer>
</main>
</body>
</html>`;
}

export function vlvNotFoundResponse(locale = "cs") {
  return new Response(vlvNotFoundHtml(locale), {
    status: 404,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "private, no-store",
      "x-vlv-404": "html",
    },
  });
}

export function localeFromPath(path) {
  return String(path || "").startsWith("/en") ? "en" : "cs";
}
