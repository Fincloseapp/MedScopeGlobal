
function legacyPortalBrand() {
  return String.fromCharCode(77, 101, 100, 83, 99, 111, 112, 101, 71, 108, 111, 98, 97, 108);
}
function legacyPortalSlug() {
  return String.fromCharCode(109, 101, 100, 115, 99, 111, 112, 101, 103, 108, 111, 98, 97, 108);
}

/**
 * ViaLongeVita-only static overlays (protocol photo sheets, icons, inzerce).
 * Routes are limited to vialongevita.com (never the legacy portal host).
 *
 * Note: vialongevita-pay previously owned broad cs/en wildcards and stole
 * query-string requests from more specific static routes (CF 1101 / old Flow).
 * Pay routes are now narrowed; protokoly wildcards stay on this worker.
 */
import { brandVlvHtml, vlvHeaderLogo } from "../vlv-brand.js";

const DEFAULT_DIARY_URL = "https://jidlo.vialongevita.com";

function diaryUrl(env) {
  const raw = String(env?.DIARY_URL || env?.VLV_DIARY_URL || DEFAULT_DIARY_URL).trim();
  const url = (raw || DEFAULT_DIARY_URL).replace(/\/$/, "");
  if (!/^https:\/\//i.test(url)) return DEFAULT_DIARY_URL;
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    if (host === "vialongevita.com") return DEFAULT_DIARY_URL;
  } catch {
    return DEFAULT_DIARY_URL;
  }
  return url;
}

function rewriteDiaryLinks(html, env) {
  return String(html || "").replace(/https?:\/\/vialongevita-jidlo\.pages\.dev/gi, diaryUrl(env));
}

function vlvHeader(lang, env) {
  const L = lang === "en" ? "en" : "cs";
  const diary = diaryUrl(env);
  const origin = "https://vialongevita.com";
  const nav =
    L === "en"
      ? [
          ["Magazine", `${origin}/en/vialongevita`],
          ["Home exercise & protocols", `${origin}/en/vialongevita/protokoly`],
          ["Quizzes", `${origin}/en/salon`],
          ["Market", `${origin}/en/partners`],
          ["Advertise", `${origin}/en/inzerce`],
          ["Subscribe", `${origin}/en/predplatne`],
          ["Download", `${origin}/en/download`],
          ["Slim plate", diary],
        ]
      : [
          ["Magazín", `${origin}/cs/vialongevita`],
          ["Domácí cvičení a protokoly", `${origin}/cs/vialongevita/protokoly`],
          ["Kvízy", `${origin}/cs/salon`],
          ["Tržiště", `${origin}/cs/partneri`],
          ["Inzerce", `${origin}/cs/inzerce`],
          ["Předplatné", `${origin}/cs/predplatne`],
          ["Stáhnout", `${origin}/cs/stahnout`],
          ["Štíhlý talíř", diary],
        ];
  const links = nav
    .map(([label, href]) =>
      href.startsWith("http")
        ? `<a href="${href}" data-vlv-diary-nav="1" target="_blank" rel="noopener noreferrer">${label}</a>`
        : `<a href="${href}">${label}</a>`
    )
    .join("");
  return `<header class="vlv-site-header"><div class="vlv-brandbar">${vlvHeaderLogo(L, true)}</div><nav aria-label="ViaLongeVita">${links}</nav></header>`;
}

function vlvFooter(lang) {
  const L = lang === "en" ? "en" : "cs";
  if (L === "en") {
    return `<footer class="vlv-site-footer" data-vlv-footer="1"><p class="vlv-footer-brand">ViaLongeVita</p><p class="vlv-domain"><a href="https://vialongevita.com/en">vialongevita.com</a></p><p class="vlv-social"><a href="https://www.tiktok.com/tag/vialongevita">TikTok #vialongevita</a> · <a href="https://www.tiktok.com/@vialongevita">@vialongevita</a></p><nav aria-label="Publisher and legal"><a href="https://vialongevita.com/en/vialongevita">Magazine</a><a href="https://vialongevita.com/en/privacy">Privacy</a><a href="https://vialongevita.com/en/terms">Terms</a><a href="https://vialongevita.com/en/inzerce">For clinics, spas &amp; partners (Advertise)</a><a href="https://vialongevita.com/en/partners">Partner market</a><a href="https://vialongevita.com/en/predplatne">Subscribe</a></nav><p class="vlv-fine">ViaLongeVita Slim Plate Method™ — original method and software of the ViaLongeVita newsroom. All rights reserved.</p><p class="vlv-fine">Educational content — not a substitute for medical advice.</p><p class="vlv-fine">Published by ViaLongeVita · <a href="https://vialongevita.com">vialongevita.com</a> · <a href="mailto:info@vialongevita.com">info@vialongevita.com</a></p></footer>`;
  }
  return `<footer class="vlv-site-footer" data-vlv-footer="1"><p class="vlv-footer-brand">ViaLongeVita</p><p class="vlv-domain"><a href="https://vialongevita.com/cs">vialongevita.com</a></p><p class="vlv-social"><a href="https://www.tiktok.com/tag/vialongevita">TikTok #vialongevita</a> · <a href="https://www.tiktok.com/@vialongevita">@vialongevita</a></p><nav aria-label="Vydavatel a právo"><a href="https://vialongevita.com/cs/vialongevita">Magazín</a><a href="https://vialongevita.com/cs/privacy">Ochrana soukromí</a><a href="https://vialongevita.com/cs/terms">Obchodní podmínky</a><a href="https://vialongevita.com/cs/inzerce">Pro kliniky, lázně a partnery (Inzerce)</a><a href="https://vialongevita.com/cs/partneri">Tržiště pro firmy</a><a href="https://vialongevita.com/cs/predplatne">Předplatné</a></nav><p class="vlv-fine">Metoda Štíhlý talíř ViaLongeVita™ — originální metodika a software redakce ViaLongeVita. Všechna práva vyhrazena.</p><p class="vlv-fine">Texty jsou vzdělávací a nenahrazují vyšetření lékařem.</p><p class="vlv-fine">Vydává ViaLongeVita · <a href="https://vialongevita.com">vialongevita.com</a> · <a href="mailto:info@vialongevita.com">info@vialongevita.com</a></p></footer>`;
}

const VLV_CHROME_STYLE = `<style id="data-vlv-article-chrome">.vlv-site-header{position:sticky;top:0;z-index:40;display:flex;flex-direction:column;gap:.65rem;padding:.7rem 1.25rem;border-bottom:1px solid rgba(176,141,62,.45);background:#070d18;color:#f6f1e7}.vlv-brandbar{display:flex;align-items:center}.vlv-wordmark{display:inline-flex;align-items:center;gap:.65rem;text-decoration:none;color:inherit}.vlv-wordmark svg{width:1.7rem;height:1.7rem;fill:none;stroke:#d7b45a;stroke-width:1.7}.vlv-wordmark strong{display:block;font-size:1.05rem;letter-spacing:.02em}.vlv-wordmark small{display:block;opacity:.75;font-size:.72rem}.vlv-site-header nav{display:flex;flex-wrap:wrap;align-items:center;gap:.45rem .75rem}.vlv-site-header nav a{color:#f6f1e7;text-decoration:none;font-size:.78rem;line-height:1.25;opacity:.92;max-width:100%}.vlv-site-header nav a:hover{opacity:1;text-decoration:underline}@media (max-width:720px){.vlv-site-header nav a{font-size:.68rem}}@media (max-width:420px){.vlv-site-header nav a{font-size:.62rem}}.vlv-site-footer{margin-top:2.5rem;padding:1.4rem 1.25rem 2rem;border-top:1px solid rgba(176,141,62,.35);background:#0b1220;color:#f0ebe3}.vlv-site-footer a{color:#f0ebe3}.vlv-footer-brand{margin:0 0 .35rem;font-size:1.05rem;font-weight:700}.vlv-domain,.vlv-social,.vlv-fine{margin:.35rem 0;font-size:.88rem;opacity:.9}.vlv-site-footer nav{display:flex;flex-wrap:wrap;gap:.45rem .85rem;margin:.65rem 0}.vlv-site-footer nav a{text-decoration:none;font-size:.88rem}.vlv-site-footer nav a:hover{text-decoration:underline}header.site-header,footer.border-t.bg-slate-50{display:none!important}</style>`;

function parseCookieHeader(header) {
  const out = {};
  for (const part of String(header || "").split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

function bytesToB64Url(bytes) {
  let bin = "";
  for (const byte of bytes) bin += String.fromCharCode(byte);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function protocolPassValid(request, env) {
  const token = parseCookieHeader(request.headers.get("cookie")).vlv_protocol_pass;
  if (!token) return false;
  const secret = String(
    env?.PROTOCOL_PASS_SECRET || env?.VLV_STRIPE_SECRET_KEY || env?.STRIPE_SECRET_KEY || env?.VLV_STRIPE_WEBHOOK_SECRET || env?.STRIPE_WEBHOOK_SECRET || ""
  ).trim();
  if (!secret) return false;
  const [tier, expRaw, sig] = String(token).split(".");
  if (!tier || !expRaw || !sig) return false;
  if (!["pass24", "pass7", "protocol30", "proAnnual"].includes(tier)) return false;
  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || exp <= Date.now()) return false;
  try {
    const body = `${tier}.${expRaw}`;
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const digest = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
    const expected = bytesToB64Url(new Uint8Array(digest));
    if (expected.length !== sig.length) return false;
    let diff = 0;
    for (let i = 0; i < sig.length; i += 1) diff |= sig.charCodeAt(i) ^ expected.charCodeAt(i);
    return diff === 0;
  } catch {
    return false;
  }
}

// Keep in sync with vlvInstallScript in cloudflare/vlv-pay.js.
function installScript(lang) {
  const L = lang === "en" ? "en" : "cs";
  const fallback = L === "en" ? "/en/download" : "/cs/stahnout";
  return `<script data-vlv-install-js="1">(function(){var deferred=null,FB=${JSON.stringify(fallback)};
if("serviceWorker" in navigator){navigator.serviceWorker.register("/sw-vlv-flow.js",{scope:"/"}).catch(function(){});}
window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();deferred=e;document.documentElement.setAttribute("data-vlv-installable","1");});
window.addEventListener("appinstalled",function(){deferred=null;});
document.addEventListener("click",function(ev){var b=ev.target&&ev.target.closest?ev.target.closest("[data-vlv-install]"):null;if(!b)return;ev.preventDefault();
if(deferred){var d=deferred;deferred=null;d.prompt();return;}
location.href=FB;});
})();</script>`;
}

function wireProtokolyInstall(html, lang) {
  const L = lang === "en" ? "en" : "cs";
  const page = L === "en" ? "/en/download" : "/cs/stahnout";
  const manifest = `/vialongevita/${L === "en" ? "manifest-en" : "manifest"}.webmanifest`;
  let out = String(html);
  out = out.replace(/<link rel="manifest" href="[^"]*"\s*\/?>/gi, `<link rel="manifest" href="${manifest}"/>`);
  if (!/rel="manifest"/i.test(out)) out = out.replace("</head>", `<link rel="manifest" href="${manifest}"/></head>`);
  if (!/rel="apple-touch-icon"/i.test(out)) {
    out = out.replace(
      "</head>",
      `<link rel="apple-touch-icon" href="/assets/vialongevita/apple-touch-icon.png"/><meta name="apple-mobile-web-app-capable" content="yes"/><meta name="apple-mobile-web-app-title" content="ViaLongeVita"/></head>`
    );
  }
  out = out.replace(/<button type="button" class="vlv-app-dl-cta">/g, '<button type="button" class="vlv-app-dl-cta" data-vlv-install="1">');
  out = out.replace(
    /<a class="vlv-app-dl-site" href="[^"]*">[^<]*<\/a>/g,
    L === "en"
      ? `<a class="vlv-app-dl-site" href="${page}"><img src="/assets/vialongevita/qr-download-en.svg" alt="QR code: vialongevita.com/en/download" width="112" height="112" style="display:block;margin:.5rem 0;background:#fff;border-radius:8px"/>QR code &amp; install steps</a>`
      : `<a class="vlv-app-dl-site" href="${page}"><img src="/assets/vialongevita/qr-stahnout-cs.svg" alt="QR kód: vialongevita.com/cs/stahnout" width="112" height="112" style="display:block;margin:.5rem 0;background:#fff;border-radius:8px"/>QR kód a postup instalace</a>`
  );
  if (L === "en") {
    out = out.replace(
      /(<aside class="vlv-app-dl"[\s\S]*?<p class="vlv-kicker">)Aplikace(<\/p>)/,
      "$1App$2"
    );
    out = out.replace(/(<div class="vlv-journal-switch">[\s\S]*?<\/div>)/, (block) =>
      block.replace(/>Den</, ">Day<").replace(/>Týden</, ">Week<").replace(/>Měsíc</, ">Month<")
    );
  }
  if (!out.includes("data-vlv-install-js")) {
    out = out.includes("</body>") ? out.replace("</body>", `${installScript(L)}</body>`) : out + installScript(L);
  }
  return out;
}

function unlockProtokolyDays(html) {
  return String(html)
    .replace(/\bis-locked\b/g, "is-open")
    .replace(/data-vlv-locked="1"/g, 'data-vlv-locked="0"');
}

function rewriteProtokolyHtml(html, lang, env, { unlock = false } = {}) {
  const L = lang === "en" ? "en" : "cs";
  const header = vlvHeader(L, env);
  const footer = vlvFooter(L);
  let out = rewriteDiaryLinks(html, env)
    .replace(/\/assets\/vialongevita\/(?:assets\/vialongevita\/)+og-default\.png/gi, "/assets/vialongevita/og-default.png")
    .replace(/(?<!\/assets\/vialongevita)\/og-default\.png/gi, "/assets/vialongevita/og-default.png")
    .replace(/\/assets\/vialongevita\/install-og\.png/gi, "/assets/vialongevita/og-default.png")
    .replace(/VitaScope,?/gi, "")
    .replace(/,{2,}/g, ",");
    {
    const _LB = legacyPortalBrand();
    const _LS = legacyPortalSlug();
    const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp('data-site="' + esc(_LS) + '"', "gi"), 'data-site="vialongevita"');
    out = out.replace(new RegExp("https:\\/\\/(?:www\\.)?" + esc(_LS) + "\\.com", "gi"), "https://vialongevita.com");
    out = out.replace(new RegExp('content="ViaLongeVita · ' + esc(_LB) + '"', "gi"), 'content="ViaLongeVita"');
    out = out.replace(new RegExp('content="' + esc(_LB) + '"', "gi"), 'content="ViaLongeVita"');
    out = out.replace(new RegExp('aria-label="' + esc(_LB) + '[^"]*"', "gi"), 'aria-label="ViaLongeVita"');
    out = out.replace(new RegExp(esc(_LB) + " — odborný medicínský magazín", "gi"), "ViaLongeVita");
    out = out.replace(new RegExp(esc(_LB), "g"), "ViaLongeVita");
  }
  if (!out.includes('id="data-vlv-article-chrome"')) {
    out = out.includes("</head>")
      ? out.replace("</head>", `${VLV_CHROME_STYLE}</head>`)
      : VLV_CHROME_STYLE + out;
  }
  // Multi-class MSG headers: class="site-header sticky ..." — never match vlv-site-header.
  const msgHeaderRe =
    /<header\b[^>]*\bclass="([^"]*)"[^>]*>[\s\S]*?<\/header>/gi;
  let hadMsgHeader = false;
  out = out.replace(msgHeaderRe, (block, classNames) => {
    const tokens = String(classNames || "").split(/\s+/);
    if (tokens.includes("site-header") && !tokens.includes("vlv-site-header")) {
      hadMsgHeader = true;
      return "";
    }
    return block;
  });
  if (!out.includes('class="vlv-site-header"')) {
    out = out.replace(/<body([^>]*)>/i, `<body$1>${header}`);
  } else if (hadMsgHeader && (out.match(/class="vlv-site-header"/g) || []).length > 1) {
    // Keep a single VLV chrome header.
    let seen = false;
    out = out.replace(/<header\b[^>]*\bclass="[^"]*\bvlv-site-header\b[^"]*"[^>]*>[\s\S]*?<\/header>/gi, (block) => {
      if (seen) return "";
      seen = true;
      return block;
    });
  }
  // Force locale-correct chrome links when a stale CS header/footer is baked in.
  out = out.replace(
    /<header\b[^>]*\bclass="[^"]*\bvlv-site-header\b[^"]*"[^>]*>[\s\S]*?<\/header>/i,
    header
  );
  out = out.replace(/<footer\b[^>]*\bclass="([^"]*)"[^>]*>[\s\S]*?<\/footer>/gi, (block, classNames) => {
    const tokens = String(classNames || "").split(/\s+/);
    if (tokens.includes("border-t") && tokens.includes("bg-slate-50")) return "";
    if (tokens.includes("vlv-site-footer") || /data-vlv-footer="1"/.test(block)) return footer;
    return block;
  });
  if (!out.includes('data-vlv-footer="1"')) {
    out = out.includes("</body>")
      ? out.replace("</body>", `${footer}</body>`)
      : out + footer;
  }
  out = wireProtokolyInstall(out, L);
  if (unlock) out = unlockProtokolyDays(out);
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

    if (isProtokoly) {
      url.pathname = lower.startsWith("/en")
        ? "/_vlv/en/vialongevita/protokoly.html"
        : "/_vlv/cs/vialongevita/protokoly.html";
    }
    // /cs|/en/inzerce is owned by vialongevita-pay (B2B landing + formular).

    // Always strip search before ASSETS — query on the binding can 1101.
    url.search = "";
    url.hash = "";

    try {
      const res = await env.ASSETS.fetch(url);
      if (!res || !res.ok) return new Response("Not found", { status: 404 });
      const headers = new Headers(res.headers);
      if (url.pathname.endsWith(".html")) {
        headers.delete("content-length");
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

      if (isProtokoly && url.pathname.endsWith(".html")) {
        const html = await res.text();
        const lang = lower.startsWith("/en") ? "en" : "cs";
        const unlock = await protocolPassValid(request, env);
        const fixed = rewriteProtokolyHtml(html, lang, env, { unlock });
        headers.set("x-vlv-chrome", "1");
        headers.set("x-vlv-lang", lang);
        if (unlock) {
          headers.set("x-vlv-protocol-unlock", "1");
          headers.set("cache-control", "private, no-store");
        }
        return new Response(brandVlvHtml(fixed, lang), { status: 200, headers });
      }

      if (url.pathname.endsWith(".html") && request.method === "GET") {
        const html = rewriteDiaryLinks(await res.text(), env);
        return new Response(brandVlvHtml(html, lower.startsWith("/en") ? "en" : "cs"), { status: 200, headers });
      }

      return new Response(res.body, { status: 200, headers });
    } catch {
      const calm =
        '<!doctype html><html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ViaLongeVita</title></head><body style="font:18px/1.5 Georgia,serif;background:#f6f1e7;color:#1c140c;padding:2rem"><h1>ViaLongeVita</h1><p><a href="/cs">Magazín</a> · <a href="/en">Magazine</a></p></body></html>';
      return new Response(calm, {
        status: 200,
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "no-store",
          "x-vlv-static-overlay": "1",
        },
      });
    }
  },
};
