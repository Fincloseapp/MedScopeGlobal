/**
 * ViaLongeVita logo, favicon and app-icon chrome. Shared by vialongevita-pay and
 * vialongevita-static; brandVlvHtml must stay idempotent because pay re-serves
 * static shells.
 */

import { apiNotFoundResponse, looksLikeLegacyNotFound, vlvNotFoundResponse } from "./vlv-not-found.js";

export const VLV_BRAND_QA = "logo-2026-12-11";
const V = "20261211";
const A = "/assets/vialongevita";

// Intrinsic SVG sizes from logo-horizontal-*.svg / logo-full-footer*.svg (viewBox 470.6 x 100).
const LOGO_RATIO = 4.706;
const HEADER_H = 40;
const FOOTER_H = 44;

const BRAND_CSS = `.vlv-logo{display:inline-flex;align-items:center;line-height:0;text-decoration:none;transition:opacity .15s ease}
.vlv-logo:hover,.vlv-logo:focus-visible{opacity:.85}
.vlv-logo img{display:block;height:${HEADER_H}px;width:auto;max-width:none}
@media (max-width:640px){.vlv-logo img{height:30px}}
.vlv-footer-logo{display:inline-block;margin:.9rem 0 .35rem;line-height:0;text-decoration:none}
.vlv-footer-logo img{display:block;height:${FOOTER_H}px;width:auto;max-width:100%}
.vlv-app-icon{display:inline-flex;flex:none;align-items:center;justify-content:center;background:#0B0F17;border-radius:22%;box-shadow:inset 0 0 0 1px #C5B386}
.vlv-app-icon img{display:block;width:64%!important;height:64%!important;border-radius:0!important;box-shadow:none!important;background:none!important}
.vlv-app-dl .vlv-app-icon{margin:0 0 .75rem;align-self:start}`;

function headTags() {
  return `<link rel="icon" href="/favicon.svg?v=${V}" type="image/svg+xml"/><link rel="icon" href="/favicon.ico?v=${V}" sizes="32x32"/><link rel="apple-touch-icon" href="${A}/apple-touch-icon.png?v=${V}" sizes="180x180"/><meta name="theme-color" content="#0B0F17"/><style id="vlv-brand-css">${BRAND_CSS}</style>`;
}

function isDarkColor(value) {
  const v = String(value || "").trim().toLowerCase();
  if (!v) return true;
  // Header/footer custom properties on VLV shells are all night/ink tones.
  if (v.startsWith("var(")) return true;
  const hex = v.match(/#([0-9a-f]{3}|[0-9a-f]{6})\b/);
  if (!hex) return !/(#fff|white|cream|paper|sand)/.test(v);
  let h = hex[1];
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.45;
}

// Last background declared for a selector wins, mirroring the cascade for these flat rules.
function backgroundFor(html, cls) {
  const re = new RegExp(`\\.${cls}\\s*\\{([^}]*)\\}`, "g");
  let bg = null;
  for (const m of String(html).matchAll(re)) {
    const decl = m[1].match(/background(?:-color)?\s*:\s*([^;}]+)/i);
    if (decl) bg = decl[1];
  }
  return bg;
}

export function vlvHeaderLogo(lang, dark = true) {
  const en = lang === "en";
  const w = Math.round(HEADER_H * LOGO_RATIO);
  return `<a class="vlv-logo" data-vlv-logo="1" href="${en ? "/en" : "/"}" aria-label="${en ? "ViaLongeVita – Home" : "ViaLongeVita – Úvodní stránka"}"><img src="${A}/logo-horizontal-${dark ? "dark" : "light"}.svg?v=${V}" alt="" width="${w}" height="${HEADER_H}"/></a>`;
}

export function vlvFooterLogo(lang, dark = false) {
  const en = lang === "en";
  const w = Math.round(FOOTER_H * LOGO_RATIO);
  return `<a class="vlv-footer-logo" href="${en ? "/en" : "/"}" aria-label="${en ? "ViaLongeVita – Home" : "ViaLongeVita – Úvodní stránka"}"><img src="${A}/logo-full-footer${dark ? "-dark" : ""}.svg?v=${V}" alt="ViaLongeVita · vialongevita.com" width="${w}" height="${FOOTER_H}" loading="lazy"/></a>`;
}

export function vlvAppIcon(size) {
  const s = Math.max(24, Number(size) || 64);
  return `<span class="vlv-app-icon" aria-hidden="true" style="width:${s}px;height:${s}px"><img src="${A}/logo-symbol.svg?v=${V}" alt="" width="${Math.round(s * 0.64)}" height="${Math.round(s * 0.64)}"/></span>`;
}

function detectLang(html, hint) {
  const m = String(html).match(/<html[^>]*\blang=["'](en|cs)/i);
  if (m) return m[1].toLowerCase();
  return hint === "en" ? "en" : "cs";
}

/**
 * AdSense Auto ads: the client script URL already enables page-level ads.
 * A second push({ enable_page_level_ads: true }) throws TagError in the browser.
 */
export function dedupeAdsense(html) {
  let out = String(html || "");
  // Script URL already has ?client=ca-pub-… (Auto ads). Extra push({google_ad_client…})
  // throws TagError ("Only one…" / "already have ads"). Nested overlays:{} breaks [^}]*.
  out = out.replace(
    /<script\b[^>]*>\s*\(window\.adsbygoogle\s*=\s*window\.adsbygoogle\s*\|\|\s*\[\]\)\.push\(\{[\s\S]*?google_ad_client[\s\S]*?\}\);\s*<\/script>/gi,
    ""
  );
  out = out.replace(
    /\(window\.adsbygoogle\s*=\s*window\.adsbygoogle\s*\|\|\s*\[\]\)\.push\(\{[\s\S]*?google_ad_client[\s\S]*?\}\);?/gi,
    ""
  );
  out = out.replace(
    /\(window\.adsbygoogle=window\.adsbygoogle\|\|\[\]\)\.push\(\{google_ad_client:\\+"ca-pub-[^"\\]+\\+",[\s\S]*?\}\);?/g,
    ""
  );
  return out;
}

/** Drop machine-ops notes if a shell or upstream ever includes them. Visitors get the magazine, not a workstation status. */
export function scrubVisitorHtml(html) {
  return dedupeAdsense(
    String(html || "").replace(
      /davidzeg|agent\s+worker\s+start|cloudflared|trycloudflare|\bngrok\b|127\.0\.0\.1|\blocalhost(?::\d+)?\b/gi,
      ""
    )
  );
}

/** Homepage nav label — keep CS/EN in sync across pay chrome, static shells, MagAZINE rewrites. */
export const VLV_PROTO_NAV_CS = "Domácí cvičení a protokoly";
export const VLV_PROTO_NAV_EN = "Home exercise & protocols";

/** Rewrite stale protocol-nav link text to match the homepage (idempotent). */
export function rewriteProtocolNavLabels(html) {
  return String(html || "")
    .replace(/>Návod na dlouhověkost</g, `>${VLV_PROTO_NAV_CS}<`)
    .replace(/>Návod</g, `>${VLV_PROTO_NAV_CS}<`)
    .replace(/>Domácí cvičení</g, `>${VLV_PROTO_NAV_CS}<`)
    .replace(/>Pohybové protokoly</g, `>${VLV_PROTO_NAV_CS}<`)
    .replace(/>Longevity guide</g, `>${VLV_PROTO_NAV_EN}<`)
    .replace(/>Home exercise</g, `>${VLV_PROTO_NAV_EN}<`)
    .replace(/>Movement protocols</gi, `>${VLV_PROTO_NAV_EN}<`)
    // Bare "Guide" only when it is the protokoly nav link (avoid rewriting body copy).
    .replace(
      /(<a\b[^>]*href="[^"]*\/vialongevita\/protokoly"[^>]*>)\s*Guide\s*(<\/a>)/gi,
      `$1${VLV_PROTO_NAV_EN}$2`
    );
}

function normalizePublicHtml(html) {
  return String(html || "")
    .replace(/\/assets\/vialongevita\/(?:assets\/vialongevita\/)+og-default\.png/gi, "/assets/vialongevita/og-default.png")
    .replace(/(?<!\/assets\/vialongevita)\/og-default\.png/gi, "/assets/vialongevita/og-default.png")
    .replace(/\/assets\/vialongevita\/install-og\.png/gi, "/assets/vialongevita/og-default.png")
    .replace(/VitaScope,?/gi, "")
    .replace(/,{2,}/g, ",")
    .replace(/Články čísla/g, "Články a odborné protokoly");
}

export function brandVlvHtml(html, localeHint) {
  let out = normalizePublicHtml(rewriteProtocolNavLabels(scrubVisitorHtml(html)));
  if (!out || out.includes(`data-vlv-brand="${VLV_BRAND_QA}"`)) return out;
  if (!/vlv-site-header|vlv-site-footer|data-site="vialongevita"/.test(out)) return out;
  const lang = detectLang(out, localeHint);

  out = out.replace(/<link\b[^>]*\brel=["'](?:shortcut icon|icon|apple-touch-icon|apple-touch-icon-precomposed|mask-icon)["'][^>]*>/gi, "");
  out = out.replace(/<meta\b[^>]*\bname=["']theme-color["'][^>]*>/gi, "");
  out = /<\/head>/i.test(out) ? out.replace(/<\/head>/i, `${headTags()}</head>`) : headTags() + out;
  out = out.replace(/<html\b([^>]*)>/i, (m, attrs) => (/data-vlv-brand=/.test(attrs) ? m : `<html${attrs} data-vlv-brand="${VLV_BRAND_QA}">`));

  const headerDark = isDarkColor(backgroundFor(out, "vlv-site-header"));
  out = out.replace(/<header\b[^>]*\bclass="[^"]*\bvlv-site-header\b[^"]*"[^>]*>[\s\S]*?<\/header>/gi, (block) =>
    block.replace(/<a\b[^>]*\bclass="[^"]*\bvlv-wordmark\b[^"]*"[^>]*>[\s\S]*?<\/a>/i, vlvHeaderLogo(lang, headerDark))
  );

  const footerDark = isDarkColor(backgroundFor(out, "vlv-site-footer") || "#f3ecdf");
  out = out.replace(/<footer\b[^>]*\bclass="[^"]*\bvlv-site-footer\b[^"]*"[^>]*>[\s\S]*?<\/footer>/gi, (block) => {
    if (block.includes("vlv-footer-logo")) return block;
    let f = block
      .replace(/<p class="vlv-footer-brand">[\s\S]*?<\/p>\s*/i, "")
      .replace(/<p class="vlv-domain">[\s\S]*?<\/p>\s*/i, "")
      .replace(/<p><strong>ViaLongeVita<\/strong>\s*·\s*vialongevita\.com<\/p>\s*/i, "")
      .replace(/Al Synaptica Research(?: Institute)? s\.r\.o\.(?:,?\s*IČO\s*06024963)?/gi, "ViaLongeVita")
      .replace(/IČO\s*06024963/gi, "")
      .replace(
        /<p class="vlv-fine">[\s\S]*?Al Synaptica[\s\S]*?<\/p>/gi,
        '<p class="vlv-fine">Vydává ViaLongeVita · <a href="https://vialongevita.com">vialongevita.com</a> · <a href="mailto:info@vialongevita.com">info@vialongevita.com</a></p>'
      );
    const logo = vlvFooterLogo(lang, footerDark);
    return f.replace(/(<footer\b[^>]*>)/i, `$1${logo}`);
  });

  // The old raster lockup baked in a dark rectangle; it only ever sat on navy surfaces.
  out = out.replace(
    /<img\b[^>]*\bsrc="\/assets\/vialongevita\/lockup\.png"[^>]*>/gi,
    `<img src="${A}/logo-full-footer-dark.svg?v=${V}" alt="ViaLongeVita · vialongevita.com" width="420" height="${Math.round(420 / LOGO_RATIO)}"/>`
  );
  out = out.replace(/<div class="vlv-app-dl-mark"[^>]*>[\s\S]*?<\/div>/gi, vlvAppIcon(64));
  out = out.replace(/<img src="\/assets\/vialongevita\/icon-192\.png" alt="" width="(\d+)" height="\d+"[^>]*\/?>/gi, (m, w) => vlvAppIcon(Number(w)));
  return out;
}

export async function brandVlvResponse(response, request) {
  if (!response) return response;
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, "") || "/";
  const locale = path.startsWith("/en") ? "en" : "cs";
  const ct = response.headers.get("content-type") || "";

  if (path.startsWith("/api/") && response.status === 404) {
    if (/application\/json/i.test(ct)) return response;
    return apiNotFoundResponse();
  }

  if (response.status === 404 && (request.method === "GET" || request.method === "HEAD")) {
    if (path.startsWith("/api/")) return apiNotFoundResponse();
    if (/text\/html|text\/plain/i.test(ct) || !ct) {
      if (request.method === "HEAD") return vlvNotFoundResponse(locale);
      const body = await response.text();
      if (String(body).includes('data-vlv-404="1"')) {
        const headers = new Headers(response.headers);
        headers.set("content-type", "text/html; charset=utf-8");
        headers.delete("content-length");
        return new Response(body, { status: 404, headers });
      }
      return vlvNotFoundResponse(locale);
    }
  }

  if (response.status !== 200 || request.method !== "GET") return response;
  if (!/text\/html/i.test(ct) || response.webSocket) return response;
  const html = await response.text();
  if (looksLikeLegacyNotFound(html)) return vlvNotFoundResponse(locale);
  let out = html;
  try {
    out = brandVlvHtml(html);
  } catch {
    out = scrubVisitorHtml(html);
  }
  const headers = new Headers(response.headers);
  headers.delete("content-length");
  if (out !== html) headers.set("x-vlv-brand", VLV_BRAND_QA);
  return new Response(out, { status: response.status, statusText: response.statusText, headers });
}
