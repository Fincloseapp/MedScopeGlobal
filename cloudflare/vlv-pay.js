/**
 * ViaLongeVita Checkout + reading gate + account access.
 * Subscription is tied to the payer e-mail (password after payment).
 * Max 2 devices signed in at once. Secrets never live in this file.
 */
import {
  brandVlvResponse,
  rewriteProtocolNavLabels,
  vlvHeaderLogo,
  VLV_PROTO_NAV_CS,
  VLV_PROTO_NAV_EN,
} from "./vlv-brand.js";
import { apiNotFoundResponse, localeFromPath, looksLikeLegacyNotFound, vlvNotFoundResponse } from "./vlv-not-found.js";
import { talirDemoHtml as buildTalirDemo } from "./vlv-plan-box.js";
import { handleCalculatePlate } from "./vlv-plate-api.js";
import { handleB2bLead, handleB2bLeadApi, isTrzistePath } from "./vlv-b2b.js";
import {
  coverAltCs,
  coverForRubrika,
  listKvArticles,
  patchKvArticlesMedia,
  runEditorialPublish,
  scheduleEditorialCron,
  serveKvArticle,
} from "./vlv-editorial-cron.js";

function legacyPortalBrand() {
  return String.fromCharCode(77, 101, 100, 83, 99, 111, 112, 101, 71, 108, 111, 98, 97, 108);
}
function legacyPortalSlug() {
  return String.fromCharCode(109, 101, 100, 115, 99, 111, 112, 101, 103, 108, 111, 98, 97, 108);
}
import {
  assetV,
  heroPhoneMock,
  homeInstallExpand,
  methodSeal,
  proPriceCardHtml,
  reshapeHomeLayout,
  tripwireCtaLabel,
  tripwireTrustLine,
  verificationBoxHtml,
} from "./vlv-conversion-home.js";
import { cravingQuizBlock, handleQuizDiagnosis, quizPage } from "./vlv-quiz.js";
import {
  retentionAnchorSec,
  runRetentionDayCron,
  runRetentionMondayCron,
  sendRetentionEmail,
  tipsUnsubscribePage,
} from "./vlv-retention-mail.js";

const FREE_RATIO = 0.25;
const MONTH_MAX_AGE = 31 * 86400;
const YEAR_MAX_AGE = 366 * 86400;
const SESS_MAX_AGE = 180 * 86400;
const MAX_SESSIONS = 2;
const STRIPE_TIMEOUT_MS = 12_000;
const ORIGIN = "https://vialongevita.com";
const SESS_COOKIE = "vlv_sess";
const PROTOCOL_PASS_COOKIE = "vlv_protocol_pass";

const DEFAULT_DIARY_URL = "https://jidlo.vialongevita.com";

/** Food diary on jidlo.vialongevita.com (env DIARY_URL override). Never the magazine apex. */
function diaryUrl(env) {
  const raw = String(env?.DIARY_URL || env?.VLV_DIARY_URL || DEFAULT_DIARY_URL).trim();
  const url = (raw || DEFAULT_DIARY_URL).replace(/\/$/, "");
  if (!/^https:\/\//i.test(url)) return DEFAULT_DIARY_URL;
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    // Refuse pointing diary links at the magazine apex.
    if (host === "vialongevita.com") return DEFAULT_DIARY_URL;
  } catch {
    return DEFAULT_DIARY_URL;
  }
  return url;
}

/** Scrub leftover Pages.dev diary URLs from user-facing HTML. */
function rewriteDiaryLinks(html, env) {
  const diary = diaryUrl(env);
  return String(html || "").replace(/https?:\/\/vialongevita-jidlo\.pages\.dev/gi, diary);
}

function deskLabelFromSlug(slug, locale) {
  const s = String(slug || "").toLowerCase();
  const cs = locale !== "en";
  if (/spanek|sleep|astma|chrap/.test(s)) return cs ? "Spánek" : "Sleep";
  if (/pohyb|movement|chuze|sila|yoga|walk|balance|gym|vo2/.test(s)) return cs ? "Pohyb" : "Movement";
  if (/vyziva|jidlo|nutrition|food|talir|glp|stredomor|mediterranean|who-nastroj|who_nastroj|data-pro-zdravi/.test(s))
    return cs ? "Výživa" : "Nutrition";
  if (/starnuti|dlouhovekost|healthspan|aging/.test(s)) return cs ? "Zdravé stárnutí" : "Healthy aging";
  if (/prevence|prevention|wearable|sezonni|pad-neni|biohack/.test(s)) return cs ? "Prevence" : "Prevention";
  if (/aktualit|novink|news|cdc/.test(s)) return cs ? "Aktuality" : "News";
  if (/rozhovor|interview/.test(s)) return cs ? "Rozhovory" : "Interviews";
  return cs ? "Magazín" : "Magazine";
}

function isNutritionContent(html, pathHint = "") {
  const probe = `${pathHint} ${String(html || "").slice(0, 4000)}`.toLowerCase();
  return /vyziva|jidlo|nutrition|food|stredomor|mediterranean|tal[ií][rř]|glp-?1|who.*nastroj|data-pro-zdravi|jídelní|jideln/.test(
    probe
  );
}

function diaryNavLabel(locale) {
  return locale === "en" ? "Slim plate" : "Štíhlý talíř";
}

function diaryProductName(locale) {
  return locale === "en" ? "Plate" : "Talíř";
}

function diaryCtaHtml(locale, diary) {
  const cs = locale !== "en";
  const name = diaryProductName(locale);
  const img = "/assets/covers/food.webp";
  return `<aside class="vlv-plate-card" data-vlv-diary-cta="1">
<div class="vlv-plate-card-media"><img src="${img}" alt="" width="960" height="640" loading="lazy" decoding="async"/></div>
<div class="vlv-plate-card-body">
<p class="vlv-kicker">${name}</p>
<p>${
    cs
      ? "Sestavte dnešní talíř z českých jídel — bílkovina, vláknina a energie na jeden pohled."
      : "Build today's plate from simple meals — protein, fiber, and energy at a glance."
  }</p>
<p><a class="vlv-btn" href="${diary}" target="_blank" rel="noopener noreferrer">${
    cs ? "Sestavit dnešní talíř" : "Build today's plate"
  }</a></p>
</div>
</aside>`;
}

function injectNutritionDiaryCta(html, locale, diary) {
  let out = String(html || "");
  if (!out || out.includes("data-vlv-diary-cta") || !isNutritionContent(out)) return out;
  const cta = diaryCtaHtml(locale, diary);
  if (/data-vlv-diary-cta|vlv-plate-card/i.test(out)) return out;
  if (/id="pokracovat"/i.test(out)) {
    return out.replace(/<section id="pokracovat"/i, `${cta}<section id="pokracovat"`);
  }
  if (/<aside class="vlv-continue"/i.test(out)) {
    return out.replace(/<aside class="vlv-continue"/i, `${cta}<aside class="vlv-continue"`);
  }
  if (/<\/main>/i.test(out)) return out.replace(/<\/main>/i, `${cta}</main>`);
  return out + cta;
}

function softenMediaPlayers(html, locale) {
  let out = String(html || "");
  const cs = locale !== "en";
  out = out.replace(
    /<section class="vlv-tiktok"[^>]*>[\s\S]*?<\/section>/gi,
    `<section class="vlv-tiktok" data-vlv-tiktok="link" aria-label="TikTok"><a class="vlv-tiktok-card" href="https://www.tiktok.com/@vialongevita" target="_blank" rel="noopener noreferrer"><strong>${
      cs ? "ViaLongeVita na TikToku" : "ViaLongeVita on TikTok"
    }</strong><span>${
      cs ? "Otevřít profil — bez vloženého přehrávače" : "Open profile — no embedded player"
    }</span></a></section>`
  );
  out = out.replace(/<div class="article-audio-bar[\s\S]*?<\/div>/gi, "");
  out = out.replace(/Unable to load player\.?\s*Please refresh[\s\S]{0,48}try again\.?/gi, "");
  if (!out.includes("data-vlv-media-guard") && /<\/head>/i.test(out)) {
    out = out.replace(
      /<\/head>/i,
      `<style id="data-vlv-media-guard">.vlv-tiktok-card{display:flex;flex-direction:column;gap:.35rem;max-width:28rem;margin:1rem auto;padding:1.15rem 1.25rem;border:1px solid rgba(28,20,12,.14);background:#fffdf8;color:#1c140c;text-decoration:none;font:600 .95rem/1.35 system-ui,sans-serif}.vlv-tiktok-card span{font:400 .85rem/1.45 system-ui,sans-serif;color:#5c4a32}.article-audio-bar:empty,.vlv-player-error,[data-player-error]{display:none!important}.vlv-plate-card{display:grid;gap:0;margin:1.35rem 0;border:1px solid rgba(197,179,134,.55);background:#fffdf8;overflow:visible;width:100%;max-width:100%;box-sizing:border-box}.vlv-plate-card-media{margin:0;background:#efe6d6}.vlv-plate-card-media img{display:block;width:100%;height:auto;max-height:none;object-fit:contain}.vlv-plate-card-body{padding:1.05rem 1.15rem 1.2rem}.vlv-plate-card-body p{margin:.35rem 0}.vlv-plate-card .vlv-btn{display:inline-block;margin-top:.45rem;padding:.65rem 1.05rem;background:#1c140c;color:#f6f1e7;text-decoration:none;font:600 .9rem/1 system-ui,sans-serif}.vlv-article-meta{display:flex;flex-wrap:wrap;gap:.45rem 1rem;margin:0 0 1rem;font:.82rem/1.35 system-ui,sans-serif;color:#5c4a32;letter-spacing:.04em;text-transform:uppercase}.vlv-article-free p{margin:0 0 1rem;font:1.05rem/1.6 Georgia,"Times New Roman",serif;color:#1c140c}.vlv-paywall-fade{height:3.25rem;margin:1.25rem 0 0;background:linear-gradient(to bottom, rgba(246,241,231,0), #f6f1e7);pointer-events:none}html,body{background:#f6f1e7!important}.vlv-article-main,.article-reading-page{max-width:40rem;width:100%;margin:0 auto;padding:1.5rem 1.15rem 3rem;box-sizing:border-box}</style></head>`
    );
  }
  return out;
}

function mergeFoodNutritionDesks(html, locale) {
  let out = String(html || "");
  // Drop standalone Jídlo / Food desk entries (including ones already pointed at /vyziva).
  out = out.replace(/<li>\s*<a href="\/(?:cs|en)\/rubrika\/(?:jidlo|vyziva)">(?:Jídlo|Food)<\/a>\s*<\/li>\s*/gi, "");
  out = out.replace(/<li>\s*<a href="\/(?:cs|en)\/search\?q=[^"]*z=vlv">(?:Jídlo|Food)<\/a>\s*<\/li>\s*/gi, "");
  out = out.replace(/<a class="vlv-search-chip" href="\/(?:cs|en)\/rubrika\/(?:jidlo|vyziva)">(?:Jídlo|Food)<\/a>\s*/gi, "");
  out = out.replace(/<a class="vlv-search-chip" href="\/(?:cs|en)\/search\?q=[^"]*z=vlv">(?:Jídlo|Food)<\/a>\s*/gi, "");
  if (/class="vlv-desks"/.test(out) && !/\/(?:cs|en)\/rubrika\/vyziva/.test(out)) {
    if (locale === "en") {
      out = out.replace(
        /(<li><a href="\/en\/rubrika\/pohyb">Movement<\/a><\/li>)/i,
        '$1<li><a href="/en/rubrika/vyziva">Nutrition and the slim plate</a></li>'
      );
    } else {
      out = out.replace(
        /(<li><a href="\/cs\/rubrika\/pohyb">Pohyb<\/a><\/li>)/i,
        '$1<li><a href="/cs/rubrika/vyziva">Výživa a Štíhlý talíř</a></li>'
      );
    }
  }
  // Keep one nutrition desk label.
  out = out.replace(/>Nutrition & Slim plate</g, ">Nutrition and the slim plate<");
  out = out.replace(/>Výživa</g, locale === "en" ? ">Nutrition and the slim plate<" : ">Výživa a Štíhlý talíř<");
  return out;
}

function stripDuplicateDeskBadges(html) {
  // Visible eyebrow already names the desk; drop the sr-only twin on article cards.
  return String(html || "").replace(
    /<span class="sr-only">\s*(Dlouhověkost|Longevity|Prevence|Prevention|Výživa(?: a Štíhlý talíř)?|Nutrition(?: and the slim plate|&amp; Slim plate|& Slim plate)?|Spánek|Sleep|Pohyb|Movement|Aktuality|News|Zdravé stárnutí|Healthy aging)\s*<\/span>/gi,
    ""
  );
}

function rewriteAudienceBadges(html, locale) {
  let out = String(html || "");
  const audience =
    "Veřejnost|Zdravotnictví|Studenti|Lékaři|Public health|Public|Healthcare|Health|Students|Physicians|News";
  out = out.replace(
    new RegExp(
      "(<p class=\"text-\\[10px\\][^>]*>)\\s*(" +
        audience +
        ")\\s*(</p>)([\\s\\S]{0,1200}?href=\"/(?:cs|en)/article/([^\"?#]+))",
      "gi"
    ),
    (full, open, _aud, close, rest, slug) => open + deskLabelFromSlug(slug, locale) + close + rest
  );
  out = out.replace(new RegExp('<span class="sr-only">\\s*(' + audience + ")\\s*</span>", "gi"), "");
  out = stripDuplicateDeskBadges(out);
  return out;
}

function collapseDuplicateFooters(html, footer) {
  let out = String(html || "");
  if (!/<footer\b/i.test(out)) {
    return /<\/body>/i.test(out) ? out.replace(/<\/body>/i, `${footer}</body>`) : out + footer;
  }
  let seen = false;
  out = out.replace(/<footer\b[\s\S]*?<\/footer>/gi, () => {
    if (seen) return "";
    seen = true;
    return footer;
  });
  return out;
}


/** Prefer VLV_* Worker secrets; accept STRIPE_* aliases for test↔live swaps. */
function stripeSecret(env) {
  return String(env?.VLV_STRIPE_SECRET_KEY || env?.STRIPE_SECRET_KEY || "").trim();
}

function stripeWebhookSecret(env) {
  return String(env?.VLV_STRIPE_WEBHOOK_SECRET || env?.STRIPE_WEBHOOK_SECRET || "").trim();
}

function stripePublishableKey(env) {
  return String(env?.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || env?.VLV_STRIPE_PUBLISHABLE_KEY || "").trim();
}

/** Optional Catalog price_ ids. Empty → dynamic price_data (VLV default, not MSG prices). */
function stripePriceId(env, locale, key) {
  const loc = String(locale || "cs").toUpperCase();
  const plan = String(key || "").toUpperCase();
  if (!plan) return "";
  const names = [
    `VLV_STRIPE_PRICE_${loc}_${plan}`,
    `STRIPE_PRICE_${loc}_${plan}`,
    `VLV_STRIPE_PRICE_${plan}`,
    `STRIPE_PRICE_${plan}`,
  ];
  for (const name of names) {
    const value = String(env?.[name] || "").trim();
    if (value.startsWith("price_")) return value;
  }
  return "";
}

function stripeKeyMode(secret) {
  if (String(secret).includes("_test_")) return "test";
  if (String(secret).includes("_live_")) return "live";
  return "unknown";
}

const TRIAL_DAYS = 14;
/** One-time tripwire charged now (49 CZK = 4900 haléřů), then year/month after trial. */
const TRIPWIRE_AMOUNT = 4900;
/** Magazine PRO — one CZK price everywhere (CS + EN). */
const PLANS = {
  cs: {
    article: {
      amount: 2000,
      currency: "czk",
      mode: "payment",
      name: "ViaLongeVita — jeden článek",
      product: "article-once",
    },
    month: {
      amount: 24900,
      currency: "czk",
      mode: "subscription",
      interval: "month",
      name: "Členství ViaLongeVita PRO (měsíční)",
      product: "public-month",
      maxAge: MONTH_MAX_AGE,
      trialDays: TRIAL_DAYS,
    },
    year: {
      amount: 149000,
      currency: "czk",
      mode: "subscription",
      interval: "year",
      name: "Členství ViaLongeVita PRO (roční)",
      product: "public-year",
      maxAge: YEAR_MAX_AGE,
      trialDays: TRIAL_DAYS,
    },
  },
  en: {
    article: {
      amount: 2000,
      currency: "czk",
      mode: "payment",
      name: "ViaLongeVita — one article",
      product: "article-once",
    },
    month: {
      amount: 24900,
      currency: "czk",
      mode: "subscription",
      interval: "month",
      name: "ViaLongeVita PRO membership (monthly)",
      product: "public-month",
      maxAge: MONTH_MAX_AGE,
      trialDays: TRIAL_DAYS,
    },
    year: {
      amount: 149000,
      currency: "czk",
      mode: "subscription",
      interval: "year",
      name: "ViaLongeVita PRO membership (yearly)",
      product: "public-year",
      maxAge: YEAR_MAX_AGE,
      trialDays: TRIAL_DAYS,
    },
  },
};

/** Movement-protocol one-shots / annual — mirrors lib/protocols/pricing.ts. */
const PROTOCOL_AMOUNTS = {
  czk: { pass24: 2900, pass7: 6900, protocol30: 24900, proAnnual: 99000 },
  eur: { pass24: 190, pass7: 390, protocol30: 1290, proAnnual: 4900 },
  usd: { pass24: 199, pass7: 490, protocol30: 1490, proAnnual: 5900 },
};
const PROTOCOL_MS = {
  pass24: 24 * 60 * 60 * 1000,
  pass7: 7 * 24 * 60 * 60 * 1000,
  protocol30: 30 * 24 * 60 * 60 * 1000,
  proAnnual: 365 * 24 * 60 * 60 * 1000,
};
const PROTOCOL_NAMES = {
  cs: {
    pass24: "ViaLongeVita protokol — 24 hodin",
    pass7: "ViaLongeVita protokol — 7 dní",
    protocol30: "ViaLongeVita protokol — 30 dní",
    proAnnual: "ViaLongeVita protokol — roční Pro",
  },
  en: {
    pass24: "ViaLongeVita protocol — 24 hours",
    pass7: "ViaLongeVita protocol — 7 days",
    protocol30: "ViaLongeVita protocol — 30 days",
    proAnnual: "ViaLongeVita protocol — Pro annual",
  },
};

function isProtocolTier(value) {
  return value === "pass24" || value === "pass7" || value === "protocol30" || value === "proAnnual";
}

function stripeFetch(url, init = {}) {
  return fetch(url, {
    ...init,
    signal: init.signal || AbortSignal.timeout(STRIPE_TIMEOUT_MS),
  });
}

function vlvChromeHeader(locale = "cs", env) {
  const lang = locale === "en" ? "en" : "cs";
  const origin = "https://vialongevita.com";
  const mag = `${origin}/${lang}/vialongevita`;
  const cs = lang === "cs";
  const diary = diaryUrl(env);
  return `<header class="vlv-site-header" data-vlv-chrome="1">
<div class="vlv-brandbar">${vlvHeaderLogo(lang, true)}</div>
<nav aria-label="ViaLongeVita"><a href="${mag}">${cs ? "Magazín" : "Magazine"}</a><a href="${mag}/protokoly">${cs ? VLV_PROTO_NAV_CS : VLV_PROTO_NAV_EN}</a><a href="${origin}/${lang}/trziste">${cs ? "Tržiště" : "Market"}</a><a href="${origin}/${lang}/kvizy">${cs ? "Kvízy" : "Quizzes"}</a><a href="${origin}/${lang}/predplatne">${cs ? "Předplatné" : "Subscribe"}</a><a href="${origin}/${lang}/inzerce">${cs ? "Inzerce" : "Advertise"}</a><a href="${origin}/${lang}">${cs ? "Číslo" : "Issue"}</a><a href="${cs ? `${origin}/cs/stahnout` : `${origin}/en/download`}">${cs ? "Stáhnout" : "Download"}</a><a href="${diary}" data-vlv-diary-nav="1" target="_blank" rel="noopener noreferrer">${diaryNavLabel(cs ? "cs" : "en")}</a></nav>
</header>`;
}

function vlvChromeFooter(locale = "cs") {
  const lang = locale === "en" ? "en" : "cs";
  const cs = lang === "cs";
  const origin = "https://vialongevita.com";
  const home = `${origin}/${lang}/vialongevita`;
  const method = cs
    ? "Metoda Štíhlý talíř ViaLongeVita™ — originální metodika a software redakce ViaLongeVita. Všechna práva vyhrazena."
    : "ViaLongeVita Slim Plate Method™ — original method and software of the ViaLongeVita newsroom. All rights reserved.";
  const publisherLine = cs
    ? 'Vydává ViaLongeVita · <a href="https://vialongevita.com">vialongevita.com</a> · <a href="mailto:info@vialongevita.com">info@vialongevita.com</a>'
    : 'Published by ViaLongeVita · <a href="https://vialongevita.com">vialongevita.com</a> · <a href="mailto:info@vialongevita.com">info@vialongevita.com</a>';
  return `<footer class="vlv-site-footer" data-vlv-footer="1">
<p class="vlv-footer-brand">ViaLongeVita</p>
<p class="vlv-domain"><a href="https://vialongevita.com/${lang}">vialongevita.com</a></p>
<p class="vlv-social"><a href="https://www.tiktok.com/tag/vialongevita">TikTok #vialongevita</a> · <a href="https://www.tiktok.com/@vialongevita">@vialongevita</a></p>
<nav aria-label="${cs ? "Vydavatel a právo" : "Publisher & legal"}">
<a href="${home}">${cs ? "Magazín" : "Magazine"}</a>
<a href="${origin}/${lang}/privacy">${cs ? "Ochrana soukromí" : "Privacy"}</a>
<a href="${origin}/${lang}/terms">${cs ? "Obchodní podmínky" : "Terms"}</a>
<a href="${origin}/${lang}/inzerce">${cs ? "Pro kliniky, lázně a partnery (Inzerce)" : "For clinics, spas &amp; partners (Advertise)"}</a>
<a href="${origin}/${lang}/trziste">${cs ? "Tržiště pro firmy" : "Partner market"}</a>
<a href="${origin}/${lang}/predplatne">${cs ? "Předplatné" : "Subscribe"}</a>
</nav>
<p class="vlv-fine">${method}</p>
<p class="vlv-fine">${cs ? "Texty jsou vzdělávací a nenahrazují vyšetření lékařem." : "Educational content — not a substitute for medical advice."}</p>
<p class="vlv-fine">${publisherLine}</p>
</footer>`;
}

const VLV_CHROME_CSS = `.vlv-site-header{position:sticky;top:0;z-index:40;display:flex;flex-direction:column;gap:.65rem;padding:.7rem 1.25rem;border-bottom:1px solid rgba(176,141,62,.45);background:#070d18;color:#f6f1e7}
.vlv-brandbar{display:flex;align-items:center}
.vlv-wordmark{display:inline-flex;align-items:center;gap:.65rem;text-decoration:none;color:inherit}
.vlv-wordmark span{display:flex;flex-direction:column;line-height:1.15}
.vlv-wordmark strong{font:700 1rem/1.1 Georgia,"Times New Roman",serif}
.vlv-wordmark small{font:.68rem/1.2 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;opacity:.78}
.vlv-site-header nav{display:flex;flex-wrap:wrap;align-items:center;gap:.55rem .85rem}
.vlv-site-header nav a{color:inherit;text-decoration:none;letter-spacing:.04em;text-transform:uppercase;font-size:.7rem;font-family:system-ui,sans-serif;max-width:100%;line-height:1.25}
@media (max-width:720px){.vlv-site-header nav{gap:.45rem .7rem}.vlv-site-header nav a{font-size:.64rem;letter-spacing:.03em}}
@media (max-width:420px){.vlv-site-header nav a{font-size:.6rem;letter-spacing:.02em}}
.vlv-site-footer{margin-top:2.5rem;padding:1.75rem 1.25rem 2.75rem;border-top:1px solid rgba(28,20,12,.14);background:#f3ecdf;color:#5c4a32;font:0.9rem/1.45 system-ui,sans-serif}
.vlv-site-footer a{color:#8a6a2f}
.vlv-footer-brand{margin:0 0 .35rem;font:700 1.05rem/1.2 Georgia,"Times New Roman",serif;color:#1c140c}
.vlv-domain{margin:0 0 .5rem;letter-spacing:.04em}
.vlv-social{margin:0 0 .85rem}
.vlv-site-footer nav{display:flex;flex-wrap:wrap;gap:.55rem 1rem;margin:0 0 1rem}
.vlv-site-footer nav a{text-decoration:none}
.vlv-fine{margin:.35rem 0 0;font-size:.8rem;opacity:.92}
.vlv-clinic-box{margin:1.75rem 0 1.25rem;padding:1rem 1.1rem;border:1px solid rgba(176,141,62,.4);background:#fffdf8;color:#1c140c;font:0.95rem/1.45 Georgia,"Times New Roman",serif}
.vlv-clinic-box a{color:#8a6a2f;font:600 .9rem/1.35 system-ui,sans-serif;text-decoration:none}
.vlv-clinic-box a:hover{text-decoration:underline}`;

function detectVlvLocale(html, fallback = "cs") {
  const lang = String(html || "").match(/<html[^>]*\blang=["'](en|cs)/i);
  if (lang) return lang[1].toLowerCase() === "en" ? "en" : "cs";
  return fallback === "en" ? "en" : "cs";
}

/** Fix MagAZINE/edge shells without redeploying MSG Workers Builds. */
function addVlvDownloadNavLink(html, locale, env) {
  const en = locale === "en";
  const href = en ? "/en/download" : "/cs/stahnout";
  const diary = diaryUrl(env);
  const diaryLabel = diaryNavLabel(en ? "en" : "cs");
  return String(html || "").replace(
    /(<header class="vlv-site-header"[^>]*>[\s\S]*?<nav aria-label="ViaLongeVita">)([\s\S]*?)(<\/nav>)/i,
    (full, open, links, close) => {
      let next = links;
      if (!/href="\/(?:cs\/stahnout|en\/download)"/.test(next)) {
        next += `<a href="${href}">${en ? "Download" : "Stáhnout"}</a>`;
      }
      next = next.replace(/https?:\/\/vialongevita-jidlo\.pages\.dev\/?/gi, `${diary}/`);
      next = next.replace(/>Časopis</g, ">Magazín<").replace(/>Casopis</gi, ">Magazín<");
      next = next.replace(/>Jídelní deník</g, `>${diaryLabel}<`).replace(/>Food diary</g, `>${diaryLabel}<`);
      next = next.replace(/>Můj talíř</g, `>${diaryLabel}<`).replace(/>My plate</g, `>${diaryLabel}<`);
      if (!/data-vlv-diary-nav|jidlo\.vialongevita\.com|Štíhlý talíř|Slim plate|Můj talíř|My plate|Jídelní deník|Food diary/.test(next)) {
        next += `<a href="${diary}" data-vlv-diary-nav="1" target="_blank" rel="noopener noreferrer">${diaryLabel}</a>`;
      }
      return `${open}${next}${close}`;
    }
  );
}

function injectContentGuard(html) {
  let out = String(html || "");
  if (!out || /assets\/js\/content-guard\.js/i.test(out)) return out;
  if (/<\/head>/i.test(out)) {
    return out.replace(/<\/head>/i, `<script src="/assets/js/content-guard.js" defer></script></head>`);
  }
  return out;
}

function fixVlvArticleChrome(html, localeHint, env) {
  let out = String(html || "");
  const locale = detectVlvLocale(out, localeHint || "cs");
  const diary = diaryUrl(env);
  out = rewriteDiaryLinks(out, env);
  out = out.replace(/<link[^>]+f44671c881dec792\.css[^>]*>/gi, "");
  if (!/7b3791d78076c020\.css/.test(out) && /<\/head>/i.test(out)) {
    out = out.replace(/<\/head>/i, '<link rel="stylesheet" href="/_next/static/css/7b3791d78076c020.css"></head>');
  }
  if (!out.includes("data-vlv-article-chrome")) {
    out = out.replace(
      /<\/head>/i,
      `<style id="data-vlv-article-chrome">${VLV_CHROME_CSS}
.vlv-site{margin:0;background:#f6f1e7;color:#1c140c}
.article-reading-page{max-width:44rem;margin:0 auto;padding:1.5rem 1.25rem 3rem}</style></head>`
    );
  } else if (!out.includes("data-vlv-footer") && /<\/head>/i.test(out) && !/vlv-site-footer\{/.test(out)) {
    out = out.replace(/<\/head>/i, `<style id="data-vlv-footer-css">${VLV_CHROME_CSS}</style></head>`);
  }
    {
    const _LB = legacyPortalBrand();
    const _LS = legacyPortalSlug();
    const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp("https?:\\/\\/(www\\.)?" + esc(_LS) + "\\.com", "gi"), "https://vialongevita.com");
    out = out.replace(new RegExp('content="ViaLongeVita · ' + esc(_LB) + '"', "gi"), 'content="ViaLongeVita"');
    out = out.replace(new RegExp('content="' + esc(_LB) + '"', "gi"), 'content="ViaLongeVita"');
    out = out.replace(new RegExp('data-site="' + esc(_LS) + '"', "gi"), 'data-site="vialongevita"');
    out = out.replace(new RegExp('"name":"' + esc(_LB) + '"', "g"), '"name":"ViaLongeVita"');
    out = out.replace(new RegExp('"alternateName":"' + esc(_LB) + '"', "g"), '"alternateName":"vialongevita.com"');
    out = out.replace(
      new RegExp("Stejný vydavatel vydává i (?:" + esc(_LB) + "\\.com|vialongevita\\.com)\\.?", "gi"),
      "Vydává ViaLongeVita na vialongevita.com."
    );
    out = out.replace(
      new RegExp("The same publisher also (?:publishes|runs) (?:" + esc(_LB) + "\\.com|vialongevita\\.com)\\.?", "gi"),
      "Published by ViaLongeVita on vialongevita.com."
    );
    out = out.replace(new RegExp(esc(_LB) + "\\.com", "gi"), "vialongevita.com");
    out = out.replace(new RegExp(esc(_LB), "gi"), "ViaLongeVita");
  }
  out = out.replace(/\/assets\/logo\/Logo_Transparent[^"'\\\s>]*/g, "/assets/magazine/vialongevita-email-lockup.jpg");
  out = out.replace(/\/assets\/logo\/Logo_Negative[^"'\\\s>]*/g, "/assets/magazine/vialongevita-email-lockup.jpg");

  // Strip sister-app / legacy brand chrome from public HTML (not GitHub/CI).
  out = out.replace(/MediFlow/gi, "ViaLongeVita");
  out = out.replace(/MeDipacient/gi, "ViaLongeVita");
  out = out.replace(/MeDiprep/gi, "ViaLongeVita");
  out = out.replace(/OrdiZapis/gi, "ViaLongeVita");
  out = out.replace(/Student\s*LF/gi, "ViaLongeVita");
  out = out.replace(/Lékař v praxi/gi, "ViaLongeVita");
  out = out.replace(/MedScope\s*Academy/gi, "ViaLongeVita");
  out = out.replace(/MedScope\s*Global/gi, "ViaLongeVita");
  out = out.replace(/MedScopeGlobal/gi, "ViaLongeVita");
  out = out.replace(/medscopeglobal\.com/gi, "vialongevita.com");
  out = out.replace(/info@medscopeglobal\.com/gi, "info@vialongevita.com");
  out = out.replace(/demo-([a-z0-9-]+)/gi, "$1");
  // Clean nav: /{lang}/trziste and quizzes at /{lang}/kvizy (keep /vialongevita/protokoly).
  out = out.replace(/\/(cs|en)\/vialongevita\/trziste/gi, "/$1/trziste");
  out = out.replace(/\/(cs|en)\/vialongevita\/salon/gi, "/$1/kvizy");
  out = out.replace(/\/(cs|en)\/salon/gi, "/$1/kvizy");
  out = out.replace(/\/assets\/vialongevita\/lockup\.png/gi, "/assets/magazine/vialongevita-email-lockup.jpg");
  out = out.replace(/\/assets\/vialongevita\/(?:assets\/vialongevita\/)+og-default\.png/gi, "/assets/vialongevita/og-default.png");
  out = out.replace(/(?<!\/assets\/vialongevita)\/og-default\.png/gi, "/assets/vialongevita/og-default.png");
  out = out.replace(/\/assets\/vialongevita\/install-og\.png/gi, "/assets/vialongevita/og-default.png");
  out = out.replace(/VitaScope,?/gi, "");
  out = out.replace(/,{2,}/g, ",");
  out = out.replace(/Články čísla/g, "Články a odborné protokoly");
  // Free Workers: never hit MagAZINE OpenNext image optimizer from static shells.
  out = out.replace(/\/_next\/image\?url=([^"'&\s]+)(?:&amp;|&)w=\d+(?:&amp;|&)q=\d+/gi, (_, enc) => {
    try {
      const decoded = decodeURIComponent(enc);
      return decoded.startsWith("/") ? decoded : `/${decoded}`;
    } catch {
      return `/_next/image?url=${enc}`;
    }
  });

  // Rubriky chips must not dump readers into empty /search — Free Workers topic hubs 500.
  out = out.replace(/\/cs\/search\?q=sp%C3%A1nek(?:&amp;|&)z=vlv/gi, "/cs/rubrika/spanek");
  out = out.replace(/\/cs\/search\?q=pohyb(?:&amp;|&)z=vlv/gi, "/cs/rubrika/pohyb");
  out = out.replace(/\/cs\/search\?q=j%C3%ADdlo(?:&amp;|&)z=vlv/gi, "/cs/rubrika/vyziva");
  out = out.replace(/\/cs\/search\?q=v%C3%BD%C5%BEiva(?:&amp;|&)z=vlv/gi, "/cs/rubrika/vyziva");
  out = out.replace(/\/cs\/search\?q=vyziva(?:&amp;|&)z=vlv/gi, "/cs/rubrika/vyziva");
  out = out.replace(/\/cs\/search\?q=st%C3%A1rnut%C3%AD(?:&amp;|&)z=vlv/gi, "/cs/rubrika/starnuti");
  out = out.replace(/\/cs\/search\?q=prevence(?:&amp;|&)z=vlv/gi, "/cs/rubrika/prevence");
  out = out.replace(/\/en\/search\?q=sp%C3%A1nek(?:&amp;|&)z=vlv/gi, "/en/rubrika/spanek");
  out = out.replace(/\/en\/search\?q=pohyb(?:&amp;|&)z=vlv/gi, "/en/rubrika/pohyb");
  out = out.replace(/\/en\/search\?q=j%C3%ADdlo(?:&amp;|&)z=vlv/gi, "/en/rubrika/vyziva");
  out = out.replace(/\/en\/search\?q=nutrition(?:&amp;|&)z=vlv/gi, "/en/rubrika/vyziva");
  out = out.replace(/\/en\/search\?q=vyziva(?:&amp;|&)z=vlv/gi, "/en/rubrika/vyziva");
  out = out.replace(/\/en\/search\?q=st%C3%A1rnut%C3%AD(?:&amp;|&)z=vlv/gi, "/en/rubrika/starnuti");
  out = out.replace(/\/en\/search\?q=prevence(?:&amp;|&)z=vlv/gi, "/en/rubrika/prevence");
  out = out.replace(
    /(<nav class="vlv-desks"[^>]*>[\s\S]*?)href="#vlv-news"/i,
    '$1href="/' + (locale === "en" ? "en" : "cs") + '/rubrika/aktuality"'
  );
  out = mergeFoodNutritionDesks(out, locale);
  out = rewriteAudienceBadges(out, locale);
  out = softenMediaPlayers(out, locale);
  out = addVlvDownloadNavLink(out, locale, env);
  out = out.replace(/home-host-outage-2026-12-05/g, "home-host-2026-12-05");
  // Evergreen lifestyle pack — remap dead shells; keep Mediterranean plate on its own slug.
  out = out.replace(
    /\/cs\/article\/verejnost-zivotni-styl-2026-09-03-cs-spanek-rezim-hygiena/g,
    "/cs/article/vlv-spanek-nocni-astma-nove-moznosti-ale-zadne-zazraky"
  );
  out = out.replace(
    /\/cs\/article\/verejnost-zivotni-styl-2026-09-03-cs-spanek-chrapani-smeny/g,
    "/cs/article/vlv-spanek-nocni-astma-nove-moznosti-ale-zadne-zazraky"
  );
  out = out.replace(
    /\/cs\/article\/verejnost-zivotni-styl-2026-09-03-cs-pohyb-sila-rovnovaha-seniori/g,
    "/cs/article/verejnost-prevence-2026-09-10-pad-neni-nevyhnutelny-jak-si-seniori-v-cesku-udrzi-silu-a-rovnovahu"
  );
  out = out.replace(
    /\/cs\/article\/verejnost-zivotni-styl-2026-09-03-cs-pohyb-chuze-sila/g,
    "/cs/article/verejnost-prevence-2026-09-07-sezonni-unava-na-podzim-svetlo-pohyb-a-dusevni-pohoda-prakticky-cesky-pruvodce"
  );
  out = out.replace(
    /\/cs\/article\/verejnost-zivotni-styl-2026-09-03-cs-stres-odolnost-spanek/g,
    "/cs/article/verejnost-rozhovory-2026-09-10-kdyz-se-starsi-rodina-stara-o-dusevni-zdravi-rozhovor-s-pecovatelkou-a-aktualni-"
  );
  out = out.replace(
    /\/cs\/article\/verejnost-zivotni-styl-2026-09-03-cs-glp1-odmena-alkohol/g,
    "/cs/article/verejnost-prevence-2026-09-07-sezonni-unava-na-podzim-svetlo-pohyb-a-dusevni-pohoda-prakticky-cesky-pruvodce"
  );
  out = injectNutritionDiaryCta(out, locale, diary);
  // MagAZINE shells still ship Časopis in the header; UX copy is Magazín.
  out = out.replace(/>Časopis</g, ">Magazín<");
  out = out.replace(/>Casopis</gi, ">Magazín<");
  out = out.replace(/Hledat v časopise/g, "Hledat v magazínu");
  out = out.replace(/Zpět na časopis/g, "Zpět na magazín");
  out = rewriteProtocolNavLabels(out);
  out = out.replace(
    /Pro dlouhý život ve zdraví/g,
    "Jednoduché 10minutové sestavy pro sílu, klouby a stabilitu — doma bez posilovny"
  );
  out = out.replace(
    /For a long life in health/gi,
    "Simple 10-minute routines for strength, joints, and stability — at home, no gym"
  );
  if (/vlv-protocol|vialongevita\/protokoly/i.test(out) && !/data-vlv-proto-steps="1"/.test(out)) {
    const steps =
      locale === "en"
        ? `<ol data-vlv-proto-steps="1" style="margin:1rem 0 1.25rem;padding:1rem 1rem 1rem 1.6rem;border:1px solid #d9cbb6;background:#fffdf8;font:1rem/1.45 Georgia,serif;color:#1c140c"><li>Warm up gently for two minutes.</li><li>Three strength or balance moves, ten minutes total.</li><li>Cool down and note how joints feel — part of PRO.</li></ol>`
        : `<ol data-vlv-proto-steps="1" style="margin:1rem 0 1.25rem;padding:1rem 1rem 1rem 1.6rem;border:1px solid #d9cbb6;background:#fffdf8;font:1rem/1.45 Georgia,serif;color:#1c140c"><li>Lehké rozcvičení na dvě minuty.</li><li>Tři cviky na sílu nebo rovnováhu, celkem deset minut.</li><li>Zklidnění a krátký zápis, jak klouby snesly zátěž — součást PRO.</li></ol>`;
    out = out.replace(/(<p class="vlv-protocol-lead">[\s\S]*?<\/p>)/i, `$1${steps}`);
  }
  out = injectClinicPartnerBox(out, locale);
  out = injectContentGuard(out);
  return collapseDuplicateFooters(out, vlvChromeFooter(locale));
}

/** Quiet B2B box on article pages — verified clinics & spas. Idempotent. */
function clinicPartnerBoxHtml(locale) {
  const cs = locale !== "en";
  const href = cs ? "/cs/inzerce" : "/en/inzerce";
  return cs
    ? `<aside class="vlv-clinic-box" data-vlv-clinic-box="1"><p style="margin:0 0 .45rem">Prostor pro ověřené kliniky dlouhověkosti a lázně</p><p style="margin:0"><a href="${href}">Ověřit dostupnost pozice →</a></p></aside>`
    : `<aside class="vlv-clinic-box" data-vlv-clinic-box="1"><p style="margin:0 0 .45rem">Space for verified longevity clinics and spas</p><p style="margin:0"><a href="${href}">Check slot availability →</a></p></aside>`;
}

function injectClinicPartnerBox(html, locale) {
  let out = String(html || "");
  if (!out || /data-vlv-clinic-box="1"/.test(out)) return out;
  // Article reading shells only (not home, subscribe, protocols, inzerce).
  if (!/article-reading-page|vlv-article-main|vlv-article-hero/i.test(out)) return out;
  if (/data-vlv-subscribe|data-vlv-inzerce|vlv-protocol|data-vlv-home|data-vlv-rubrika/i.test(out)) return out;
  const box = clinicPartnerBoxHtml(locale);
  if (/<\/main>/i.test(out)) {
    out = out.replace(/<\/main>/i, `${box}</main>`);
  } else if (/<footer\b/i.test(out)) {
    out = out.replace(/<footer\b/i, `${box}<footer`);
  } else {
    out += box;
  }
  return out;
}
function page(title, body, locale = "cs", env) {
  const lang = locale === "en" ? "en" : "cs";
  return new Response(
    `<!doctype html><html lang="${lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} | ViaLongeVita</title>
<link rel="canonical" href="https://vialongevita.com/${lang}/predplatne"/>
<style>
body{margin:0;background:#f6f1e7;color:#1c140c;font:18px/1.5 Georgia,serif}
${VLV_CHROME_CSS}
main{max-width:42rem;margin:auto;padding:2.5rem 1.25rem}
a{color:#1c140c} label{display:block;margin:1rem 0 .35rem;font:600 .9rem/1.3 system-ui,sans-serif}
input{width:100%;box-sizing:border-box;padding:.75rem .8rem;border:1px solid #d9cbb6;background:#fffdf8;font:1rem/1.3 Georgia,serif}
button,.btn{display:inline-block;margin-top:1rem;background:#1c140c;color:#fbf7ef;border:0;padding:.85rem 1.1rem;font:700 .95rem/1.2 system-ui,sans-serif;text-decoration:none;cursor:pointer}
.muted{font:.85rem/1.45 system-ui,sans-serif;color:#5c4d3a}
.err{margin:0 0 1rem;padding:.7rem .85rem;background:#f8e8e4;border-left:3px solid #8a3b2f}
.ok{margin:0 0 1rem;padding:.7rem .85rem;background:#f3ecdf;border-left:3px solid #8a6a2f}
.vlv-sub-value{margin:1.1rem 0;padding:0;list-style:none}
.vlv-sub-value li{margin:.45rem 0;padding-left:1.1rem;position:relative;font:.95rem/1.45 Georgia,serif}
.vlv-sub-value li:before{content:"";position:absolute;left:0;top:.55rem;width:.45rem;height:.45rem;border-radius:50%;background:#C5B386}
.vlv-sub-previews{display:grid;gap:1rem;margin:1.35rem 0 1.1rem;grid-template-columns:1fr}
@media (min-width:640px){.vlv-sub-previews{grid-template-columns:1fr 1fr}}
.vlv-sub-card{display:flex;flex-direction:column;gap:.45rem;padding:.75rem;border:1px solid rgba(28,20,12,.14);background:#fffdf8;text-decoration:none;color:inherit}
.vlv-sub-card img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;background:#e8e0d2}
.vlv-sub-card strong{font:700 .95rem/1.25 Georgia,serif}
.vlv-sub-card span{font:.82rem/1.4 system-ui,sans-serif;color:#5c4d3a}
</style>
<body>${vlvChromeHeader(lang, env)}<main data-vlv-subscribe="1">${body}</main>${vlvChromeFooter(lang)}</body></html>`,
    { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } }
  );
}

function planFrom(url) {
  const locale = (url.searchParams.get("locale") || "cs").toLowerCase().startsWith("en") ? "en" : "cs";
  const kind = String(url.searchParams.get("kind") || "").toLowerCase();
  // Legacy callers used `plan=`; CTAs use `interval=`. Accept both; never silently
  // coerce unknown values to month (that charged 25 Kč when `plan=year` was intended).
  const intervalRaw = String(url.searchParams.get("interval") || url.searchParams.get("plan") || "")
    .toLowerCase()
    .trim();
  // Default follow-on after the 14-day tripwire is yearly.
  let key = "year";
  if (kind === "article" || intervalRaw === "article" || intervalRaw === "once") key = "article";
  else if (intervalRaw === "month" || intervalRaw === "monthly") key = "month";
  else if (!intervalRaw || intervalRaw === "year" || intervalRaw === "yearly" || intervalRaw === "annual") key = "year";
  else return { locale, key: null, plan: null, error: "unknown_plan" };
  return { locale, key, plan: PLANS[locale][key] };
}

function safeNext(raw, fallback) {
  const path = String(raw || "").split("?")[0].split("#")[0];
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return fallback;
  if (path.length > 220) return fallback;
  if (/^\/(cs|en)\/(article|clanek)\/[a-z0-9-]+$/.test(path)) {
    return path.replace(/\/clanek\//, "/article/");
  }
  if (/^\/(cs|en)\/predplatne$/.test(path)) return path;
  if (/^\/(cs|en)\/vialongevita\/protokoly\/?$/.test(path)) return path.replace(/\/$/, "") || path;
  if (/^\/(cs|en)\/(prihlaseni|ucet|login|account|zapomenute-heslo|nove-heslo|forgot-password|new-password)$/.test(path)) return path;
  if (path === "/cs" || path === "/en") return path;
  return fallback;
}

/** Stripe Checkout OK for paid one-shots and carded trials (no_payment_required). */
function checkoutSessionOk(json) {
  const pay = String(json?.payment_status || "");
  return pay === "paid" || pay === "no_payment_required" || json?.status === "complete";
}

/**
 * After PRO checkout / password: unlocked article or protocol, else food diary
 * on jidlo.vialongevita.com (never the magazine apex).
 */
function proContinueLocation(next, locale, env) {
  const path = safeNext(next, `/${locale}`);
  if (articlePath(path)) return `${ORIGIN}${path}?cteno=1`;
  if (/^\/(cs|en)\/vialongevita\/protokoly\/?$/.test(path)) return `${ORIGIN}${path.replace(/\/$/, "")}`;
  return diaryUrl(env);
}

function articlePath(pathname) {
  const path = pathname.replace(/\/$/, "") || "/";
  // CS public alias `/clanek/` → canonical `/article/` (Free shells + Stripe return paths).
  const m = path.match(/^\/(cs|en)\/(?:article|clanek)\/([a-z0-9-]+)$/);
  return m ? `/${m[1]}/article/${m[2]}` : "";
}

function articleSlug(path) {
  const m = String(path || "").match(/^\/(cs|en)\/(?:article|clanek)\/([a-z0-9-]+)$/);
  return m ? m[2] : "";
}

function normEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function hex(bytes) {
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function randomId(bytes = 18) {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return hex(a);
}

async function hmac(secret, value) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
}

function cookieSecret(env) {
  return stripeWebhookSecret(env) || stripeSecret(env);
}

function parseCookies(request) {
  const out = {};
  for (const part of String(request.headers.get("cookie") || "").split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

function acctKey(email) {
  return `acct:${normEmail(email)}`;
}

function custKey(customerId) {
  return `cust:${String(customerId || "").trim()}`;
}

function sessKey(id) {
  return `sess:${id}`;
}

async function getAccount(env, email) {
  if (!env.ACCESS || !email) return null;
  const raw = await env.ACCESS.get(acctKey(email));
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function putAccount(env, account) {
  if (!env.ACCESS || !account?.email) return;
  account.updatedAt = Date.now();
  await env.ACCESS.put(acctKey(account.email), JSON.stringify(account));
  // Reverse index so subscription.updated/deleted can find the account without payer_email.
  if (account.stripeCustomerId) {
    await env.ACCESS.put(custKey(account.stripeCustomerId), normEmail(account.email), {
      expirationTtl: YEAR_MAX_AGE + 86400,
    });
  }
}

async function getAccountByCustomerId(env, customerId) {
  if (!env.ACCESS || !customerId) return null;
  const email = await env.ACCESS.get(custKey(customerId));
  return email ? getAccount(env, email) : null;
}

async function stripePeriodEnd(env, subscriptionId, fallback) {
  const secret = stripeSecret(env);
  if (!secret || !subscriptionId) return fallback;
  try {
    const res = await stripeFetch(`https://api.stripe.com/v1/subscriptions/${encodeURIComponent(subscriptionId)}`, {
      headers: { authorization: `Bearer ${secret}` },
    });
    const json = await res.json().catch(() => ({}));
    const periodEnd = Number(json.current_period_end || 0);
    const trialEnd = Number(json.trial_end || 0);
    // During trial, keep PRO through trial_end; after conversion, current_period_end wins.
    const end = Math.max(periodEnd, trialEnd);
    return Number.isFinite(end) && end > 0 ? end : fallback;
  } catch {
    return fallback;
  }
}

/** Stamp payer_email on the Stripe subscription so later webhook events can find the account. */
async function stampSubscriptionPayerEmail(env, subscriptionId, email) {
  const secret = stripeSecret(env);
  if (!secret || !subscriptionId || !validEmail(email)) return;
  try {
    const body = new URLSearchParams();
    body.set("metadata[payer_email]", normEmail(email));
    body.set("metadata[source]", "vialongevita");
    await stripeFetch(`https://api.stripe.com/v1/subscriptions/${encodeURIComponent(subscriptionId)}`, {
      method: "POST",
      headers: { authorization: `Bearer ${secret}`, "content-type": "application/x-www-form-urlencoded" },
      body,
    });
  } catch {
    /* non-blocking */
  }
}

async function hashPassword(password, saltHex) {
  const salt = Uint8Array.from(saltHex.match(/../g).map((b) => parseInt(b, 16)));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" }, key, 256);
  return hex(bits);
}

async function setPassword(account, password) {
  const salt = randomId(16);
  account.passSalt = salt;
  account.passHash = await hashPassword(password, salt);
}

async function checkPassword(account, password) {
  if (!account?.passSalt || !account?.passHash || String(password || "").length < 8) return false;
  const got = await hashPassword(password, account.passSalt);
  if (got.length !== account.passHash.length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i += 1) diff |= got.charCodeAt(i) ^ account.passHash.charCodeAt(i);
  return diff === 0;
}

function subscriptionActive(account) {
  if (!account) return false;
  const end = Number(account.periodEnd || 0);
  const withinPeriod = Number.isFinite(end) && end > Date.now() / 1000;
  // Cancelled / cancel_at_period_end: keep access until periodEnd (Stripe semantics).
  if (account.subStatus === "canceled" || account.subStatus === "canceling") {
    return withinPeriod;
  }
  if (account.subStatus === "unpaid" || account.subStatus === "past_due") return false;
  // trialing and active both keep PRO while periodEnd / trial_end is ahead.
  if (account.subStatus === "trialing" || account.subStatus === "active" || !account.subStatus) {
    return withinPeriod;
  }
  return withinPeriod;
}

function protocolUnlockActive(account) {
  if (!account) return false;
  if (subscriptionActive(account)) return true;
  const until = Number(account.protocolUnlockUntil || 0);
  return Number.isFinite(until) && until > Date.now() / 1000;
}

function articleOwned(account, path) {
  const slug = articleSlug(path);
  return Boolean(slug && Array.isArray(account?.articles) && account.articles.includes(slug));
}

async function createSession(env, account, request) {
  const id = randomId(24);
  const exp = Math.floor(Date.now() / 1000) + SESS_MAX_AGE;
  const ua = String(request.headers.get("user-agent") || "").slice(0, 160);
  const sessions = Array.isArray(account.sessions) ? account.sessions.filter((s) => s.exp > Date.now() / 1000) : [];
  sessions.sort((a, b) => a.created - b.created);
  while (sessions.length >= MAX_SESSIONS) {
    const old = sessions.shift();
    if (old?.id && env.ACCESS) await env.ACCESS.delete(sessKey(old.id));
  }
  sessions.push({ id, exp, ua, created: Date.now() });
  account.sessions = sessions;
  await putAccount(env, account);
  if (env.ACCESS) {
    await env.ACCESS.put(sessKey(id), JSON.stringify({ email: account.email, exp }), { expiration: exp });
  }
  return { id, exp };
}

function sessionCookie(id, exp) {
  const maxAge = Math.max(60, exp - Math.floor(Date.now() / 1000));
  return `${SESS_COOKIE}=${id}; Max-Age=${maxAge}; Path=/; Secure; HttpOnly; SameSite=Lax`;
}

function clearSessionCookie() {
  return `${SESS_COOKIE}=; Max-Age=0; Path=/; Secure; HttpOnly; SameSite=Lax`;
}

async function readSession(request, env) {
  if (!env.ACCESS) return null;
  const id = parseCookies(request)[SESS_COOKIE];
  if (!id || !/^[a-f0-9]{20,64}$/.test(id)) return null;
  const raw = await env.ACCESS.get(sessKey(id));
  if (!raw) return null;
  let sess;
  try {
    sess = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!sess?.email || Number(sess.exp) < Date.now() / 1000) {
    await env.ACCESS.delete(sessKey(id));
    return null;
  }
  const account = await getAccount(env, sess.email);
  if (!account) return null;
  const live = (account.sessions || []).some((s) => s.id === id && s.exp > Date.now() / 1000);
  if (!live) {
    await env.ACCESS.delete(sessKey(id));
    return null;
  }
  return { id, account };
}

async function grantFromStripeSession(env, session) {
  const email = normEmail(session.customer_details?.email || session.customer_email || "");
  if (!validEmail(email)) return null;
  let account = (await getAccount(env, email)) || {
    email,
    articles: [],
    sessions: [],
    createdAt: Date.now(),
  };
  const kind = String(session.metadata?.kind || "").toLowerCase();
  const interval = String(session.metadata?.interval || "").toLowerCase();
  const locale = String(session.metadata?.locale || "cs").toLowerCase().startsWith("en") ? "en" : "cs";
  account.stripeCustomerId = typeof session.customer === "string" ? session.customer : account.stripeCustomerId || null;
  if (kind === "article") {
    const path = articlePath(String(session.metadata?.article_path || session.metadata?.return_path || "")) || "";
    const slug = articleSlug(path);
    if (slug) {
      const set = new Set(account.articles || []);
      set.add(slug);
      account.articles = [...set];
    }
  } else {
    account.kind = "subscription";
    account.interval = interval === "year" ? "year" : "month";
    // Carded trial starts as trialing; invoice.paid / subscription.updated → active. Both keep PRO.
    const payStatus = String(session.payment_status || "");
    account.subStatus = payStatus === "paid" ? "active" : "trialing";
    account.stripeSubscriptionId = typeof session.subscription === "string" ? session.subscription : account.stripeSubscriptionId || null;
    const fallbackEnd = Math.floor(Date.now() / 1000) + Math.max(TRIAL_DAYS, 1) * 86400;
    account.periodEnd = await stripePeriodEnd(env, account.stripeSubscriptionId, fallbackEnd);
    account.protocolUnlockUntil = account.periodEnd;
    account.habitDiaryUnlockUntil = account.periodEnd;
    if (account.stripeSubscriptionId) {
      await stampSubscriptionPayerEmail(env, account.stripeSubscriptionId, email);
    }
    if (!account.retentionAnchor) {
      account.retentionAnchor = Math.floor(Date.now() / 1000);
    }
  }
  await putAccount(env, account);
  try {
    await upsertNewsletter(env, email, locale, kind === "article" ? "vialongevita-article-paid" : "vialongevita-paid");
  } catch {
    /* non-blocking */
  }
  try {
    if (kind === "article") {
      await sendMagazineEmail(env, {
        email,
        locale,
        kind: "article",
        interval: account.interval || interval,
        articlePath: String(session.metadata?.article_path || session.metadata?.return_path || ""),
      });
    } else {
      // Day-0 retention tip (deduped). Replaces the old generic “PRO is active” blast.
      await sendRetentionEmail(env, email, "day0");
    }
  } catch {
    /* non-blocking */
  }
  return account;
}

function protocolCurrency(locale, country) {
  const c = String(country || "").trim().toUpperCase();
  if (c === "CZ") return "czk";
  if (["AT", "BE", "BG", "HR", "CY", "EE", "FI", "FR", "DE", "GR", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PT", "RO", "SK", "SI", "ES"].includes(c)) {
    return "eur";
  }
  if (locale === "cs") return "czk";
  if (locale === "en") return "eur";
  return "usd";
}

function protocolPassSecret(env) {
  // Prefer dedicated secret; otherwise the Stripe secret key so MagAZINE SSR
  // (lib/protocols/pass.ts → STRIPE_SECRET_KEY) can validate the same cookie.
  return String(
    env.PROTOCOL_PASS_SECRET || env.VLV_STRIPE_SECRET_KEY || env.STRIPE_SECRET_KEY || env.VLV_STRIPE_WEBHOOK_SECRET || env.STRIPE_WEBHOOK_SECRET || ""
  ).trim();
}

function bytesToB64Url(bytes) {
  let bin = "";
  for (const byte of bytes) bin += String.fromCharCode(byte);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function signProtocolPass(env, tier, now = Date.now()) {
  const secret = protocolPassSecret(env);
  if (!secret || !isProtocolTier(tier)) return null;
  const exp = now + PROTOCOL_MS[tier];
  return signProtocolPassUntil(env, "proAnnual", exp);
}

async function signProtocolPassUntil(env, tier, expMs) {
  const secret = protocolPassSecret(env);
  const safeTier = isProtocolTier(tier) ? tier : "proAnnual";
  if (!secret) return null;
  const exp = Number(expMs);
  if (!Number.isFinite(exp) || exp <= Date.now()) return null;
  const body = `${safeTier}.${exp}`;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  return `${body}.${bytesToB64Url(new Uint8Array(sig))}`;
}

function protocolPassSetCookie(token) {
  if (!token) return null;
  const exp = Number(String(token).split(".")[1] || 0);
  const maxAge = Math.max(60, Math.floor((exp - Date.now()) / 1000));
  return `${PROTOCOL_PASS_COOKIE}=${token}; Max-Age=${maxAge}; Path=/; Secure; HttpOnly; SameSite=Lax`;
}

function safeProtocolNext(raw, locale) {
  const path = String(raw || "").split("?")[0].split("#")[0];
  if (/^\/(cs|en)\/vialongevita\/protokoly$/.test(path)) return path;
  return `/${locale}/vialongevita/protokoly`;
}

function talirDemoHtml(locale, env) {
  return buildTalirDemo(locale, diaryUrl(env));
}

/** Lightweight subscribe shell — avoids MagAZINE OpenNext 1101/1102 + broken V27 CTAs. */
function subscribePage(locale, env) {
  const cs = locale !== "en";
  const month = `/api/vlv/checkout?locale=${locale}&interval=month&next=/${locale}/predplatne`;
  const year = `/api/vlv/checkout?locale=${locale}&interval=year&next=/${locale}/predplatne`;
  const login = `/${locale}/prihlaseni?next=/${locale}`;
  const diary = diaryUrl(env);
  const magazine = `/${locale}`;
  const magazineHome = `/${locale}`;
  const magazineImg = "/assets/covers/science.webp";
  const diaryImg = "/assets/covers/food.webp";
  const yearPrice = cs ? "1&nbsp;490 Kč" : "1,490 CZK";
  return page(
    cs ? "Aplikace ViaLongeVita PRO" : "ViaLongeVita PRO app",
    `${proPriceCardHtml(locale)}
<p>${
      cs
        ? "Magazín — ověřené články zdarma. Aplikace ViaLongeVita je placená PRO verze se dvěma nástroji: <strong>Talíř</strong> (jídla podle fotky) a <strong>Deník</strong> (návyky)."
        : "The magazine — verified articles, free. The ViaLongeVita app is the paid PRO product with two tools: <strong>Plate</strong> (meals from a photo) and <strong>Journal</strong> (habits)."
    }</p>
<ul class="vlv-sub-value">
<li>${cs ? "Talíř — běžná jídla z fotky za ~10 sekund, bez kuchyňské váhy." : "Plate — everyday meals from a photo in ~10 seconds, no kitchen scale."}</li>
<li>${cs ? "Deník — návyky vedle Talíře v jedné aplikaci." : "Journal — habits beside the Plate in one app."}</li>
<li>${cs ? "Osobní průvodce ViaLongeVita — krátké expertní tipy Metody Štíhlý talíř." : "ViaLongeVita personal guide — short expert tips from the Slim Plate Method."}</li>
<li>${cs ? "Kontrola cukrů a tuků — zelený stav „cukr pod kontrolou“ a bezpečné spalování tuku." : "Sugar and fat control — “sugar under control” and a safe fat-use setting."}</li>
<li>${cs ? "Zrušení jedním kliknutím před koncem zkušební doby i později." : "Cancel in one click before the trial ends, or later."}</li>
</ul>
${talirDemoHtml(locale, env)}
<div class="vlv-sub-previews" aria-label="${cs ? "Náhled hodnoty" : "Value preview"}">
<a class="vlv-sub-card" href="${magazineHome}"><img src="${assetV(magazineImg)}" alt="" width="480" height="360" loading="lazy" onerror="this.onerror=null;this.src='${assetV("/assets/covers/plate.webp")}'"/><strong>${cs ? "Magazín zdarma" : "Free magazine"}</strong><span>${cs ? "Ověřené principy ke čtení hned — bez platby." : "Verified principles to read now — no payment."}</span></a>
<a class="vlv-sub-card" href="${diary}" target="_blank" rel="noopener noreferrer"><img src="${assetV(diaryImg)}" alt="" width="480" height="360" loading="lazy" style="object-fit:contain;background:#efe6d6" onerror="this.onerror=null;this.src='${assetV("/assets/covers/plate.webp")}'"/><strong>${cs ? "Talíř + Deník" : "Plate + Journal"}</strong><span>${cs ? "PRO odemyká aplikaci vedle magazínu." : "PRO unlocks the app beside the magazine."}</span></a>
</div>
${subscribeFaqHtml(locale)}
<p class="muted"><a href="${login}">${cs ? "Už mám PRO — přihlásit se" : "I already have PRO — sign in"}</a> · <a href="${magazine}">${cs ? "Číst magazín" : "Read the magazine"}</a> · <a href="${diary}" target="_blank" rel="noopener noreferrer">${diaryNavLabel(locale)}</a></p>`,
    locale,
    env
  );
}

async function createProtocolStripeSession(env, {
  locale,
  tier,
  currency,
  next,
  cancelUrl,
  successPath,
  selection = {},
}) {
  const secret = stripeSecret(env);
  if (!secret) return { error: "Stripe není nakonfigurován.", enabled: false, status: 503 };
  if (!isProtocolTier(tier)) return { error: "Neznámý tarif", status: 400 };
  const amount = PROTOCOL_AMOUNTS[currency][tier];
  const name = PROTOCOL_NAMES[locale][tier];
  const renews = tier === "proAnnual";
  const body = new URLSearchParams();
  body.set("mode", renews ? "subscription" : "payment");
  body.set("locale", locale === "cs" ? "cs" : "en");
  body.set("managed_payments[enabled]", "false");
  body.set("success_url", `${ORIGIN}${successPath}?session_id={CHECKOUT_SESSION_ID}&next=${encodeURIComponent(next)}`);
  body.set("cancel_url", cancelUrl);
  body.set("line_items[0][quantity]", "1");
  body.set("line_items[0][price_data][currency]", currency);
  body.set("line_items[0][price_data][unit_amount]", String(amount));
  body.set("line_items[0][price_data][product_data][name]", name);
  if (renews) {
    body.set("line_items[0][price_data][recurring][interval]", "year");
    body.set("subscription_data[metadata][product]", "vlv_protocol");
    body.set("subscription_data[metadata][tier]", tier);
    body.set("subscription_data[metadata][source]", "vialongevita");
    body.set("subscription_data[metadata][locale]", locale);
  }
  body.set("metadata[product]", "vlv_protocol");
  body.set("metadata[product_id]", `protocol-${tier}`);
  body.set("metadata[tier]", tier);
  body.set("metadata[kind]", "protocol");
  body.set("metadata[source]", "vialongevita");
  body.set("metadata[locale]", locale);
  body.set("metadata[currency]", currency);
  body.set("metadata[return_path]", next);
  body.set("metadata[v27_checkout]", "false");
  for (const key of ["gender", "age", "env", "goal"]) {
    const value = String(selection[key] || "").slice(0, 40);
    if (value) body.set(`metadata[${key}]`, value);
  }

  let res;
  try {
    res = await stripeFetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: { authorization: `Bearer ${secret}`, "content-type": "application/x-www-form-urlencoded" },
      body,
    });
  } catch {
    return { error: "Stripe neodpověděl včas", timedOut: true, status: 504 };
  }
  const json = await res.json().catch(() => ({}));
  if (res.ok && json.url) return { id: json.id, url: json.url, status: 200 };
  const stripeMessage =
    (json.error && typeof json.error.message === "string" && json.error.message) ||
    "Platbu se nepodařilo otevřít.";
  return { error: stripeMessage, status: res.status >= 400 ? res.status : 502 };
}

async function protocolCheckout(request, env) {
  const url = new URL(request.url);
  const locale = (url.searchParams.get("locale") || "cs").toLowerCase().startsWith("en") ? "en" : "cs";
  const tier = String(url.searchParams.get("tier") || "").trim();
  const country = (request.cf && request.cf.country) || url.searchParams.get("country") || "";
  const currency = protocolCurrency(locale, country);
  const next = safeProtocolNext(url.searchParams.get("next"), locale);
  const back = `${ORIGIN}${next}`;
  const selection = {
    gender: url.searchParams.get("gender"),
    age: url.searchParams.get("age"),
    env: url.searchParams.get("env"),
    goal: url.searchParams.get("goal"),
  };
  const created = await createProtocolStripeSession(env, {
    locale,
    tier,
    currency,
    next,
    cancelUrl: back,
    successPath: "/api/vlv/protocol-paid",
    selection,
  });
  if (created.url) return Response.redirect(created.url, 303);
  return page(
    "ViaLongeVita",
    `<h1>${locale === "cs" ? created.error || "Platbu se nepodařilo otevřít." : created.error || "Payment could not be opened."}</h1><p><a href="${back}">${locale === "cs" ? "Zpět" : "Back"}</a></p>`,
    locale
  );
}

/** Compat for live protocol-studio POST /api/checkout/protocol (OpenNext 1102 bypass). */
async function protocolCheckoutApi(request, env) {
  let body = {};
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Neplatný JSON" }, { status: 400 });
  }
  const locale = String(body.locale || "cs").toLowerCase().startsWith("en") ? "en" : "cs";
  const tier = String(body.tier || "").trim();
  const country = (request.cf && request.cf.country) || "";
  const currency = protocolCurrency(locale, country);
  const selection = body.selection && typeof body.selection === "object" ? body.selection : {};
  const returnQuery = new URLSearchParams();
  for (const key of ["gender", "age", "env", "goal"]) {
    if (selection[key]) returnQuery.set(key, String(selection[key]).slice(0, 40));
  }
  const next = `/${locale}/vialongevita/protokoly`;
  const cancelUrl = `${ORIGIN}${next}${returnQuery.toString() ? `?${returnQuery}` : ""}`;
  // Prefer edge return so OpenNext /api/checkout/protocol/return never runs on Free.
  const created = await createProtocolStripeSession(env, {
    locale,
    tier,
    currency,
    next,
    cancelUrl,
    successPath: "/api/vlv/protocol-paid",
    selection,
  });
  if (created.url) return Response.json({ id: created.id, url: created.url });
  return Response.json(
    { error: created.error || "Chyba při vytváření platby", enabled: created.enabled !== false },
    { status: created.status || 503 }
  );
}

async function protocolPaidReturn(request, env) {
  const url = new URL(request.url);
  const localeGuess = String(url.searchParams.get("next") || "").startsWith("/en") ? "en" : "cs";
  const next = safeProtocolNext(url.searchParams.get("next"), localeGuess);
  const sessionId = String(url.searchParams.get("session_id") || "");
  const secret = stripeSecret(env);
  if (!secret || !sessionId.startsWith("cs_")) return Response.redirect(`${ORIGIN}${next}`, 302);
  let json = {};
  try {
    const res = await stripeFetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`, {
      headers: { authorization: `Bearer ${secret}` },
    });
    json = await res.json().catch(() => ({}));
    if (!res.ok) return Response.redirect(`${ORIGIN}${next}?payment=pending`, 302);
  } catch {
    return Response.redirect(`${ORIGIN}${next}?payment=pending`, 302);
  }
  const paidOk = json.payment_status === "paid" || json.status === "complete";
  const tier = String(json.metadata?.tier || "");
  if (!paidOk || json.metadata?.product !== "vlv_protocol" || !isProtocolTier(tier)) {
    return Response.redirect(`${ORIGIN}${next}?payment=pending`, 302);
  }
  const token = await signProtocolPass(env, tier);
  if (!token) return Response.redirect(`${ORIGIN}${next}?payment=pending`, 302);
  const exp = Number(token.split(".")[1]);
  const maxAge = Math.max(60, Math.floor((exp - Date.now()) / 1000));
  const dest = new URL(`${ORIGIN}${next}`);
  dest.searchParams.set("payment", "paid");
  for (const key of ["gender", "age", "env", "goal"]) {
    const value = String(json.metadata?.[key] || "");
    if (value) dest.searchParams.set(key, value);
  }
  return new Response(null, {
    status: 303,
    headers: {
      location: dest.toString(),
      "set-cookie": `${PROTOCOL_PASS_COOKIE}=${token}; Max-Age=${maxAge}; Path=/; Secure; HttpOnly; SameSite=Lax`,
      "cache-control": "no-store",
    },
  });
}

async function checkout(request, env) {
  const url = new URL(request.url);
  if (String(url.searchParams.get("kind") || "").toLowerCase() === "protocol") {
    return protocolCheckout(request, env);
  }
  const { locale, key, plan, error: planError } = planFrom(url);
  const secret = stripeSecret(env);
  const nextFallback = key === "article" ? `/${locale}` : `/${locale}/predplatne`;
  const next = safeNext(url.searchParams.get("next"), nextFallback);
  const back = `${ORIGIN}${next}`;
  if (planError || !plan || !key) {
    return page(
      "ViaLongeVita",
      `<h1>${locale === "cs" ? "Neznámý tarif." : "Unknown plan."}</h1><p><a href="${back}">${locale === "cs" ? "Zpět" : "Back"}</a></p>`,
      locale
    );
  }
  if (!secret) {
    return page("ViaLongeVita", `<h1>${locale === "cs" ? "Pokladna teď není připojená." : "Checkout is not connected."}</h1><p><a href="${back}">${locale === "cs" ? "Zpět" : "Back"}</a></p>`, locale);
  }
  if (key === "article" && !articlePath(next)) {
    return page("ViaLongeVita", `<h1>${locale === "cs" ? "Chybí odkaz na článek." : "Article link is missing."}</h1>`, locale);
  }
  const sess = await readSession(request, env);
  const userId = sess?.account?.email || "";
  const body = new URLSearchParams();
  body.set("mode", plan.mode);
  body.set("locale", locale === "cs" ? "cs" : "en");
  body.set("managed_payments[enabled]", "false");
  body.set("success_url", `${ORIGIN}/api/vlv/paid?session_id={CHECKOUT_SESSION_ID}&next=${encodeURIComponent(next)}`);
  body.set("cancel_url", back);
  body.set("line_items[0][quantity]", "1");
  const catalogPrice = stripePriceId(env, locale, key);
  if (catalogPrice) {
    body.set("line_items[0][price]", catalogPrice);
  } else {
    body.set("line_items[0][price_data][currency]", plan.currency);
    body.set("line_items[0][price_data][unit_amount]", String(plan.amount));
    body.set("line_items[0][price_data][product_data][name]", plan.name);
    if (plan.mode === "subscription") {
      body.set("line_items[0][price_data][recurring][interval]", plan.interval);
    }
  }
  if (plan.mode === "subscription") {
    // Card now: 49 CZK tripwire + 14-day trial, then 1490/year (default) or 249/month.
    body.set("payment_method_collection", "always");
    body.set("subscription_data[trial_period_days]", String(plan.trialDays || TRIAL_DAYS));
    body.set("subscription_data[metadata][product_id]", plan.product);
    body.set("subscription_data[metadata][kind]", "subscription");
    body.set("subscription_data[metadata][source]", "vialongevita");
    body.set("subscription_data[metadata][locale]", locale);
    body.set("subscription_data[metadata][interval]", plan.interval);
    body.set("subscription_data[metadata][product]", "vlv_pro");
    body.set("subscription_data[metadata][tripwire_czk]", "49");
    body.set("subscription_data[metadata][v27_checkout]", "false");
    if (userId) body.set("subscription_data[metadata][userId]", userId);
    if (userId) body.set("subscription_data[metadata][payer_email]", userId);
    // One-time 49 CZK charged on the first invoice; recurring waits for trial end.
    body.set("line_items[1][quantity]", "1");
    body.set("line_items[1][price_data][currency]", plan.currency || "czk");
    body.set("line_items[1][price_data][unit_amount]", String(TRIPWIRE_AMOUNT));
    body.set(
      "line_items[1][price_data][product_data][name]",
      locale === "en"
        ? "ViaLongeVita PRO — 14-day trial access (Slim Plate Method)"
        : "ViaLongeVita PRO — 14denní zkušební přístup (Metoda Štíhlý talíř)"
    );
    body.set("metadata[tripwire_czk]", "49");
    if (String(url.searchParams.get("bump") || "") === "vecere") {
      body.set("line_items[2][quantity]", "1");
      body.set("line_items[2][price_data][currency]", "czk");
      body.set("line_items[2][price_data][unit_amount]", "14900");
      body.set(
        "line_items[2][price_data][product_data][name]",
        locale === "en"
          ? "PDF: 30 quick Czech dinners in 15 minutes"
          : "PDF: 30 rychlých českých večeří do 15 minut"
      );
      body.set("metadata[order_bump]", "vecere_pdf_149");
    }
  }
  if (userId) {
    body.set("client_reference_id", userId.slice(0, 200));
    body.set("metadata[userId]", userId);
    body.set("metadata[payer_email]", userId);
  }
  body.set("metadata[product_id]", plan.product);
  body.set("metadata[kind]", key === "article" ? "article" : "subscription");
  body.set("metadata[source]", "vialongevita");
  body.set("metadata[locale]", locale);
  body.set("metadata[interval]", key);
  body.set("metadata[return_path]", next);
  body.set("metadata[article_path]", key === "article" ? next : "");
  body.set("metadata[v27_checkout]", "false");
  body.set("metadata[stripe_mode]", stripeKeyMode(secret));
  if (String(url.searchParams.get("rescue") || "") === "30") {
    body.set("allow_promotion_codes", "true");
    body.set("metadata[rescue]", "30");
  }

  let res;
  try {
    res = await stripeFetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: { authorization: `Bearer ${secret}`, "content-type": "application/x-www-form-urlencoded" },
      body,
    });
  } catch {
    return page("ViaLongeVita", `<h1>${locale === "cs" ? "Stripe neodpověděl včas." : "Stripe timed out."}</h1><p><a href="${back}">${locale === "cs" ? "Zpět" : "Back"}</a></p>`, locale);
  }
  const json = await res.json().catch(() => ({}));
  if (res.ok && json.url) return Response.redirect(json.url, 303);
  return page("ViaLongeVita", `<h1>${locale === "cs" ? "Platbu se nepodařilo otevřít." : "Payment could not be opened."}</h1><p><a href="${back}">${locale === "cs" ? "Zpět" : "Back"}</a></p>`, locale);
}

async function verifyStripeSignature(raw, header, secret) {
  const parts = String(header || "").split(",");
  const timestamp = parts.map((part) => part.split("=")).find((part) => part[0] === "t")?.[1];
  const signatures = parts.map((part) => part.split("=")).filter((part) => part[0] === "v1").map((part) => part[1]);
  if (!timestamp || !signatures.length) return false;
  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(age) || age > 300) return false;
  const digest = await hmac(secret, `${timestamp}.${raw}`);
  return signatures.some((sig) => {
    if (sig.length !== digest.length) return false;
    let diff = 0;
    for (let i = 0; i < sig.length; i += 1) diff |= sig.charCodeAt(i) ^ digest.charCodeAt(i);
    return diff === 0;
  });
}

async function applySubscriptionObject(env, obj, { forceCancel = false } = {}) {
  const email = normEmail(obj.metadata?.payer_email || obj.metadata?.userId || "");
  const customerId = typeof obj.customer === "string" ? obj.customer : "";
  let account = email ? await getAccount(env, email) : null;
  if (!account && customerId) account = await getAccountByCustomerId(env, customerId);
  if (!account) return null;
  const periodEnd = obj.current_period_end ? Number(obj.current_period_end) : 0;
  const trialEnd = obj.trial_end ? Number(obj.trial_end) : 0;
  const end = Math.max(periodEnd, trialEnd);
  if (Number.isFinite(end) && end > 0) {
    account.periodEnd = end;
    account.protocolUnlockUntil = end;
    account.habitDiaryUnlockUntil = end;
  }
  if (forceCancel || obj.status === "canceled" || obj.cancel_at_period_end) {
    account.subStatus = forceCancel || obj.status === "canceled" ? "canceled" : "canceling";
    // Keep periodEnd — access ends when the paid / trial period ends.
  } else if (obj.status === "unpaid" || obj.status === "past_due") {
    account.subStatus = obj.status;
  } else if (obj.status === "trialing") {
    // Keep PRO through the trial; do not drop at trial_will_end.
    account.subStatus = "trialing";
  } else if (obj.status === "active") {
    account.subStatus = "active";
  }
  if (customerId) account.stripeCustomerId = customerId;
  if (typeof obj.id === "string" && String(obj.id).startsWith("sub_")) {
    account.stripeSubscriptionId = obj.id;
  }
  // Anchor for retention day 3/7/11 (trial_start → created → existing).
  account.retentionAnchor = retentionAnchorSec(account, obj);
  await putAccount(env, account);
  return account;
}

async function stripeWebhook(request, env) {
  const webhookSecret = stripeWebhookSecret(env);
  if (!webhookSecret) return Response.json({ error: "webhook_not_configured" }, { status: 503 });
  // Raw body required — same contract as stripe.webhooks.constructEvent.
  const raw = await request.text();
  const valid = await verifyStripeSignature(raw, request.headers.get("stripe-signature"), webhookSecret);
  if (!valid) return Response.json({ error: "bad_signature" }, { status: 400 });
  let event;
  try {
    event = JSON.parse(raw);
  } catch {
    return Response.json({ error: "bad_json" }, { status: 400 });
  }
  const obj = event?.data?.object;
  try {
    if (event?.type === "checkout.session.completed" && obj?.metadata?.source === "vialongevita") {
      await grantFromStripeSession(env, obj);
    }
    if (event?.type === "customer.subscription.created" && obj) {
      const account = await applySubscriptionObject(env, obj);
      const tipEmail = normEmail(account?.email || obj?.metadata?.payer_email || "");
      if (tipEmail) {
        try {
          await sendRetentionEmail(env, tipEmail, "day0");
        } catch {
          /* non-blocking */
        }
      }
    } else if (event?.type === "customer.subscription.deleted" && obj) {
      await applySubscriptionObject(env, obj, { forceCancel: true });
    } else if (
      (event?.type === "customer.subscription.updated" || event?.type === "customer.subscription.trial_will_end") &&
      obj
    ) {
      // trial_will_end: refresh dates only — never revoke PRO at the trial boundary.
      await applySubscriptionObject(env, obj);
    }
    if ((event?.type === "invoice.paid" || event?.type === "invoice.payment_failed") && obj) {
      const customerId = typeof obj.customer === "string" ? obj.customer : "";
      const subId = typeof obj.subscription === "string" ? obj.subscription : "";
      let account = customerId ? await getAccountByCustomerId(env, customerId) : null;
      if (!account && obj.customer_email) account = await getAccount(env, normEmail(obj.customer_email));
      if (account) {
        if (event.type === "invoice.paid") {
          // Trial conversion or renewal — keep / promote PRO access.
          account.subStatus = "active";
          if (subId) {
            account.stripeSubscriptionId = subId;
            account.periodEnd = await stripePeriodEnd(env, subId, account.periodEnd);
            account.protocolUnlockUntil = account.periodEnd;
            account.habitDiaryUnlockUntil = account.periodEnd;
          }
        } else {
          account.subStatus = "past_due";
        }
        if (customerId) account.stripeCustomerId = customerId;
        await putAccount(env, account);
      }
    }
  } catch {
    // Stripe can retry.
  }
  return Response.json({ received: true });
}

async function paidReturn(request, env) {
  const url = new URL(request.url);
  const next = safeNext(url.searchParams.get("next"), "/cs/predplatne");
  const sessionId = String(url.searchParams.get("session_id") || "");
  const secret = stripeSecret(env);
  if (!secret || !sessionId.startsWith("cs_")) return Response.redirect(`${ORIGIN}${next}`, 302);
  let res;
  let json = {};
  try {
    res = await stripeFetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`, {
      headers: { authorization: `Bearer ${secret}` },
    });
    json = await res.json().catch(() => ({}));
  } catch {
    return Response.redirect(`${ORIGIN}${next}`, 302);
  }
  const paidOk = checkoutSessionOk(json);
  if (!res.ok || !paidOk || json.metadata?.source !== "vialongevita") {
    return Response.redirect(`${ORIGIN}${next}`, 302);
  }
  const account = await grantFromStripeSession(env, json);
  const locale = String(json.metadata?.locale || "cs").startsWith("en") ? "en" : "cs";
  const kind = String(json.metadata?.kind || "");
  const headers = { "cache-control": "no-store" };
  if (account && kind !== "article") {
    const expMs = Number(account.periodEnd || 0) * 1000;
    const token = await signProtocolPassUntil(env, "proAnnual", expMs);
    const cookie = protocolPassSetCookie(token);
    if (cookie) headers["set-cookie"] = cookie;
  }
  // Returning PRO readers: unlocked article/protocol, else first meal in the diary.
  if (account?.passHash && kind !== "article") {
    headers.location = proContinueLocation(next, locale, env);
    return new Response(null, { status: 303, headers });
  }
  if (account?.passHash && kind === "article") {
    headers.location = `${ORIGIN}${next}?cteno=1`;
    return new Response(null, { status: 303, headers });
  }
  const dest = new URL(`${ORIGIN}/${locale}/ucet`);
  dest.searchParams.set("session_id", sessionId);
  dest.searchParams.set("next", next);
  headers.location = dest.toString();
  return new Response(null, { status: 303, headers });
}

async function billingPortal(request, env) {
  const url = new URL(request.url);
  const locale = (url.searchParams.get("locale") || "cs").toLowerCase().startsWith("en") ? "en" : "cs";
  const secret = stripeSecret(env);
  const sess = await readSession(request, env);
  const back = `${ORIGIN}/${locale}/ucet`;
  const portalTitle = locale === "cs" ? "Správa předplatného" : "Manage subscription";
  if (!secret) {
    return page(portalTitle, `<h1>${locale === "cs" ? "Správa plateb není připojená." : "Billing portal is not connected."}</h1><p><a href="${back}">${locale === "cs" ? "Zpět" : "Back"}</a></p>`, locale);
  }
  if (!sess?.account?.stripeCustomerId) {
    return page(
      portalTitle,
      `<h1>${locale === "cs" ? "Nejdřív se přihlaste k předplatnému." : "Sign in to your subscription first."}</h1>
<p><a href="/${locale}/prihlaseni?next=/${locale}/ucet">${locale === "cs" ? "Přihlásit se" : "Sign in"}</a> · <a href="/${locale}/predplatne">${locale === "cs" ? "Předplatné" : "Subscribe"}</a></p>`,
      locale
    );
  }
  const body = new URLSearchParams();
  body.set("customer", sess.account.stripeCustomerId);
  body.set("return_url", back);
  let res;
  try {
    res = await stripeFetch("https://api.stripe.com/v1/billing_portal/sessions", {
      method: "POST",
      headers: { authorization: `Bearer ${secret}`, "content-type": "application/x-www-form-urlencoded" },
      body,
    });
  } catch {
    return page(portalTitle, `<h1>${locale === "cs" ? "Stripe neodpověděl včas." : "Stripe timed out."}</h1><p><a href="${back}">${locale === "cs" ? "Zpět" : "Back"}</a></p>`, locale);
  }
  const json = await res.json().catch(() => ({}));
  if (res.ok && json.url) return Response.redirect(json.url, 303);
  return page(
    portalTitle,
    `<h1>${locale === "cs" ? "Portál se nepodařilo otevřít." : "Could not open the billing portal."}</h1>
<p class="muted">${locale === "cs" ? "V Stripe Dashboard zapněte Customer portal." : "Enable the Customer portal in the Stripe Dashboard."}</p>
<p><a href="${back}">${locale === "cs" ? "Zpět" : "Back"}</a></p>`,
    locale
  );
}

/** Public health — account id + flags only, never secret values. */
async function stripeHealth(env) {
  const secret = stripeSecret(env);
  const payload = {
    ok: false,
    site: "vialongevita",
    keyMode: stripeKeyMode(secret),
    secretConfigured: Boolean(secret),
    webhookSecretConfigured: Boolean(stripeWebhookSecret(env)),
    protocolPassSecretConfigured: Boolean(String(env.PROTOCOL_PASS_SECRET || "").trim()),
    publishableKeyConfigured: Boolean(stripePublishableKey(env)),
    accountId: null,
    portal: { activeConfigs: 0, cancelAtPeriodEnd: false },
    plans: {
      cs: {
        month: PLANS.cs.month.amount,
        year: PLANS.cs.year.amount,
        currency: PLANS.cs.month.currency,
        trialDays: TRIAL_DAYS,
      },
      en: {
        month: PLANS.en.month.amount,
        year: PLANS.en.year.amount,
        currency: PLANS.en.month.currency,
        trialDays: TRIAL_DAYS,
      },
    },
  };
  if (!secret) {
    return Response.json(payload, { status: 503, headers: { "cache-control": "no-store" } });
  }
  try {
    const acctRes = await stripeFetch("https://api.stripe.com/v1/account", {
      headers: { authorization: `Bearer ${secret}` },
    });
    const acct = await acctRes.json().catch(() => ({}));
    if (acctRes.ok) payload.accountId = acct.id || null;
    const cfgRes = await stripeFetch("https://api.stripe.com/v1/billing_portal/configurations?limit=5&active=true", {
      headers: { authorization: `Bearer ${secret}` },
    });
    const cfg = await cfgRes.json().catch(() => ({}));
    const configs = cfg.data || [];
    payload.portal.activeConfigs = configs.length;
    payload.portal.cancelAtPeriodEnd = configs.some(
      (c) => c.features?.subscription_cancel?.enabled && c.features?.subscription_cancel?.mode === "at_period_end"
    );
    payload.ok = Boolean(payload.accountId) && payload.webhookSecretConfigured && payload.portal.activeConfigs > 0;
  } catch {
    payload.ok = false;
  }
  return Response.json(payload, {
    status: payload.ok ? 200 : 503,
    headers: { "cache-control": "no-store" },
  });
}

function shell(locale, title, body) {
  return page(title, body, locale);
}

async function accountPage(request, env) {
  const url = new URL(request.url);
  const locale = url.pathname.includes("/en/") || url.searchParams.get("locale") === "en" ? "en" : "cs";
  const cs = locale !== "en";
  const next = safeNext(url.searchParams.get("next"), `/${locale}`);
  const sessionId = String(url.searchParams.get("session_id") || "");
  const secret = stripeSecret(env);
  const dopis = String(url.searchParams.get("dopis") || "");
  if (request.method === "GET" && dopis) {
    return renderStoredLetter(env, dopis, locale);
  }

  if (request.method === "POST") {
    const form = await request.formData();
    const password = String(form.get("password") || "");
    const password2 = String(form.get("password2") || "");
    const sid = String(form.get("session_id") || sessionId);
    const nxt = safeNext(String(form.get("next") || next), next);
    if (password.length < 8) {
      return shell(locale, "ViaLongeVita", `<div class="err">${cs ? "Heslo musí mít aspoň 8 znaků." : "Password must be at least 8 characters."}</div><p><a href="/${locale}/ucet?session_id=${encodeURIComponent(sid)}&next=${encodeURIComponent(nxt)}">${cs ? "Zpět" : "Back"}</a></p>`);
    }
    if (password !== password2) {
      return shell(locale, "ViaLongeVita", `<div class="err">${cs ? "Hesla se neshodují." : "Passwords do not match."}</div><p><a href="/${locale}/ucet?session_id=${encodeURIComponent(sid)}&next=${encodeURIComponent(nxt)}">${cs ? "Zpět" : "Back"}</a></p>`);
    }
    if (!secret || !sid.startsWith("cs_")) {
      return shell(locale, "ViaLongeVita", `<div class="err">${cs ? "Chybí potvrzení platby." : "Payment confirmation missing."}</div>`);
    }
    const res = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sid)}`, {
      headers: { authorization: `Bearer ${secret}` },
    });
    const json = await res.json().catch(() => ({}));
    const paidOk = checkoutSessionOk(json);
    if (!res.ok || !paidOk || json.metadata?.source !== "vialongevita") {
      return shell(locale, "ViaLongeVita", `<div class="err">${cs ? "Platbu se nepodařilo ověřit." : "Could not verify payment."}</div>`);
    }
    const account = await grantFromStripeSession(env, json);
    if (!account) {
      return shell(locale, "ViaLongeVita", `<div class="err">${cs ? "V pokladně chybí e-mail. Napište stejný e-mail při platbě." : "Checkout e-mail missing."}</div>`);
    }
    await setPassword(account, password);
    const sess = await createSession(env, account, request);
    const kind = String(json.metadata?.kind || "");
    const location =
      kind === "article" ? `${ORIGIN}${nxt}${nxt.includes("?") ? "&" : "?"}cteno=1` : proContinueLocation(nxt, locale, env);
    const headers = new Headers({
      location,
      "cache-control": "no-store",
    });
    headers.append("set-cookie", sessionCookie(sess.id, sess.exp));
    if (protocolUnlockActive(account) || subscriptionActive(account)) {
      const expMs = Number(account.protocolUnlockUntil || account.periodEnd || 0) * 1000;
      const token = await signProtocolPassUntil(env, "proAnnual", expMs);
      const passCookie = protocolPassSetCookie(token);
      if (passCookie) headers.append("set-cookie", passCookie);
    }
    return new Response(null, { status: 303, headers });
  }

  // GET — signed-in desk / portal, or payment setup
  if (!sessionId.startsWith("cs_")) {
    const live = await readSession(request, env);
    if (live?.account) {
      const active = subscriptionActive(live.account);
      const end = Number(live.account.periodEnd || 0);
      const endLabel = end > 0 ? new Date(end * 1000).toLocaleDateString(cs ? "cs-CZ" : "en-GB") : "—";
      const portal = `/api/vlv/billing-portal?locale=${locale}`;
      return shell(
        locale,
        cs ? "Účet Redakce" : "Desk account",
        `<h1>${cs ? "Účet Redakce" : "Desk account"}</h1>
<div class="ok">${escHtml(live.account.email)}</div>
<p>${cs ? "Stav:" : "Status:"} <strong>${
          !active
            ? cs
              ? "neaktivní"
              : "inactive"
            : live.account.subStatus === "trialing"
              ? cs
                ? "zkušební doba (PRO)"
                : "trialing (PRO)"
              : cs
                ? "aktivní (PRO)"
                : "active (PRO)"
        }</strong>
 · ${cs ? "platí do" : "through"} ${endLabel}
 · ${cs ? "tarif" : "plan"} ${escHtml(live.account.interval || "—")}</p>
<p>${cs ? "PRO odemyká praktické části článků, protokoly a jídelní deník do konce období (včetně 14denního přístupu za 49 Kč). Předplatné spravujete v zákaznickém portálu." : "PRO unlocks practical article sections, protocols, and the food diary through the period (including the 14-day access for 49 CZK). Manage the subscription in the customer portal."}</p>
<aside data-vlv-cancel-rescue="1" style="margin:1.25rem 0;padding:1rem 1.05rem;border:1px solid #d9cbb6;background:#fffdf8">
<strong style="display:block;font:700 1.05rem/1.3 Georgia,serif">${cs ? "Než zrušíte — záchranný krok" : "Before you cancel — a rescue step"}</strong>
<p style="margin:.45rem 0 0;font:.95rem/1.45 Georgia,serif;color:#3d3226">${cs ? "Jedním kliknutím můžete předplatné jen pozastavit, nebo si nechat 30 % slevu na další období." : "In one click you can pause the subscription, or keep 30% off the next period."}</p>
<p style="margin:.85rem 0 0;display:flex;flex-wrap:wrap;gap:.55rem">
<a class="btn" href="${portal}">${cs ? "Pozastavit předplatné" : "Pause subscription"}</a>
<a class="btn" style="background:#fffdf8;color:#1c140c;border:1px solid #1c140c" href="/api/vlv/checkout?locale=${locale}&interval=year&next=/${locale}/ucet&rescue=30">${cs ? "Nechat 30 % slevu na další období" : "Keep 30% off the next period"}</a>
</p>
</aside>
<p><a class="btn" href="${portal}">${cs ? "Spravovat / zrušit v portálu" : "Manage / cancel in portal"}</a></p>
<p class="muted"><a href="/${locale}/odhlasit">${cs ? "Odhlásit" : "Sign out"}</a> · <a href="/${locale}/predplatne">${cs ? "Tarify" : "Plans"}</a> · <a href="/${locale}/vialongevita/protokoly">${cs ? "Protokoly" : "Protocols"}</a></p>`
      );
    }
    return shell(
      locale,
      cs ? "Účet Redakce" : "Desk account",
      `<h1>${cs ? "Účet Redakce" : "Desk account"}</h1>
<p>${cs ? "Po platbě sem přijdete automaticky. Pokud už máte heslo:" : "You land here after payment. If you already have a password:"} <a href="/${locale}/prihlaseni">${cs ? "přihlásit se" : "sign in"}</a>.</p>`
    );
  }
  if (!secret) {
    return shell(locale, "ViaLongeVita", `<div class="err">${cs ? "Pokladna teď není připojená." : "Checkout is not connected."}</div>`);
  }
  const res = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`, {
    headers: { authorization: `Bearer ${secret}` },
  });
  const json = await res.json().catch(() => ({}));
  const paidOk = checkoutSessionOk(json);
  if (!res.ok || !paidOk || json.metadata?.source !== "vialongevita") {
    return shell(locale, "ViaLongeVita", `<div class="err">${cs ? "Platbu se nepodařilo ověřit." : "Could not verify payment."}</div>`);
  }
  const email = normEmail(json.customer_details?.email || json.customer_email || "");
  const account = await grantFromStripeSession(env, json);
  if (account?.passHash && url.searchParams.get("ready") === "1") {
    const sess = await createSession(env, account, request);
    const kind = String(json.metadata?.kind || "");
    const location =
      kind === "article" ? `${ORIGIN}${next}?cteno=1` : proContinueLocation(next, locale, env);
    return new Response(null, {
      status: 303,
      headers: { location, "set-cookie": sessionCookie(sess.id, sess.exp), "cache-control": "no-store" },
    });
  }
  return shell(
    locale,
    cs ? "Nastavit přístup" : "Set up access",
    `<h1>${cs ? "Nastavit přístup" : "Set up access"}</h1>
<div class="ok">${cs ? "Platba je v pořádku — ViaLongeVita PRO je aktivní (včetně zkušební doby)." : "Payment confirmed — ViaLongeVita PRO is active (including the trial)."} ${email ? `<strong>${escHtml(email)}</strong>` : ""}</div>
<p>${cs ? "Heslo platí jen pro tento e-mail z platby. Po nastavení otevřete odemčený protokol nebo jídelní deník. Zrušit jde v zákaznickém portálu ještě před koncem zkušební doby i později." : "This password belongs only to the e-mail from payment. After setup you open the unlocked protocol or food diary. Cancel in the customer portal before the trial ends, or later."}</p>
<form method="post" action="/${locale}/ucet">
<input type="hidden" name="session_id" value="${escHtml(sessionId)}">
<input type="hidden" name="next" value="${escHtml(next)}">
<label>${cs ? "Heslo (min. 8 znaků)" : "Password (min. 8 characters)"}</label>
<input type="password" name="password" minlength="8" required autocomplete="new-password">
<label>${cs ? "Heslo znovu" : "Confirm password"}</label>
<input type="password" name="password2" minlength="8" required autocomplete="new-password">
<button type="submit">${cs ? "Uložit a pokračovat" : "Save and continue"}</button>
</form>
<p class="muted">${cs ? "Platba přes Stripe. Vydává ViaLongeVita · vialongevita.com · info@vialongevita.com." : "Paid via Stripe. Published by ViaLongeVita · vialongevita.com · info@vialongevita.com."}</p>`
  );
}

async function loginPage(request, env) {
  const url = new URL(request.url);
  const locale = url.pathname.includes("/en/") || url.pathname.endsWith("/login") ? "en" : "cs";
  const cs = locale !== "en";
  const next = safeNext(url.searchParams.get("next"), `/${locale}`);

  if (request.method === "POST") {
    const form = await request.formData();
    const email = normEmail(form.get("email"));
    const password = String(form.get("password") || "");
    const nxt = safeNext(String(form.get("next") || next), next);
    const account = await getAccount(env, email);
    const ok = account && (await checkPassword(account, password));
    if (!ok) {
      return shell(
        locale,
        cs ? "Přihlášení" : "Sign in",
        `<div class="err">${cs ? "E-mail nebo heslo nesedí. Použijte e-mail z platby." : "E-mail or password does not match. Use the e-mail from payment."}</div>
<p><a href="/${locale}/prihlaseni?next=${encodeURIComponent(nxt)}">${cs ? "Zkusit znovu" : "Try again"}</a></p>`
      );
    }
    if (!subscriptionActive(account) && !(account.articles || []).length) {
      return shell(
        locale,
        cs ? "Přihlášení" : "Sign in",
        `<div class="err">${cs ? "Účet nemá aktivní předplatné ani odemčený článek." : "No active subscription or unlocked article on this account."}</div>
<p><a href="/${locale}/predplatne">${cs ? "Předplatné" : "Subscribe"}</a></p>`
      );
    }
    const sess = await createSession(env, account, request);
    const headers = new Headers({
      location: `${ORIGIN}${nxt}`,
      "cache-control": "no-store",
    });
    headers.append("set-cookie", sessionCookie(sess.id, sess.exp));
    if (protocolUnlockActive(account)) {
      const expMs = Number(account.protocolUnlockUntil || account.periodEnd || 0) * 1000;
      const token = await signProtocolPassUntil(env, "proAnnual", expMs);
      const passCookie = protocolPassSetCookie(token);
      if (passCookie) headers.append("set-cookie", passCookie);
    }
    return new Response(null, { status: 303, headers });
  }

  return shell(
    locale,
    cs ? "Přihlášení Redakce" : "Desk sign in",
    `<h1>${cs ? "Přihlášení Redakce" : "Desk sign in"}</h1>
<p>${cs ? "Přístup je vázaný na e-mail, kterým jste platili. Funguje z libovolného zařízení. Najednou nejvýše 2 zařízení." : "Access is tied to the e-mail you paid with. Works on any device. At most 2 devices at once."}</p>
<form method="post" action="/${locale}/prihlaseni">
<input type="hidden" name="next" value="${next}">
<label>E-mail</label>
<input type="email" name="email" required autocomplete="username">
<label>${cs ? "Heslo" : "Password"}</label>
<input type="password" name="password" required autocomplete="current-password" minlength="8">
<button type="submit">${cs ? "Přihlásit se" : "Sign in"}</button>
</form>
<p style="margin:1rem 0 0"><a href="/${locale}/zapomenute-heslo?next=${encodeURIComponent(next)}">${cs ? "Zapomenuté heslo — poslat odkaz na e-mail z platby" : "Forgot password — e-mail a reset link"}</a></p>
<p class="muted">${cs ? "Heslo jste nastavili hned po platbě. Odkaz přijde jen na e-mail, pod kterým jste platili." : "You set the password right after payment. The link goes only to the e-mail you paid with."}</p>`
  );
}


const RESET_TTL = 60 * 60;
const RESET_COOLDOWN = 10 * 60;
const FROM_CANDIDATES = ["info@vialongevita.com"];
const FROM_NAME = "ViaLongeVita Redakce";
const FROM_EMAIL = "info@vialongevita.com";

const INZERCE_RUBRICS = [
  ["vyziva", "Výživa a Štíhlý talíř", "Nutrition and the slim plate", "1 volná pozice", "1 open seat"],
  ["spanek", "Spánek", "Sleep", "V jednání", "In discussion"],
  ["pohyb", "Pohyb", "Movement", "1 volná pozice", "1 open seat"],
  ["starnuti", "Zdravé stárnutí", "Healthy ageing", "V jednání", "In discussion"],
  ["prevence", "Prevence", "Prevention", "1 volná pozice", "1 open seat"],
];

const INZERCE_PACKAGES = {
  zakladni: {
    id: "zakladni",
    cs: {
      title: "Základní partner",
      subtitle: "Q1 2027",
      body: "Viditelnost u jedné rubriky v magazínu, bez exkluzivity. Vhodné pro první čtvrtletí 2027, když je v rubrice volná pozice.",
    },
    en: {
      title: "Basic partner",
      subtitle: "Q1 2027",
      body: "Presence beside one magazine rubric, without exclusivity. Fits the first quarter of 2027 when that rubric has an open seat.",
    },
  },
  garant: {
    id: "garant",
    cs: {
      title: "Exkluzivní garant rubriky",
      subtitle: "Jedna rubrika",
      body: "Jediný odborný garant zvolené rubriky na 1. čtvrtletí 2027. V tabulce níže je buď jedna volná pozice, nebo stav V jednání.",
    },
    en: {
      title: "Exclusive rubric guarantor",
      subtitle: "One rubric",
      body: "The only expert guarantor of a chosen rubric for the first quarter of 2027. The table shows either one open seat or In discussion.",
    },
  },
  generalni: {
    id: "generalni",
    cs: {
      title: "Generální partner ekosystému",
      subtitle: "Magazín a protokoly",
      body: "Partnerství přes magazín, protokoly a předplatné. Rozsah se potvrzuje až po krátkém rozhovoru, ne z ceníku na stránce.",
    },
    en: {
      title: "General ecosystem partner",
      subtitle: "Magazine and protocols",
      body: "Partnership across the magazine, protocols, and subscription. Scope is confirmed in a short conversation, not from a price list on this page.",
    },
  },
  rubrika: {
    id: "rubrika",
    cs: {
      title: "Kontextový partner rubriky",
      subtitle: "Lázně & Rehabilitace",
      body: "Karta v článcích rubrik Pohyb, Spánek a Po infarktu a rekonvalescence — u čtenářů, kteří zrovna řeší pohyb a návrat ke zdraví.",
    },
    en: {
      title: "Contextual rubric partner",
      subtitle: "Spas & rehabilitation",
      body: "A card in Movement, Sleep, and After-heart-attack recovery articles — next to readers who are acting on mobility and recovery.",
    },
  },
  longevity: {
    id: "longevity",
    cs: {
      title: "Strategický partner dlouhověkosti",
      subtitle: "Longevity kliniky & Diagnostika",
      body: "Přítomnost v magazínu a doporučený krok v Metodě Štíhlý talíř — preventivní krevní testy a diagnostika jako součást střízlivé péče.",
    },
    en: {
      title: "Strategic longevity partner",
      subtitle: "Longevity clinics & diagnostics",
      body: "Magazine presence plus a recommended step in the Slim Plate Method — preventive blood tests and diagnostics as sober care.",
    },
  },
  native: {
    id: "native",
    cs: {
      title: "Komerční odborný článek",
      subtitle: "Native Editorial",
      body: "Vzdělávací článek napsaný redakcí ViaLongeVita — bez bulváru a bez zázračných slibů, v tónu magazínu.",
    },
    en: {
      title: "Commercial expert article",
      subtitle: "Native Editorial",
      body: "An educational piece written by the ViaLongeVita desk — no tabloid tone and no miracle claims, in the magazine voice.",
    },
  },
};

const INZERCE_SEGMENTS = {
  klinika: { cs: "Klinika dlouhověkosti / Diagnostika", en: "Longevity clinic / Diagnostics" },
  lazne: { cs: "Lázně / Rehabilitace", en: "Spa / Rehabilitation" },
  sluzba: { cs: "Zdravotní služba / Produkt", en: "Health service / Product" },
  jine: { cs: "Jiné", en: "Other" },
};

function normalizeInzercePackage(raw) {
  const key = String(raw || "").trim().toLowerCase();
  if (key === "zakladni" || key === "basic" || key === "native" || key === "editorial" || key === "clanek" || key === "odborny") return "zakladni";
  if (key === "garant" || key === "rubrika" || key === "contextual" || key === "kontextovy" || key === "exkluzivni") return "garant";
  if (key === "generalni" || key === "general" || key === "longevity" || key === "strategicky") return "generalni";
  return "";
}

function normalizeInzerceSegment(raw) {
  const key = String(raw || "").trim().toLowerCase();
  if (key === "klinika" || key === "diagnostika" || key === "longevity") return "klinika";
  if (key === "lazne" || key === "rehabilitace" || key === "spa") return "lazne";
  if (key === "sluzba" || key === "produkt" || key === "service") return "sluzba";
  if (key === "jine" || key === "other") return "jine";
  return "";
}

function isInzerceLandingPath(pathname) {
  const path = String(pathname || "").replace(/\/$/, "") || "/";
  return path === "/cs/inzerce" || path === "/en/inzerce" || path === "/en-us/inzerce";
}

function isInzerceFormularPath(pathname) {
  const path = String(pathname || "").replace(/\/$/, "") || "/";
  return (
    path === "/cs/inzerce/formular" ||
    path === "/en/inzerce/formular" ||
    path === "/en-us/inzerce/formular" ||
    path === "/cs/firmy/reklama/nova" ||
    path === "/en/firmy/reklama/nova"
  );
}

function inzerceCtaHref(lang, packageId, segmentId) {
  const q = new URLSearchParams();
  if (packageId) q.set("package", packageId);
  if (segmentId) q.set("segment", segmentId);
  const qs = q.toString();
  return `/${lang}/inzerce/formular${qs ? `?${qs}` : ""}`;
}

/** Native B2B advertising landing — clinics, spas, partners. */
function inzerceLandingPage(locale, env) {
  const cs = locale !== "en";
  const lang = cs ? "cs" : "en";
  const title = cs ? "Inzerce" : "Advertise";
  const h1 = cs
    ? "Oslovte nejbonitnější publikum pro dlouhověkost, prevenci a lázeňskou péči v Česku."
    : "Reach the most affluent audience for longevity, prevention, and spa care in Czechia.";
  const sub = cs
    ? "Žádný bulvár ani reklama na zázračné pilulky. Spojte svou kliniku nebo lázně s prostředím podloženým daty WHO, EFSA a NZIP — tam, kde čtenáři 40+ aktivně hledají konkrétní řešení pro své zdraví."
    : "No tabloid noise and no miracle-pill ads. Place your clinic or spa in a setting grounded in WHO, EFSA, and NZIP data — where readers 40+ actively look for concrete health solutions.";
  const args = cs
    ? [
        ["100% relevantní publikum s vysokou kupní silou", "Čtenáři počítají bílkoviny, sledují spánek, řeší prevenci po čtyřicítce a investují do zdraví."],
        ["Halo efekt bez bannerové slepoty", "Klinika je vidět uvnitř protokolů — Spánek, Pohyb, Zdravé stárnutí — ne jako rušivý banner."],
        ["Exkluzivita", "V 1. čtvrtletí 2027 je u rubriky jedna volná pozice, nebo je partnerství v jednání."],
      ]
    : [
        ["100% relevant audience with high purchasing power", "Readers track protein, sleep, prevention after forty, and invest in their health."],
        ["Halo effect, not banner blindness", "Your clinic appears inside protocols — Sleep, Movement, Healthy ageing — not as a noisy banner."],
        ["Exclusivity", "In the first quarter of 2027 a rubric has one open seat, or the partnership is in discussion."],
      ];
  const ctaLabel = cs
    ? "Rezervovat nezávaznou konzultaci / Ověřit volnou pozici →"
    : "Book a no-obligation consult / Check an open slot →";
  const rubricRows = INZERCE_RUBRICS.map(
    ([, csName, enName, csState, enState]) =>
      `<tr><td>${escHtml(cs ? csName : enName)}</td><td>Q1 2027</td><td>${escHtml(cs ? csState : enState)}</td></tr>`
  ).join("");
  const packageCards = ["zakladni", "garant", "generalni"]
    .map((id) => {
      const pack = INZERCE_PACKAGES[id][cs ? "cs" : "en"];
      const segHint = id === "rubrika" ? "lazne" : id === "longevity" ? "klinika" : "";
      const href = inzerceCtaHref(lang, id, segHint);
      return `<article class="vlv-inz-pack" data-vlv-package="${id}">
<h3>${escHtml(pack.title)}</h3>
<p class="vlv-inz-sub">${escHtml(pack.subtitle)}</p>
<p>${escHtml(pack.body)}</p>
<p><a class="btn" href="${href}">${ctaLabel}</a></p>
</article>`;
    })
    .join("");
  const argHtml = args
    .map(
      ([t, b], i) =>
        `<li><strong>${i + 1}. ${escHtml(t)}</strong><span>${escHtml(b)}</span></li>`
    )
    .join("");
  return new Response(
    `<!doctype html><html lang="${lang}" data-site="vialongevita" data-vlv-inzerce="1"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${title} | ViaLongeVita</title>
<link rel="canonical" href="https://vialongevita.com/${lang}/inzerce"/>
<meta name="description" content="${escHtml(h1)}"/>
<style>
body{margin:0;background:#f6f1e7;color:#1c140c;font:18px/1.55 Georgia,"Times New Roman",serif}
${VLV_CHROME_CSS}
main{max-width:46rem;margin:auto;padding:2.25rem 1.25rem 3rem}
.vlv-inz-lead{margin:0 0 1.35rem;font:1.05rem/1.55 Georgia,serif;color:#3a2f22}
.vlv-inz-args{margin:0 0 2rem;padding:0;list-style:none;display:grid;gap:1rem}
.vlv-inz-args li{margin:0;padding:1rem 1.1rem;border:1px solid rgba(176,141,62,.35);background:#fffdf8}
.vlv-inz-args strong{display:block;margin:0 0 .35rem;font:700 1rem/1.35 Georgia,serif}
.vlv-inz-args span{display:block;font:.95rem/1.45 Georgia,serif;color:#3a2f22}
.vlv-inz-packs{display:grid;gap:1.15rem;margin:0 0 1.5rem}
.vlv-inz-pack{padding:1.15rem 1.2rem;border:1px solid rgba(28,20,12,.14);background:#fffdf8}
.vlv-inz-pack h3{margin:0 0 .25rem;font:700 1.15rem/1.3 Georgia,serif}
.vlv-inz-sub{margin:0 0 .65rem;font:600 .85rem/1.35 system-ui,sans-serif;letter-spacing:.04em;text-transform:uppercase;color:#8a6a2f}
.vlv-inz-pack p{margin:0 0 .85rem}
.vlv-inz-pack .btn{margin-top:.25rem}
a.btn{display:inline-block;background:#1c140c;color:#fbf7ef;border:0;padding:.85rem 1.1rem;font:700 .9rem/1.25 system-ui,sans-serif;text-decoration:none}
.muted{font:.85rem/1.45 system-ui,sans-serif;color:#5c4d3a}
table.vlv-inz-rubrics{width:100%;border-collapse:collapse;margin:0 0 1.5rem;font:.95rem/1.4 Georgia,serif}
table.vlv-inz-rubrics th,table.vlv-inz-rubrics td{border:1px solid rgba(28,20,12,.14);padding:.55rem .65rem;text-align:left;background:#fffdf8}
table.vlv-inz-rubrics th{font:.78rem/1.3 system-ui,sans-serif;letter-spacing:.04em;text-transform:uppercase;color:#8a6a2f}
main{max-width:52rem}
</style></head>
<body>${vlvChromeHeader(lang, env)}
<main data-vlv-inzerce="1">
<p class="muted">ViaLongeVita</p>
<h1>${escHtml(h1)}</h1>
<p class="vlv-inz-lead">${escHtml(sub)}</p>
<ul class="vlv-inz-args">${argHtml}</ul>
<h2>${cs ? "Exkluzivita rubrik, 1. čtvrtletí 2027" : "Rubric exclusivity, first quarter of 2027"}</h2>
<table class="vlv-inz-rubrics"><thead><tr><th>${cs ? "Rubrika" : "Rubric"}</th><th>${cs ? "Období" : "Period"}</th><th>${cs ? "Stav" : "Status"}</th></tr></thead><tbody>${rubricRows}</tbody></table>
<h2>${cs ? "Tři stupně partnerství" : "Three partnership tiers"}</h2>
<div class="vlv-inz-packs">${packageCards}</div>
<p class="muted">${cs ? "Nebo napište na" : "Or write to"} <a href="mailto:${FROM_EMAIL}">${FROM_EMAIL}</a>.</p>
</main>${vlvChromeFooter(lang)}</body></html>`,
    { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" } }
  );
}

/** Native inquiry form — MagAZINE OpenNext + gate rewrites corrupted RSC ("Connection closed."). */
function inzerceFormularPage(locale, env, { status = "idle", error = "", packageId = "", segmentId = "" } = {}) {
  const cs = locale !== "en";
  const lang = cs ? "cs" : "en";
  const action = `/${lang}/inzerce/formular`;
  const title = cs ? "Poptávka inzerce" : "Advertising inquiry";
  const pack = normalizeInzercePackage(packageId);
  const seg = normalizeInzerceSegment(segmentId);
  const lead = cs
    ? `Po odeslání jde poptávka na <a href="mailto:${FROM_EMAIL}">${FROM_EMAIL}</a>. Ozveme se s nabídkou formátu a volné pozice.`
    : `After you send it, the inquiry goes to <a href="mailto:${FROM_EMAIL}">${FROM_EMAIL}</a>. We reply with format and open slots.`;
  const thanks = cs
    ? `Děkujeme. Poptávka je uložená a odeslaná na ${FROM_EMAIL}.`
    : `Thank you. The inquiry is stored and sent to ${FROM_EMAIL}.`;
  if (status === "ok") {
    return page(
      title,
      `<h1>${title}</h1><div class="ok">${thanks}</div><p><a href="/${lang}/inzerce">${cs ? "Zpět na inzerci" : "Back to advertising"}</a> · <a href="/${lang}">${cs ? "Magazín" : "Magazine"}</a></p>`,
      lang,
      env
    );
  }
  const err =
    status === "error"
      ? `<div class="err">${escHtml(error || (cs ? "Odeslání se nezdařilo. Zkuste to znovu, nebo napište na " + FROM_EMAIL + "." : "Sending failed. Try again, or write to " + FROM_EMAIL + "."))}</div>`
      : "";
  const segmentOptions = Object.entries(INZERCE_SEGMENTS)
    .map(([id, labels]) => `<option value="${id}"${seg === id ? " selected" : ""}>${escHtml(labels[cs ? "cs" : "en"])}</option>`)
    .join("");
  const packageOptions = ["zakladni", "garant", "generalni"]
    .map((id) => {
      const labels = INZERCE_PACKAGES[id][cs ? "cs" : "en"];
      return `<option value="${id}"${pack === id ? " selected" : ""}>${escHtml(labels.title)} — ${escHtml(labels.subtitle)}</option>`;
    })
    .join("");
  const selectStyle =
    'style="width:100%;box-sizing:border-box;padding:.75rem .8rem;border:1px solid #d9cbb6;background:#fffdf8;font:1rem/1.3 Georgia,serif"';
  return page(
    title,
    `<h1>${title}</h1>
<p>${lead}</p>
${err}
<form method="post" action="${action}" data-vlv-inzerce-form="1">
<label>${cs ? "Název firmy" : "Company name"} *</label>
<input name="company" required maxlength="200" autocomplete="organization">
<label>${cs ? "Kontaktní osoba" : "Contact person"} *</label>
<input name="contact_person" required maxlength="120" autocomplete="name">
<label>E-mail *</label>
<input type="email" name="email" required maxlength="200" autocomplete="email">
<label>${cs ? "Telefon" : "Phone"}</label>
<input name="phone" maxlength="40" autocomplete="tel">
<label>${cs ? "Segment" : "Segment"} *</label>
<select name="segment" required ${selectStyle}>
<option value="">${cs ? "Vyberte segment" : "Choose a segment"}</option>
${segmentOptions}
</select>
<label>${cs ? "Balíček" : "Package"} *</label>
<select name="package" required ${selectStyle}>
<option value="">${cs ? "Vyberte balíček" : "Choose a package"}</option>
${packageOptions}
</select>
<label>${cs ? "Poznámka / text" : "Note / ad text"}</label>
<textarea name="ad_text" maxlength="4000" rows="5" ${selectStyle}></textarea>
<label>${cs ? "Cílová URL" : "Destination URL"}</label>
<input type="url" name="url" maxlength="500" placeholder="https://">
<label style="display:flex;gap:.55rem;align-items:flex-start;font:0.9rem/1.4 system-ui,sans-serif;margin-top:1rem">
<input type="checkbox" name="gdpr" value="1" required style="width:auto;margin-top:.2rem">
<span>${cs ? "Souhlasím se zpracováním údajů dle" : "I agree to data processing under"} <a href="/${lang}/privacy">${cs ? "ochrany soukromí" : "privacy"}</a>.</span>
</label>
<label style="display:flex;gap:.55rem;align-items:flex-start;font:0.9rem/1.4 system-ui,sans-serif">
<input type="checkbox" name="vop" value="1" required style="width:auto;margin-top:.2rem">
<span>${cs ? "Souhlasím s" : "I agree to the"} <a href="/${lang}/terms">${cs ? "obchodními podmínkami" : "terms"}</a>.</span>
</label>
<button type="submit">${cs ? "Odeslat poptávku" : "Send inquiry"}</button>
</form>
<p class="muted"><a href="/${lang}/inzerce">${cs ? "← Inzerce" : "← Advertising"}</a></p>`,
    lang,
    env
  );
}

async function storeInzerceLead(env, lead) {
  if (!env.ACCESS) return { ok: false, error: "kv_missing" };
  const id = randomId(12);
  const key = `inzerce:${id}`;
  await env.ACCESS.put(key, JSON.stringify({ ...lead, id, at: Date.now() }), { expirationTtl: 180 * 86400 });
  return { ok: true, id, key };
}

async function sendInzerceLeadMail(env, lead) {
  const cs = lead.locale !== "en";
  const packLabel = INZERCE_PACKAGES[lead.package]?.[cs ? "cs" : "en"];
  const segLabel = INZERCE_SEGMENTS[lead.segment]?.[cs ? "cs" : "en"];
  const subject = cs
    ? `[ViaLongeVita] Poptávka inzerce — ${lead.company}`
    : `[ViaLongeVita] Advertising inquiry — ${lead.company}`;
  const text = [
    `Company: ${lead.company}`,
    `Contact: ${lead.contact_person}`,
    `Email: ${lead.email}`,
    `Phone: ${lead.phone || "—"}`,
    `Segment: ${segLabel || lead.segment || "—"} (${lead.segment || "—"})`,
    `Package: ${packLabel ? `${packLabel.title} — ${packLabel.subtitle}` : lead.package || "—"} (${lead.package || "—"})`,
    `URL: ${lead.url || "—"}`,
    `Note: ${lead.ad_text || "—"}`,
    `Locale: ${lead.locale}`,
    `Lead id: ${lead.id || "—"}`,
  ].join("\n");
  const html = `<div style="font-family:Georgia,serif;color:#1c140c;background:#f6f1e7;padding:24px"><div style="max-width:32rem;margin:auto;background:#fbf7ef;border:1px solid #d9cbb6;padding:1.5rem"><p style="font:700 11px/1.4 system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#8a6a2f">ViaLongeVita Inzerce</p><h1 style="font-size:1.35rem">${escHtml(subject)}</h1><pre style="white-space:pre-wrap;font:0.95rem/1.45 Georgia,serif">${escHtml(text)}</pre><p style="font-size:.85rem;color:#5c4d3a">${FROM_EMAIL}</p></div></div>`;
  const cf = await sendViaCfEmail(env, FROM_EMAIL, subject, text, html);
  if (cf.ok) return cf;
  const key = String(env.RESEND_API_KEY || "").trim();
  if (!key) return { ok: false, error: cf.error || "mail_missing", stored: true };
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: `${FROM_NAME} <${FROM_EMAIL}>`,
      to: [FROM_EMAIL],
      reply_to: lead.email,
      subject,
      text,
      html,
    }),
  });
  if (!res.ok) return { ok: false, error: `resend_${res.status}`, stored: true };
  return { ok: true, via: "resend" };
}

async function handleInzerceFormular(request, env) {
  const url = new URL(request.url);
  const locale = url.pathname.includes("/en") ? "en" : "cs";
  const prefillPackage = normalizeInzercePackage(url.searchParams.get("package") || url.searchParams.get("balicek"));
  const prefillSegment = normalizeInzerceSegment(url.searchParams.get("segment") || url.searchParams.get("typ"));
  if (request.method === "GET" || request.method === "HEAD") {
    const response = inzerceFormularPage(locale, env, {
      packageId: prefillPackage,
      segmentId: prefillSegment,
    });
    if (request.method === "HEAD") return new Response(null, { status: response.status, headers: response.headers });
    return response;
  }
  if (request.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }
  let company = "";
  let contact_person = "";
  let email = "";
  let phone = "";
  let segment = "";
  let packageId = "";
  let ad_text = "";
  let targetUrl = "";
  let gdpr = false;
  let vop = false;
  try {
    const ct = request.headers.get("content-type") || "";
    if (ct.includes("application/json")) {
      const body = await request.json();
      company = String(body.company || "").trim();
      contact_person = String(body.contact_person || body.contact || "").trim();
      email = normEmail(body.email);
      phone = String(body.phone || "").trim();
      segment = normalizeInzerceSegment(body.segment);
      packageId = normalizeInzercePackage(body.package || body.type);
      ad_text = String(body.ad_text || body.note || "").trim();
      targetUrl = String(body.url || "").trim();
      gdpr = Boolean(body.gdpr);
      vop = Boolean(body.vop);
    } else {
      const form = await request.formData();
      company = String(form.get("company") || "").trim();
      contact_person = String(form.get("contact_person") || "").trim();
      email = normEmail(form.get("email"));
      phone = String(form.get("phone") || "").trim();
      segment = normalizeInzerceSegment(form.get("segment"));
      packageId = normalizeInzercePackage(form.get("package") || form.get("type"));
      ad_text = String(form.get("ad_text") || "").trim();
      targetUrl = String(form.get("url") || "").trim();
      gdpr = String(form.get("gdpr") || "") === "1" || String(form.get("gdpr") || "") === "on";
      vop = String(form.get("vop") || "") === "1" || String(form.get("vop") || "") === "on";
    }
  } catch {
    return inzerceFormularPage(locale, env, {
      status: "error",
      error: locale === "en" ? "Invalid form data." : "Neplatná data formuláře.",
      packageId: prefillPackage,
      segmentId: prefillSegment,
    });
  }
  if (
    !company ||
    company.length < 2 ||
    !contact_person ||
    contact_person.length < 2 ||
    !validEmail(email) ||
    !segment ||
    !packageId ||
    !gdpr ||
    !vop
  ) {
    return inzerceFormularPage(locale, env, {
      status: "error",
      error:
        locale === "en"
          ? "Fill company, contact, e-mail, segment, package, and both consents."
          : "Vyplňte firmu, kontakt, e-mail, segment, balíček a oba souhlasy.",
      packageId: packageId || prefillPackage,
      segmentId: segment || prefillSegment,
    });
  }
  const lead = {
    company: company.slice(0, 200),
    contact_person: contact_person.slice(0, 120),
    email,
    phone: phone.slice(0, 40),
    segment,
    package: packageId,
    type: packageId,
    ad_text: ad_text.slice(0, 4000),
    url: targetUrl.slice(0, 500),
    locale,
    source: "vialongevita-inzerce-formular",
  };
  const stored = await storeInzerceLead(env, lead);
  if (stored.ok) lead.id = stored.id;
  const mailed = await sendInzerceLeadMail(env, lead);
  if (!stored.ok && !mailed.ok) {
    return inzerceFormularPage(locale, env, {
      status: "error",
      error:
        locale === "en"
          ? `Could not save the inquiry. Write to ${FROM_EMAIL}.`
          : `Poptávku se nepodařilo uložit. Napište na ${FROM_EMAIL}.`,
      packageId,
      segmentId: segment,
    });
  }
  return inzerceFormularPage(locale, env, { status: "ok" });
}

function resetKey(token) {
  return `reset:${token}`;
}

function resetCooldownKey(email) {
  return `resetmail:${normEmail(email)}`;
}

async function ensureAuthUser(env, email) {
  const base = String(env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL || "").replace(/\/$/, "");
  const key = String(env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!base || !key) return false;
  const headers = {
    apikey: key,
    authorization: `Bearer ${key}`,
    "content-type": "application/json",
  };
  const created = await fetch(`${base}/auth/v1/admin/users`, {
    method: "POST",
    headers,
    body: JSON.stringify({ email, email_confirm: true, user_metadata: { source: "vialongevita" } }),
  });
  if (created.ok || created.status === 422) return true;
  // Already registered is fine.
  const body = await created.text();
  if (/already|registered|exists/i.test(body)) return true;
  return created.status >= 200 && created.status < 500;
}

async function sendResetViaSupabase(env, email, link) {
  const base = String(env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL || "").replace(/\/$/, "");
  const key = String(env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!base || !key) return { ok: false, error: "supabase_missing" };
  await ensureAuthUser(env, email);
  // generateLink returns an action_link; we still need Supabase to e-mail.
  // recover sends the project reset e-mail and honours redirect_to (our token URL).
  const res = await fetch(`${base}/auth/v1/recover`, {
    method: "POST",
    headers: {
      apikey: key,
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ email, redirect_to: link }),
  });
  if (!res.ok) {
    const text = await res.text();
    return { ok: false, error: text.slice(0, 180) || `supabase_${res.status}` };
  }
  return { ok: true, from: "supabase" };
}

async function sendResetViaResend(env, to, locale, link) {
  const key = String(env.RESEND_API_KEY || "").trim();
  if (!key) return { ok: false, error: "resend_missing" };
  const cs = locale !== "en";
  const subject = cs ? "Obnova hesla — ViaLongeVita Redakce" : "Password reset — ViaLongeVita";
  const text = cs
    ? `Dobrý den,\n\nNastavte nové heslo (platí 60 minut):\n${link}\n\nViaLongeVita\n`
    : `Hello,\n\nSet a new password (valid 60 minutes):\n${link}\n\nViaLongeVita\n`;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: `${FROM_NAME} <${FROM_EMAIL}>`,
      to: [to],
      subject,
      text,
    }),
  });
  if (!res.ok) return { ok: false, error: `resend_${res.status}` };
  return { ok: true, from: "resend" };
}

async function sendResetEmail(env, to, locale, link) {
  const cs = locale !== "en";
  const subject = cs ? "Obnova hesla — ViaLongeVita Redakce" : "Password reset — ViaLongeVita";
  const text = cs
    ? `Dobrý den,\n\nněkdo požádal o nové heslo k předplatnému ViaLongeVita u e-mailu ${to}.\n\nNastavte nové heslo zde (platí 60 minut):\n${link}\n\nPokud jste o změnu nežádali, e-mail ignorujte. Heslo se nezmění.\n\nViaLongeVita · ${FROM_EMAIL}\n`
    : `Hello,\n\nsomeone asked to reset the ViaLongeVita subscription password for ${to}.\n\nSet a new password here (valid 60 minutes):\n${link}\n\nIf you did not ask for this, ignore the e-mail. Your password will not change.\n\nViaLongeVita · ${FROM_EMAIL}\n`;
  const html = cs
    ? `<div style="font-family:Georgia,serif;color:#1c140c;background:#f6f1e7;padding:24px"><div style="max-width:32rem;margin:auto;background:#fbf7ef;border:1px solid #d9cbb6;padding:1.5rem"><p style="font:700 11px/1.4 system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#8a6a2f">ViaLongeVita Redakce</p><h1 style="font-size:1.4rem">Obnova hesla</h1><p>Požadavek přišel pro e-mail <strong>${to}</strong>.</p><p><a href="${link}" style="display:inline-block;background:#1c140c;color:#fbf7ef;text-decoration:none;padding:.85rem 1.1rem;font:700 .95rem system-ui,sans-serif">Nastavit nové heslo</a></p><p style="font-size:.9rem;color:#5c4d3a">Odkaz platí 60 minut. Pokud jste o změnu nežádali, e-mail ignorujte.</p><p style="font-size:.85rem;color:#5c4d3a">${FROM_EMAIL}</p></div></div>`
    : `<div style="font-family:Georgia,serif;color:#1c140c;background:#f6f1e7;padding:24px"><div style="max-width:32rem;margin:auto;background:#fbf7ef;border:1px solid #d9cbb6;padding:1.5rem"><p style="font:700 11px/1.4 system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#8a6a2f">ViaLongeVita</p><h1 style="font-size:1.4rem">Password reset</h1><p>Request for <strong>${to}</strong>.</p><p><a href="${link}" style="display:inline-block;background:#1c140c;color:#fbf7ef;text-decoration:none;padding:.85rem 1.1rem;font:700 .95rem system-ui,sans-serif">Set a new password</a></p><p style="font-size:.9rem;color:#5c4d3a">Link valid for 60 minutes. Ignore if you did not ask.</p></div></div>`;

  let lastError = "send_failed";
  if (env.EMAIL?.send) {
    for (const fromEmail of FROM_CANDIDATES) {
      try {
        await env.EMAIL.send({
          to,
          from: { email: fromEmail, name: FROM_NAME },
          replyTo: FROM_EMAIL,
          subject,
          text,
          html,
        });
        return { ok: true, from: fromEmail };
      } catch (err) {
        lastError = String(err?.message || err);
      }
    }
  }

  const resend = await sendResetViaResend(env, to, locale, link);
  if (resend.ok) return resend;
  if (resend.error !== "resend_missing") lastError = resend.error;

  const supabase = await sendResetViaSupabase(env, to, link);
  if (supabase.ok) return supabase;
  if (supabase.error !== "supabase_missing") lastError = supabase.error;

  return { ok: false, error: lastError };
}

function escHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function mailSentKey(kind, email) {
  return `mailsent:${kind}:${normEmail(email)}`;
}

function letterKey(token) {
  return `letter:${token}`;
}

function sbBase(env) {
  return String(env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL || "").replace(/\/$/, "");
}

async function upsertNewsletter(env, email, locale, source) {
  const base = sbBase(env);
  const key = String(env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!base || !key || !validEmail(email)) return { ok: false, already: false };
  const res = await fetch(`${base}/rest/v1/newsletter_subscribers?on_conflict=email,segment`, {
    method: "POST",
    headers: {
      apikey: key,
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
      prefer: "resolution=merge-duplicates,return=minimal",
    },
    body: JSON.stringify({
      email: normEmail(email),
      locale: locale === "en" ? "en" : "cs",
      segment: "public",
      source: String(source || "vialongevita").slice(0, 64),
    }),
  });
  return { ok: res.ok || res.status === 409, already: res.status === 409 };
}

function buildMagazineMail({ kind, locale, email, interval, articlePath: art, issue }) {
  const cs = locale !== "en";
  const home = cs ? `${ORIGIN}/cs` : `${ORIGIN}/en`;
  const sub = cs ? `${ORIGIN}/cs/predplatne` : `${ORIGIN}/en/predplatne`;
  const guide = cs ? `${ORIGIN}/cs/pruvodce` : `${ORIGIN}/en/guide`;
  const login = cs ? `${ORIGIN}/cs/prihlaseni` : `${ORIGIN}/en/login`;
  const account = cs ? `${ORIGIN}/cs/ucet` : `${ORIGIN}/en/account`;
  const yearCta = cs ? `${ORIGIN}/api/vlv/checkout?locale=cs&interval=year&next=/cs` : `${ORIGIN}/api/vlv/checkout?locale=en&interval=year&next=/en`;
  const monthPrice = "249 Kč";
  const yearPrice = "1 490 Kč";
  const articlePrice = cs ? "20 Kč" : "20 CZK";
  const trialNote = cs ? "14 dní za 49 Kč, pak" : "14 days for 49 CZK, then";

  let subject;
  let headline;
  let lead;
  let primaryHref;
  let primaryLabel;
  let secondary = "";

  if (kind === "subscription") {
    const yearly = interval === "year";
    subject = cs
      ? yearly
        ? "ViaLongeVita PRO roční je aktivní"
        : "ViaLongeVita PRO měsíční je aktivní"
      : yearly
        ? "Your ViaLongeVita PRO yearly plan is active"
        : "Your ViaLongeVita PRO monthly plan is active";
    headline = cs ? "Děkujeme — PRO je aktivní" : "Thank you — PRO is live";
    lead = cs
      ? `Přístup PRO (včetně zkušební doby) je vázaný na e-mail <strong>${escHtml(email)}</strong>. Odemkne praktické části článků, protokoly a jídelní deník. Zrušit jde v zákaznickém portálu.`
      : `PRO access (including the trial) is tied to <strong>${escHtml(email)}</strong>. It unlocks practical article sections, protocols, and the food diary. Cancel in the customer portal.`;
    primaryHref = home;
    primaryLabel = cs ? "Otevřít aktuální číslo" : "Open the current issue";
    secondary = yearly
      ? cs
        ? `<p style="font-size:.92rem;color:#5c4d3a">Roční plán šetří oproti měsíčnímu. Heslo nastavíte na <a href="${account}">účtu</a>; přihlášení: <a href="${login}">${login}</a>.</p>`
        : `<p style="font-size:.92rem;color:#5c4d3a">Yearly saves vs monthly. Set your password on your <a href="${account}">account</a>; sign-in: <a href="${login}">${login}</a>.</p>`
      : cs
        ? `<p style="font-size:.92rem;color:#5c4d3a">Tip: roční PRO za ${yearPrice} ušetří skoro 900 Kč. <a href="${yearCta}">Přepnout na rok</a> · účet: <a href="${account}">${account}</a></p>`
        : `<p style="font-size:.92rem;color:#5c4d3a">Tip: yearly PRO (${yearPrice}) saves almost 900 CZK. <a href="${yearCta}">Switch to yearly</a> · account: <a href="${account}">${account}</a></p>`;
  } else if (kind === "article") {
    const path = articlePath(art) || home;
    subject = cs ? "Článek ViaLongeVita je odemčený" : "Your ViaLongeVita article is unlocked";
    headline = cs ? "Platba za článek je hotová" : "Article payment confirmed";
    lead = cs
      ? `Článek máte odemčený na e-mailu <strong>${escHtml(email)}</strong> (${articlePrice}).`
      : `The article is unlocked for <strong>${escHtml(email)}</strong> (${articlePrice}).`;
    primaryHref = `${ORIGIN}${path}`;
    primaryLabel = cs ? "Číst odemčený článek" : "Read the unlocked article";
    secondary = cs
      ? `<p style="font-size:.92rem;color:#5c4d3a">Chcete praktické části i jídelní deník? PRO: ${trialNote} ${monthPrice}/měsíc nebo ${yearPrice}/rok. <a href="${sub}">ViaLongeVita PRO</a></p>`
      : `<p style="font-size:.92rem;color:#5c4d3a">Want practical sections and the food diary? PRO: ${trialNote} ${monthPrice}/mo or ${yearPrice}/yr. <a href="${sub}">ViaLongeVita PRO</a></p>`;
  } else if (kind === "issue" && issue) {
    subject = String(issue.subject || (cs ? "Nové číslo ViaLongeVita" : "New ViaLongeVita issue"));
    headline = String(issue.title || (cs ? "Nové číslo" : "New issue"));
    lead = escHtml(issue.intro || "");
    primaryHref = home;
    primaryLabel = cs ? "Číst číslo na webu" : "Read the issue online";
    const toc = Array.isArray(issue.toc) ? issue.toc : [];
    secondary = toc.length
      ? `<ol style="padding-left:1.2rem">${toc
          .slice(0, 8)
          .map(
            (t) =>
              `<li style="margin:.35rem 0"><a href="${ORIGIN}/${cs ? "cs" : "en"}/article/${encodeURIComponent(t.slug || "")}">${escHtml(t.title || t.slug)}</a></li>`
          )
          .join("")}</ol><p style="font-size:.92rem;color:#5c4d3a">${cs ? `ViaLongeVita PRO (${trialNote} ${monthPrice}/měsíc) odemyká praktické části a deník.` : `ViaLongeVita PRO (${trialNote} ${monthPrice}/mo) unlocks practical sections and the diary.`} <a href="${sub}">${cs ? "Aktivovat PRO" : "Activate PRO"}</a></p>`
      : `<p style="font-size:.92rem;color:#5c4d3a"><a href="${sub}">${cs ? "ViaLongeVita PRO" : "ViaLongeVita PRO"}</a></p>`;
  } else {
    subject = cs ? "Váš průvodce ViaLongeVita je připravený" : "Your ViaLongeVita guide is ready";
    headline = cs ? "Děkujeme za zájem o Redakci" : "Thanks for joining the Desk list";
    lead = cs
      ? "Průvodce „Pět návyků pro spánek a zdravé roky“ máte hned. E-mail použijeme jen pro zprávu o dalším čísle — odhlášení je v každém vydání."
      : "Your sleep & longevity guide is ready now. We only e-mail the next issue — unsubscribe is in every edition.";
    primaryHref = guide;
    primaryLabel = cs ? "Otevřít průvodce" : "Open the guide";
    secondary = cs
      ? `<p style="font-size:.92rem;color:#5c4d3a">Když chcete jít dál: ViaLongeVita PRO — ${trialNote} ${monthPrice}/měsíc nebo ${yearPrice}/rok (ušetříte ~900 Kč). Odemkne praktické části, protokoly a jídelní deník. <a href="${sub}">Aktivovat PRO</a></p>`
      : `<p style="font-size:.92rem;color:#5c4d3a">Go further: ViaLongeVita PRO — ${trialNote} ${monthPrice}/mo or ${yearPrice}/yr (save ~900 CZK). Unlocks practical sections, protocols, and the food diary. <a href="${sub}">Activate PRO</a></p>`;
  }

  const text = [
    cs ? "Dobrý den," : "Hello,",
    "",
    headline.replace(/<[^>]+>/g, ""),
    lead.replace(/<[^>]+>/g, ""),
    "",
    `${primaryLabel}: ${primaryHref}`,
    "",
    cs ? "ViaLongeVita Redakce" : "ViaLongeVita Desk",
    FROM_EMAIL,
  ].join("\n");

  const html = `<!doctype html><html lang="${cs ? "cs" : "en"}"><body style="margin:0;background:#f6f1e7;color:#1c140c;font-family:Georgia,'Times New Roman',serif">
<div style="max-width:36rem;margin:0 auto;padding:28px 18px">
  <div style="background:#fbf7ef;border:1px solid #d9cbb6;padding:1.6rem 1.45rem">
    <p style="margin:0 0 .85rem;font:700 11px/1.4 system-ui,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#8a6a2f">ViaLongeVita Redakce</p>
    <h1 style="margin:0 0 .75rem;font-size:1.55rem;line-height:1.25;font-weight:400">${escHtml(headline.replace(/<[^>]+>/g, ""))}</h1>
    <p style="margin:0 0 1rem;font-size:1.02rem;line-height:1.55">${lead}</p>
    <p style="margin:0 0 1.1rem"><a href="${primaryHref}" style="display:inline-block;background:#1c140c;color:#fbf7ef;text-decoration:none;padding:.9rem 1.15rem;font:700 .95rem/1.2 system-ui,sans-serif">${escHtml(primaryLabel)}</a></p>
    ${secondary}
    <p style="margin:1.4rem 0 0;font-size:.82rem;color:#5c4d3a">${FROM_NAME} · <a href="mailto:${FROM_EMAIL}" style="color:#5c4d3a">${FROM_EMAIL}</a><br>${cs ? "Vydává ViaLongeVita · vialongevita.com" : "Published by ViaLongeVita · vialongevita.com"}</p>
  </div>
</div></body></html>`;

  return { subject, text, html, primaryHref };
}

async function storeLetter(env, payload) {
  if (!env.ACCESS) return null;
  const token = randomId(18);
  await env.ACCESS.put(letterKey(token), JSON.stringify({ ...payload, at: Date.now() }), { expirationTtl: 14 * 86400 });
  return token;
}

async function sendViaCfEmail(env, to, subject, text, html) {
  if (!env.EMAIL?.send) return { ok: false, error: "email_binding_missing" };
  let lastError = "send_failed";
  for (const fromEmail of FROM_CANDIDATES) {
    try {
      await env.EMAIL.send({
        to,
        from: { email: fromEmail, name: FROM_NAME },
        replyTo: FROM_EMAIL,
        subject,
        text,
        html,
      });
      return { ok: true, via: "cloudflare", from: fromEmail };
    } catch (err) {
      lastError = String(err?.message || err);
    }
  }
  return { ok: false, error: lastError };
}

/** Free fallback for any inbox: Supabase Auth e-mail (free tier) → magazine letter URL. */
async function sendMagazineViaSupabase(env, email, locale, letterUrl) {
  const base = sbBase(env);
  const key = String(env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!base || !key) return { ok: false, error: "supabase_missing" };
  await ensureAuthUser(env, email);
  const headers = {
    apikey: key,
    authorization: `Bearer ${key}`,
    "content-type": "application/json",
  };
  // One free Auth e-mail attempt only — cascading magiclink→otp→recover burned Supabase rate limits.
  const attempts = [
    { path: "/auth/v1/magiclink", body: { email, redirect_to: letterUrl } },
    { path: "/auth/v1/recover", body: { email, redirect_to: letterUrl } },
  ];
  let lastError = "supabase_send_failed";
  for (const attempt of attempts) {
    const res = await fetch(`${base}${attempt.path}`, {
      method: "POST",
      headers,
      body: JSON.stringify(attempt.body),
    });
    if (res.ok) return { ok: true, via: `supabase_free:${attempt.path.split("/").pop()}` };
    const text = await res.text();
    lastError = text.slice(0, 180) || `supabase_${res.status}`;
    if (res.status === 429) break;
  }
  return { ok: false, error: lastError };
}

async function sendMagazineEmail(env, { email, locale, kind, interval, articlePath: art, issue, force }) {
  const to = normEmail(email);
  if (!validEmail(to)) return { ok: false, error: "bad_email" };
  const dedupeKind =
    kind === "issue"
      ? `issue:${issue?.key || "x"}`
      : kind === "article"
        ? `article:${articleSlug(art) || "once"}`
        : kind === "subscription"
          ? `sub:${interval === "year" ? "year" : "month"}:${new Date().toISOString().slice(0, 7)}`
          : "newsletter";
  if (env.ACCESS && !force) {
    const prior = await env.ACCESS.get(mailSentKey(dedupeKind, to));
    // Only treat real deliveries as sent. "queued:" means previous attempt failed — allow retry.
    if (prior && !String(prior).startsWith("queued:")) {
      return { ok: true, via: "deduped" };
    }
  }

  const mail = buildMagazineMail({ kind, locale, email: to, interval, articlePath: art, issue });
  const letterToken = await storeLetter(env, {
    email: to,
    locale: locale === "en" ? "en" : "cs",
    kind: dedupeKind,
    subject: mail.subject,
    html: mail.html,
  });
  // Use /ucet?dopis= — same host path family already allow-listed for Supabase Auth redirects.
  const loc = locale === "en" ? "en" : "cs";
  const letterUrl = letterToken ? `${ORIGIN}/${loc}/ucet?dopis=${letterToken}` : mail.primaryHref;

  const cf = await sendViaCfEmail(env, to, mail.subject, mail.text, mail.html);
  if (cf.ok) {
    if (env.ACCESS) await env.ACCESS.put(mailSentKey(dedupeKind, to), cf.via, { expirationTtl: 30 * 86400 });
    return { ...cf, letterUrl };
  }

  // Free path for arbitrary recipients on Workers Free (CF EMAIL is verified-only / Paid-only).
  const sb = await sendMagazineViaSupabase(env, to, locale, letterUrl);
  if (sb.ok) {
    if (env.ACCESS) await env.ACCESS.put(mailSentKey(dedupeKind, to), sb.via, { expirationTtl: 30 * 86400 });
    return { ...sb, letterUrl };
  }

  // Keep a short-lived failure marker for ops, but do NOT block retries (dedupe ignores queued:).
  if (env.ACCESS && letterToken) {
    await env.ACCESS.put(mailSentKey(dedupeKind, to), `queued:${letterToken}`, { expirationTtl: 15 * 60 });
  }
  return {
    ok: false,
    error: [cf.error, sb.error].filter(Boolean).join(" | ") || "send_failed",
    letterUrl,
  };
}

async function renderStoredLetter(env, token, locale) {
  const cs = locale !== "en";
  if (!/^[a-f0-9]{20,64}$/.test(token) || !env.ACCESS) {
    return page("ViaLongeVita", `<h1>${cs ? "Dopis nenalezen" : "Letter not found"}</h1><p><a href="/${locale}">${cs ? "Domů" : "Home"}</a></p>`, locale);
  }
  const raw = await env.ACCESS.get(letterKey(token));
  if (!raw) {
    return page("ViaLongeVita", `<h1>${cs ? "Odkaz vypršel" : "Link expired"}</h1><p><a href="/${locale}">${cs ? "Aktuální číslo" : "Current issue"}</a></p>`, locale);
  }
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return page("ViaLongeVita", `<h1>${cs ? "Dopis nejde otevřít" : "Could not open letter"}</h1>`, locale);
  }
  return new Response(
    String(data.html || "").replace(
      "</body>",
      `<p style="max-width:36rem;margin:1rem auto;padding:0 18px;font:0.85rem/1.4 system-ui,sans-serif;color:#5c4d3a"><a href="/${locale}">${cs ? "← Zpět do magazínu" : "← Back to the magazine"}</a></p></body>`
    ),
    { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } }
  );
}

async function letterPage(request, env) {
  const url = new URL(request.url);
  const locale = url.pathname.includes("/en/") ? "en" : "cs";
  return renderStoredLetter(env, String(url.searchParams.get("t") || ""), locale);
}

async function newsletterSubscribe(request, env) {
  let email = "";
  let locale = "cs";
  try {
    const body = await request.json();
    email = normEmail(body.email);
    locale = String(body.locale || "cs").toLowerCase().startsWith("en") ? "en" : "cs";
  } catch {
    return Response.json({ ok: false }, { status: 400 });
  }
  if (!validEmail(email) || email.length > 200) return Response.json({ ok: false }, { status: 400 });
  const saved = await upsertNewsletter(env, email, locale, "vialongevita");
  if (!saved.ok) return Response.json({ ok: false }, { status: 502 });
  let mail = { ok: false };
  try {
    mail = await sendMagazineEmail(env, { email, locale, kind: "newsletter" });
  } catch {
    mail = { ok: false };
  }
  const mailed = !!mail.ok;
  const rateLimited = /over_email_send_rate_lim|429/i.test(String(mail.error || ""));
  return Response.json({
    ok: true,
    already: !!saved.already,
    mailed,
    via: mail.via || (mail.letterUrl && rateLimited ? "queued_free" : null),
    letterUrl: mail.letterUrl || null,
  });
}

async function dispatchReadyIssues(env) {
  const base = sbBase(env);
  const key = String(env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!base || !key) return { ok: false, error: "supabase_missing" };
  const headers = { apikey: key, authorization: `Bearer ${key}` };
  const issueRes = await fetch(
    `${base}/rest/v1/magazine_monthly_issues?select=issue_key,title,editorial_intro,toc_json,newsletter_subject,newsletter_html,newsletter_ready_at,newsletter_sent_at&issue_key=neq.__vlv_growth_state__&order=published_at.desc&limit=1`,
    { headers }
  );
  if (!issueRes.ok) return { ok: false, error: `issue_${issueRes.status}` };
  const issues = await issueRes.json().catch(() => []);
  const issue = Array.isArray(issues) ? issues[0] : null;
  if (!issue?.issue_key) return { ok: true, sent: 0, reason: "no_issue" };
  if (issue.newsletter_sent_at) return { ok: true, sent: 0, reason: "already_sent", issueKey: issue.issue_key };

  const subsRes = await fetch(
    `${base}/rest/v1/newsletter_subscribers?select=email,locale&or=(source.eq.vialongevita,source.eq.vialongevita-article,source.eq.vialongevita-paid,source.like.vialongevita*)&order=created_at.desc&limit=500`,
    { headers }
  );
  const subs = subsRes.ok ? await subsRes.json().catch(() => []) : [];
  const recipients = (Array.isArray(subs) ? subs : []).filter(
    (s) => validEmail(s.email) && !String(s.email).endsWith("@example.com")
  );

  let sent = 0;
  let failed = 0;
  for (const row of recipients) {
    const locale = String(row.locale || "cs").toLowerCase().startsWith("en") ? "en" : "cs";
    const result = await sendMagazineEmail(env, {
      email: row.email,
      locale,
      kind: "issue",
      // No force: dedupe per issue+email so a partial retry does not double-mail successes.
      issue: {
        key: issue.issue_key,
        title: issue.title,
        intro: issue.editorial_intro,
        subject: issue.newsletter_subject,
        toc: issue.toc_json,
      },
    });
    if (result.ok) sent += 1;
    else failed += 1;
  }

  // Only mark sent when at least one delivery succeeded, or there were no recipients.
  if (sent > 0 || recipients.length === 0) {
    await fetch(`${base}/rest/v1/magazine_monthly_issues?issue_key=eq.${encodeURIComponent(issue.issue_key)}`, {
      method: "PATCH",
      headers: { ...headers, "content-type": "application/json", prefer: "return=minimal" },
      body: JSON.stringify({ newsletter_sent_at: new Date().toISOString(), subscriber_count: recipients.length }),
    }).catch(() => null);
  }

  return { ok: true, issueKey: issue.issue_key, recipients: recipients.length, sent, failed };
}

async function forgotPage(request, env) {
  const url = new URL(request.url);
  const locale = url.pathname.includes("/en/") || url.pathname.endsWith("/forgot-password") ? "en" : "cs";
  const cs = locale !== "en";
  const next = safeNext(url.searchParams.get("next"), `/${locale}/prihlaseni`);

  if (request.method === "POST") {
    const form = await request.formData();
    const email = normEmail(form.get("email"));
    const nxt = safeNext(String(form.get("next") || next), next);
    const done = shell(
      locale,
      cs ? "Obnova hesla" : "Password reset",
      `<h1>${cs ? "Zkontrolujte e-mail" : "Check your e-mail"}</h1>
<div class="ok">${cs ? "Pokud k tomuto e-mailu existuje předplatné Redakce, poslali jsme odkaz na obnovu hesla. Platí 60 minut." : "If a Desk subscription exists for this e-mail, we sent a reset link. It is valid for 60 minutes."}</div>
<p><a href="/${locale}/prihlaseni?next=${encodeURIComponent(nxt)}">${cs ? "Zpět na přihlášení" : "Back to sign in"}</a></p>`
    );
    if (!validEmail(email) || !env.ACCESS) return done;
    const account = await getAccount(env, email);
    if (!account?.passHash) return done;
    const cool = await env.ACCESS.get(resetCooldownKey(email));
    if (cool) return done;
    const token = randomId(24);
    const exp = Math.floor(Date.now() / 1000) + RESET_TTL;
    await env.ACCESS.put(resetKey(token), JSON.stringify({ email, exp }), { expirationTtl: RESET_TTL });
    await env.ACCESS.put(resetCooldownKey(email), "1", { expirationTtl: RESET_COOLDOWN });
    const link = `${ORIGIN}/${locale}/nove-heslo?token=${token}&next=${encodeURIComponent(nxt)}`;
    const sent = await sendResetEmail(env, email, locale, link);
    if (!sent.ok) {
      return shell(
        locale,
        cs ? "Obnova hesla" : "Password reset",
        `<div class="err">${cs ? "E-mail se teď nepodařilo odeslat. Zkuste to za chvíli, nebo napište na" : "Could not send e-mail now. Try again shortly, or write to"} <a href="mailto:${FROM_EMAIL}">${FROM_EMAIL}</a>.</div>
<p><a href="/${locale}/zapomenute-heslo?next=${encodeURIComponent(nxt)}">${cs ? "Zkusit znovu" : "Try again"}</a></p>`
      );
    }
    return done;
  }

  return shell(
    locale,
    cs ? "Zapomenuté heslo" : "Forgot password",
    `<h1>${cs ? "Zapomenuté heslo" : "Forgot password"}</h1>
<p>${cs ? "Zadejte e-mail, pod kterým jste předplatné zaplatili. Pošleme odkaz na nastavení nového hesla." : "Enter the e-mail you used to pay. We will send a link to set a new password."}</p>
<form method="post" action="/${locale}/zapomenute-heslo">
<input type="hidden" name="next" value="${next}">
<label>E-mail</label>
<input type="email" name="email" required autocomplete="username">
<button type="submit">${cs ? "Poslat odkaz na e-mail" : "E-mail me a reset link"}</button>
</form>
<p class="muted"><a href="/${locale}/prihlaseni?next=${encodeURIComponent(next)}">${cs ? "Zpět na přihlášení" : "Back to sign in"}</a></p>`
  );
}

async function newPasswordPage(request, env) {
  const url = new URL(request.url);
  const locale = url.pathname.includes("/en/") ? "en" : "cs";
  const cs = locale !== "en";
  const next = safeNext(url.searchParams.get("next"), `/${locale}`);
  const token = String(url.searchParams.get("token") || "");

  async function loadToken(tok) {
    if (!env.ACCESS || !/^[a-f0-9]{20,64}$/.test(tok)) return null;
    const raw = await env.ACCESS.get(resetKey(tok));
    if (!raw) return null;
    try {
      const data = JSON.parse(raw);
      if (!data?.email || Number(data.exp) < Date.now() / 1000) return null;
      return data;
    } catch {
      return null;
    }
  }

  if (request.method === "POST") {
    const form = await request.formData();
    const tok = String(form.get("token") || token);
    const password = String(form.get("password") || "");
    const password2 = String(form.get("password2") || "");
    const nxt = safeNext(String(form.get("next") || next), next);
    const data = await loadToken(tok);
    if (!data) {
      return shell(
        locale,
        cs ? "Nové heslo" : "New password",
        `<div class="err">${cs ? "Odkaz vypršel nebo je neplatný. Požádejte o nový." : "Link expired or invalid. Request a new one."}</div>
<p><a href="/${locale}/zapomenute-heslo">${cs ? "Poslat nový odkaz" : "Send a new link"}</a></p>`
      );
    }
    if (password.length < 8 || password !== password2) {
      return shell(
        locale,
        cs ? "Nové heslo" : "New password",
        `<div class="err">${cs ? "Heslo musí mít aspoň 8 znaků a obě pole se musí shodovat." : "Password must be at least 8 characters and both fields must match."}</div>
<p><a href="/${locale}/nove-heslo?token=${encodeURIComponent(tok)}&next=${encodeURIComponent(nxt)}">${cs ? "Zpět" : "Back"}</a></p>`
      );
    }
    const account = await getAccount(env, data.email);
    if (!account) {
      return shell(locale, "ViaLongeVita", `<div class="err">${cs ? "Účet nenalezen." : "Account not found."}</div>`);
    }
    await setPassword(account, password);
    for (const old of account.sessions || []) {
      if (old?.id) await env.ACCESS.delete(sessKey(old.id));
    }
    account.sessions = [];
    await putAccount(env, account);
    await env.ACCESS.delete(resetKey(tok));
    const sess = await createSession(env, account, request);
    return new Response(null, {
      status: 303,
      headers: {
        location: `${ORIGIN}${nxt}`,
        "set-cookie": sessionCookie(sess.id, sess.exp),
        "cache-control": "no-store",
      },
    });
  }

  const data = await loadToken(token);
  if (!data) {
    return shell(
      locale,
      cs ? "Nové heslo" : "New password",
      `<div class="err">${cs ? "Odkaz vypršel nebo je neplatný." : "Link expired or invalid."}</div>
<p><a href="/${locale}/zapomenute-heslo">${cs ? "Poslat nový odkaz" : "Send a new link"}</a></p>`
    );
  }
  return shell(
    locale,
    cs ? "Nové heslo" : "New password",
    `<h1>${cs ? "Nové heslo" : "New password"}</h1>
<div class="ok">${cs ? "Účet:" : "Account:"} <strong>${escHtml(data.email)}</strong></div>
<form method="post" action="/${locale}/nove-heslo">
<input type="hidden" name="token" value="${escHtml(token)}">
<input type="hidden" name="next" value="${escHtml(next)}">
<label>${cs ? "Nové heslo (min. 8 znaků)" : "New password (min. 8 characters)"}</label>
<input type="password" name="password" minlength="8" required autocomplete="new-password">
<label>${cs ? "Heslo znovu" : "Confirm password"}</label>
<input type="password" name="password2" minlength="8" required autocomplete="new-password">
<button type="submit">${cs ? "Uložit heslo a přihlásit" : "Save password and sign in"}</button>
</form>`
  );
}

async function logout(request, env) {
  const url = new URL(request.url);
  const locale = url.pathname.includes("/en/") ? "en" : "cs";
  const sess = await readSession(request, env);
  if (sess && env.ACCESS) {
    await env.ACCESS.delete(sessKey(sess.id));
    if (sess.account) {
      sess.account.sessions = (sess.account.sessions || []).filter((s) => s.id !== sess.id);
      await putAccount(env, sess.account);
    }
  }
  return new Response(null, {
    status: 303,
    headers: {
      location: `${ORIGIN}/${locale}`,
      "set-cookie": clearSessionCookie(),
      "cache-control": "no-store",
    },
  });
}

function closeDiv(html, start) {
  const re = /<\/?div\b[^>]*>/gi;
  re.lastIndex = start;
  let depth = 0;
  let match;
  while ((match = re.exec(html))) {
    if (match[0].charAt(1) === "/") depth -= 1;
    else depth += 1;
    if (depth === 0) return re.lastIndex;
  }
  return -1;
}

function visibleText(html) {
  return html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function snapCutOutsideTag(html, pos, start, end) {
  let cut = Math.max(start, Math.min(pos, end));
  const prevOpen = html.lastIndexOf("<", cut - 1);
  const prevClose = html.lastIndexOf(">", cut - 1);
  if (prevOpen > prevClose) {
    // Landed inside a tag — jump to after ">" or before "<".
    const gt = html.indexOf(">", prevOpen);
    cut = gt >= 0 && gt + 1 <= end ? gt + 1 : prevOpen;
  }
  return Math.max(start, Math.min(cut, end));
}

function cutAtRatio(html, start, end, ratio) {
  const region = html.slice(start, end);
  const total = visibleText(region).length;
  if (total < 80) return end;
  const target = Math.max(40, Math.ceil(total * ratio));
  let seen = 0;
  let i = 0;
  let lastBoundary = -1;
  while (i < region.length && seen < target) {
    if (region.charAt(i) === "<") {
      const close = region.indexOf(">", i);
      if (close < 0) break;
      const tag = region.slice(i, close + 1).toLowerCase();
      if (/^<\/(p|h[1-6]|li|blockquote|section|div|ul|ol)\b/.test(tag)) lastBoundary = start + close + 1;
      i = close + 1;
      continue;
    }
    const next = region.indexOf("<", i);
    const chunk = region.slice(i, next < 0 ? region.length : next);
    const text = chunk.replace(/\s+/g, " ");
    seen += text.trim() ? text.replace(/^\s+/, "").length : 0;
    i = next < 0 ? region.length : next;
    if (seen >= target && lastBoundary > start) return lastBoundary;
  }
  if (lastBoundary > start) return lastBoundary;
  const rough = start + Math.min(region.length, Math.ceil(region.length * ratio));
  return snapCutOutsideTag(html, rough, start, end);
}

function articleRubrika(slug, locale) {
  const s = String(slug || "").toLowerCase();
  const cs = locale !== "en";
  if (/spanek|sleep|apnoe|chrap/.test(s)) return cs ? "Spánek" : "Sleep";
  if (/pohyb|movement|chuze|sila|yoga|pad|senior|fall/.test(s)) return cs ? "Pohyb" : "Movement";
  if (/jidlo|vyziva|food|nutrition|talir|glp|who|mediterranean|stredomor/.test(s))
    return cs ? "Výživa a Štíhlý talíř" : "Nutrition and the slim plate";
  if (/starnuti|aging/.test(s)) return cs ? "Stárnutí" : "Aging";
  if (/prevence|prevention|wearable|biohack/.test(s)) return cs ? "Prevence" : "Prevention";
  if (/rozhovor|interview|infarkt/.test(s)) return cs ? "Rozhovory" : "Interviews";
  if (/novinky|cdc|aktual/.test(s)) return cs ? "Aktuality" : "News";
  return cs ? "Magazín" : "Magazine";
}

function articleCoverForSlug(slug) {
  const s = String(slug || "").toLowerCase();
  if (/spanek|sleep|apnoe|chrap|stres/.test(s)) return "/assets/covers/sleep.webp";
  if (/pohyb|movement|chuze|sila|yoga|pad|senior|fall/.test(s)) return "/assets/covers/movement.webp";
  if (/jidlo|vyziva|food|nutrition|talir|glp|stredomor|mediterranean/.test(s)) return "/assets/covers/food.webp";
  if (/prevence|wearable|biohack|vitals/.test(s)) return "/assets/covers/vitals.webp";
  if (/rozhovor|infarkt|clinical/.test(s)) return "/assets/covers/clinical.webp";
  if (/starnuti|aging|senior/.test(s)) return "/assets/covers/seniors.webp";
  return "/assets/covers/calm.webp";
}

function freeIntroParagraphs(title, rubrika, locale) {
  const cs = locale !== "en";
  const t = String(title || "").trim() || (cs ? "Tento článek" : "This article");
  if (cs) {
    if (/Výživa/i.test(rubrika)) {
      return [
        `${t} nezačíná „superfood“ z e-shopu, ale talířem, který zvládnete ve všední den bez extremů.`,
        "Problém české kuchyně často není samotná energie, ale chybějící bílkovina, vláknina a rytmus jídel. Základní fakta z veřejného zdraví jsou střízlivá: zelenina, luštěniny, ryby nebo libové maso a méně ultra-zpracovaných svačin.",
        "Níže je praktický protokol — porce, nákupní checklist a příklady na týden. Úvod zůstává zdarma; kroky a Talíř otevře PRO.",
      ];
    }
    if (rubrika === "Spánek") {
      return [
        `${t}: spánek je první páka zdravých let — před doplňky i před složitými protokoly.`,
        "Problém bývá jednoduchý: pozdní světlo, nepravidelný režim a chrápání, které už není „jen hluk“. Základní fakta: sedm hodin, tma, stálý čas vstávání.",
        "Praktická část níže ukáže checklist večera a kdy už patříte k lékaři. Úvod je zdarma; celý protokol odemyká PRO.",
      ];
    }
    if (rubrika === "Pohyb") {
      return [
        `${t} — pohyb nemusí znamenat posilovnu. Stačí pravidelnost, kterou udržíte i v práci a na cestách.`,
        "Problém je spíš sedavý den než chybějící motivace. Základní fakta WHO: 150–300 minut střední zátěže a síla alespoň dvakrát týdně.",
        "Níže je krokový protokol (chůze, most, rovnováha). Úvod zdarma; celý plán a Talíř v PRO.",
      ];
    }
    return [
      `${t} shrnuje, co z veřejného zdraví opravdu posouvá zdravé roky — bez zázraků a bez paniky.`,
      "Nejdřív problém a základní fakta v běžné řeči. Teprve potom praktické kroky, které jdou zopakovat zítra ráno.",
      "Úvod zůstává otevřený. Celý protokol, checklist a Talíř odemyká ViaLongeVita PRO.",
    ];
  }
  if (/Nutrition/i.test(rubrika)) {
    return [
      `${t} does not start with a trendy supplement — it starts with a plate you can cook on a weekday.`,
      "The usual problem is not calories alone, but missing protein, fiber, and a steady meal rhythm. The basic facts are plain: vegetables, legumes, fish or lean meat, fewer ultra-processed snacks.",
      "Below is the practical protocol — portions, a shopping checklist, and weekly examples. The opening stays free; steps and the Plate unlock with PRO.",
    ];
  }
  return [
    `${t} keeps the longevity signal simple: what actually moves healthspan, without hype.`,
    "First the problem and basic facts in plain language. Then the practical steps you can repeat tomorrow morning.",
    "The opening stays free. The full protocol, checklist, and Plate unlock with ViaLongeVita PRO.",
  ];
}

function readingTimeLabel(paras, locale) {
  const words = paras.join(" ").split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(6, Math.min(14, Math.round(words / 40) + 5));
  return locale === "en" ? `${minutes} min read` : `${minutes} min čtení`;
}

function relatedArticlesForRubrika(rubrika, locale, currentSlug) {
  const cs = locale !== "en";
  // EN related must use shells that exist under /_vlv/en (CS slugs 404 → slow magazine fallback).
  const pool = cs
    ? [
        {
          items: [
            {
              slug: "verejnost-zivotni-styl-2026-09-03-cs-vyziva-stredomorsky-talir",
              title: "Středomořský talíř v české kuchyni",
            },
            {
              slug: "vlv-jidlo-data-pro-zdravi-who-nastroj",
              title: "Data o jídle pro zdraví (WHO)",
            },
            {
              slug: "verejnost-zivotni-styl-2026-09-03-cs-glp1-odmena-alkohol",
              title: "GLP-1, odměna a alkohol",
            },
          ],
        },
        {
          items: [
            {
              slug: "verejnost-zivotni-styl-2026-09-03-cs-spanek-rezim-hygiena",
              title: "Spánek: režim a hygiena",
            },
            {
              slug: "verejnost-zivotni-styl-2026-09-03-cs-spanek-chrapani-smeny",
              title: "Chrápání a směny",
            },
            {
              slug: "vlv-spanek-nocni-astma-nove-moznosti-ale-zadne-zazraky",
              title: "Noční astma: nové možnosti",
            },
          ],
        },
        {
          items: [
            {
              slug: "verejnost-zivotni-styl-2026-09-03-cs-pohyb-chuze-sila",
              title: "Chůze a síla",
            },
            {
              slug: "verejnost-zivotni-styl-2026-09-03-cs-pohyb-sila-rovnovaha-seniori",
              title: "Síla a rovnováha u seniorů",
            },
            {
              slug: "verejnost-prevence-2026-09-10-pad-neni-nevyhnutelny-jak-si-seniori-v-cesku-udrzi-silu-a-rovnovahu",
              title: "Pád není nevyhnutelný",
            },
          ],
        },
      ]
    : [
        {
          items: [
            {
              slug: "verejnost-zivotni-styl-2026-09-03-en-glp1-reward-alcohol",
              title: "GLP-1, reward, and alcohol",
            },
            {
              slug: "verejnost-zivotni-styl-2026-09-03-en-glp1-weight-pcp",
              title: "GLP-1 and talking with your doctor",
            },
            {
              slug: "verejnost-dlouhovekost-2026-09-03-en-healthspan-sleep-us",
              title: "Healthspan: sleep first",
            },
          ],
        },
        {
          items: [
            {
              slug: "verejnost-dlouhovekost-2026-09-03-en-healthspan-sleep-us",
              title: "Healthspan: sleep first",
            },
            {
              slug: "verejnost-prevence-2026-09-03-en-wearables-biohacking-us",
              title: "Wearables without the hype",
            },
            {
              slug: "verejnost-zivotni-styl-2026-09-03-en-yoga-mobility-us",
              title: "Yoga and mobility",
            },
          ],
        },
        {
          items: [
            {
              slug: "verejnost-zivotni-styl-2026-09-03-en-movement-strength-us",
              title: "Walking and strength",
            },
            {
              slug: "verejnost-zivotni-styl-2026-09-03-en-yoga-mobility-us",
              title: "Yoga and mobility",
            },
            {
              slug: "verejnost-novinky-2026-09-03-en-cdc-fall-prevention",
              title: "Fall prevention that holds",
            },
          ],
        },
      ];
  const key = /výživa|nutrition|jidlo|food|talíř|plate/i.test(rubrika)
    ? 0
    : /spánek|sleep/i.test(rubrika)
      ? 1
      : /pohyb|movement/i.test(rubrika)
        ? 2
        : 0;
  const items = pool[key].items.filter((it) => it.slug !== currentSlug).slice(0, 3);
  const lang = cs ? "cs" : "en";
  const links = items
    .map(
      (it) =>
        `<li style="margin:.45rem 0"><a href="/${lang}/article/${it.slug}" style="color:#1c140c">${escHtml(it.title)}</a> <span style="display:inline-block;margin-left:.35rem;padding:.15rem .4rem;background:#1c140c;color:#fbf7ef;font:700 .65rem/1 system-ui,sans-serif">+ PRO Protokol</span></li>`
    )
    .join("");
  return `<section data-vlv-related="1" style="margin:1.75rem 0 0;padding:1.1rem 1rem;border:1px solid #d9cbb6;background:#fffdf8">
<h2 style="margin:0;font:1.15rem/1.3 Georgia,serif">${cs ? "Dále k tomuto tématu z redakce" : "More on this topic from the desk"}</h2>
<ul style="margin:.75rem 0 0;padding-left:1.1rem;font:1rem/1.45 Georgia,serif">${links}</ul>
</section>`;
}

/** Rebuild locked article main: cover, meta, free intros, fade, PRO paywall, plate card. */
function enrichLockedArticleShell(html, path, locale, env) {
  const cs = locale !== "en";
  const slug = articleSlug(path) || "";
  const titleMatch = String(html || "").match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const title = String(titleMatch?.[1] || "")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim() || (cs ? "Článek ViaLongeVita" : "ViaLongeVita article");
  const rubrika = articleRubrika(slug, locale);
  const cover = assetV(articleCoverForSlug(slug));
  const paras = freeIntroParagraphs(title, rubrika, locale);
  const read = readingTimeLabel(paras, locale);
  const diary = diaryUrl(env);
  const plate = diaryCtaHtml(locale, diary);
  const fade = `<div class="vlv-paywall-fade" aria-hidden="true"></div>`;
  const summaryTitle = cs ? "Klíčové shrnutí" : "Key takeaways";
  const scienceTitle = cs ? "Vědecký kontext" : "Scientific context";
  const scienceNote = cs
    ? "Opíráme se o veřejné zdroje (PubMed, WHO, NZIP) a ověřenou redakční praxi — bez zázračných slibů."
    : "We lean on public sources (PubMed, WHO, NZIP) and verified desk practice — no miracle claims.";
  const free = `<div class="vlv-article-free">
<h2 style="margin:0 0 .65rem;font:1.2rem/1.3 Georgia,serif">${summaryTitle}</h2>
<ul style="margin:0 0 1.25rem;padding-left:1.15rem;font:1.05rem/1.55 Georgia,serif;color:#1c140c">${paras
    .map((p) => `<li style="margin:.4rem 0">${escHtml(p)}</li>`)
    .join("")}</ul>
<h2 style="margin:0 0 .55rem;font:1.2rem/1.3 Georgia,serif">${scienceTitle}</h2>
<p style="margin:0 0 1rem;font:1.02rem/1.55 Georgia,serif;color:#3d3226">${scienceNote}</p>
</div>`;
  const related = relatedArticlesForRubrika(rubrika, locale, slug);
  const calcBox = `<aside data-vlv-article-calc="1" style="margin:1.35rem 0;padding:1.05rem 1rem;border:1px solid #d9cbb6;background:#fffdf8">
<p style="margin:0;font:1.05rem/1.45 Georgia,serif;color:#1c140c">${
    cs
      ? "Kolik bílkovin a energie potřebuje vaše tělo po 40. roce? Spočítejte si to za 30 sekund (zdarma)."
      : "How much protein and energy does your body need after 40? Calculate it in 30 seconds (free)."
  }</p>
<p style="margin:.7rem 0 0"><a href="/${locale === "en" ? "en" : "cs"}/predplatne#talir-demo" style="display:inline-block;background:#1c140c;color:#fbf7ef;text-decoration:none;padding:.7rem 1rem;font:700 .9rem/1.2 system-ui,sans-serif">${
    cs ? "Spočítat můj plán zdarma →" : "Calculate my plan free →"
  }</a></p>
</aside>`;
  const endCta = cs
    ? `<aside class="vlv-art-cta" data-vlv-art-cta="1" style="margin:1.5rem 0;padding:1.05rem 1rem;border:1px solid #d9cbb6;background:#fffdf8">
<p style="margin:0 0 .55rem;font:1.05rem/1.45 Georgia,serif"><strong>Bezplatný výpočet Štíhlého talíře</strong> nebo domácí pohybové protokoly.</p>
<p style="margin:0"><a href="/cs/predplatne#talir-demo">Spočítat můj talíř →</a> · <a href="/cs/vialongevita/protokoly">${VLV_PROTO_NAV_CS} →</a> · <a href="/cs/predplatne">14 dní PRO za 49 Kč →</a></p>
</aside>
<aside class="vlv-art-method" data-vlv-art-method="1" style="margin:1.25rem 0 0;padding:1.05rem 1rem;border:1px solid rgba(176,141,62,.35);background:#fbf7ef">
<h2 style="margin:0 0 .45rem;font:1.15rem/1.3 Georgia,serif">Metodika a ověřené zdroje</h2>
<p style="margin:0;font:.95rem/1.5 Georgia,serif;color:#3d3226">Opíráme se o PubMed, WHO a NZIP. Vydává ViaLongeVita · vialongevita.com.</p>
</aside>`
    : `<aside class="vlv-art-cta" data-vlv-art-cta="1" style="margin:1.5rem 0;padding:1.05rem 1rem;border:1px solid #d9cbb6;background:#fffdf8">
<p style="margin:0 0 .55rem;font:1.05rem/1.45 Georgia,serif"><strong>Free Slim Plate calculation</strong> or home movement protocols.</p>
<p style="margin:0"><a href="/en/predplatne#talir-demo">Calculate my plate →</a> · <a href="/en/vialongevita/protokoly">${VLV_PROTO_NAV_EN} →</a> · <a href="/en/predplatne">14-day PRO for 49 CZK →</a></p>
</aside>
<aside class="vlv-art-method" data-vlv-art-method="1" style="margin:1.25rem 0 0;padding:1.05rem 1rem;border:1px solid rgba(176,141,62,.35);background:#fbf7ef">
<h2 style="margin:0 0 .45rem;font:1.15rem/1.3 Georgia,serif">Method and verified sources</h2>
<p style="margin:0;font:.95rem/1.5 Georgia,serif;color:#3d3226">We lean on PubMed, WHO and NZIP. Published by ViaLongeVita · vialongevita.com.</p>
</aside>`;
  const main = `<main class="vlv-article-main article-reading-page">
<p class="vlv-kicker">ViaLongeVita <span style="display:inline-block;margin-left:.35rem;padding:.2rem .45rem;background:#1c140c;color:#fbf7ef;font:700 .68rem/1 system-ui,sans-serif;letter-spacing:.04em">+ PRO Protokol</span></p>
<h1>${escHtml(title)}</h1>
<p class="vlv-article-meta"><span>${escHtml(rubrika)}</span><span>${escHtml(read)}</span></p>
<div class="vlv-article-hero"><img src="${cover}" alt="" width="960" height="540" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${assetV("/assets/covers/plate.webp")}'"/></div>
${free}
${calcBox}
${plate}
${fade}
${continueBox(path, locale, env)}
${endCta}
${related}
${clinicPartnerBoxHtml(locale)}
</main>`;
  let out = String(html || "");
  out = out.replace(/posílení svalů\.\s*zlepšení stability/gi, "posílení svalů, zlepšení stability");
  if (/<main\b[\s\S]*?<\/main>/i.test(out)) {
    return out.replace(/<main\b[\s\S]*?<\/main>/i, main);
  }
  const footer = out.search(/<footer\b/i);
  if (footer > 0) return `${out.slice(0, footer)}${main}${out.slice(footer)}`;
  return `${out}${main}`;
}

/** Replace thin static continue aside / rebuild locked article reading layout. */
function upgradeArticleShellPaywall(html, path, locale, env) {
  return enrichLockedArticleShell(html, path, locale, env);
}

function continueBox(path, locale, env) {
  const cs = locale !== "en";
  const year = `/api/vlv/checkout?interval=year&locale=${locale}&next=${encodeURIComponent(path)}`;
  const month = `/api/vlv/checkout?interval=month&locale=${locale}&next=${encodeURIComponent(path)}`;
  const login = `/${locale}/prihlaseni?next=${encodeURIComponent(path)}`;
  const plate = diaryProductName(locale);
  return `<section id="pokracovat" style="margin:0 0 1.5rem;padding:1.45rem 1.25rem;background:#fbf7ef;border:1px solid #d9cbb6;border-top:3px solid #1c140c;color:#1c140c">
<p style="margin:0;font:700 11px/1.4 system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#8a6a2f">ViaLongeVita PRO</p>
<h2 style="margin:.5rem 0 0;font:1.55rem/1.25 Georgia,serif">${
    cs
      ? "Odemkněte celý protokol a svůj Talíř"
      : "Unlock the full protocol and your Plate"
  }</h2>
<ul style="margin:1rem 0 0;padding-left:1.15rem;font:1.02rem/1.5 Georgia,serif;color:#3d3226">
<li>${cs ? "Kompletní krokový protokol článku" : "The article’s complete step-by-step protocol"}</li>
<li>${
    cs
      ? `${plate} s českými jídly, bílkovinou, vlákninou a energií`
      : `${plate} with everyday meals, protein, fiber, and energy`
  }</li>
<li>${
    cs
      ? "Všechny protokoly pro spánek, sílu a zdravé stárnutí"
      : "All protocols for sleep, strength, and healthy aging"
  }</li>
</ul>
<p style="margin:1.15rem 0 0"><a href="${year}" style="display:inline-block;background:#1c140c;color:#fbf7ef;text-decoration:none;padding:.95rem 1.2rem;font:700 .95rem/1.2 system-ui,sans-serif">${tripwireCtaLabel(
    cs
  )}</a></p>
<p style="margin:.85rem 0 0;font:.88rem/1.45 system-ui,sans-serif;color:#5c4d3a">${tripwireTrustLine(cs)} ${
    cs ? "Poté 1 490 Kč/rok nebo 249 Kč/měsíc." : "Then 1,490 CZK/year or 249 CZK/month."
  }</p>
<p style="margin:.55rem 0 0;font:.85rem/1.4 system-ui,sans-serif"><a href="${month}" style="color:#1c140c">${
    cs ? "Nebo měsíční tarif po 14 dnech" : "Or the monthly plan after 14 days"
  }</a></p>
<p style="margin:.75rem 0 0;font:.92rem/1.4 Georgia,serif"><a href="${login}" style="color:#1c140c">${
    cs ? "Už mám PRO — přihlásit se" : "I already have PRO — sign in"
  }</a></p>
</section>`;
}

function thanksBox(locale, kind) {
  const cs = locale !== "en";
  const msg =
    kind === "article"
      ? cs
        ? "Platba je v pořádku. Tento článek je odemčený na vašem účtu — po přihlášení i na jiném zařízení (max. 2 najednou)."
        : "Payment confirmed. This article is unlocked on your account — after sign-in, on other devices too (max 2 at once)."
      : cs
        ? "Platba je v pořádku. Předplatné je na vašem e-mailu. Po přihlášení čtete celé články z libovolného zařízení (max. 2 najednou)."
        : "Payment confirmed. The subscription is on your e-mail. After sign-in, full articles open on any device (max 2 at once).";
  return `<p role="status" style="margin:0 0 1rem;padding:.75rem 1rem;background:#f3ecdf;border-left:3px solid #8a6a2f;font:1rem/1.45 Georgia,serif">${msg} <a href="/${locale}/odhlasit" style="color:#1c140c">${cs ? "Odhlásit" : "Sign out"}</a></p>`;
}

function findProseBlocks(html) {
  const blocks = [];
  let search = 0;
  while (true) {
    const marker = html.indexOf("article-prose", search);
    if (marker < 0) break;
    const start = html.lastIndexOf("<div", marker);
    const end = closeDiv(html, start);
    if (start < 0 || end < 0) break;
    blocks.push({ start, end });
    search = end;
  }
  return blocks;
}

function stripLockedChrome(html) {
  return html.replace(/<div class="article-audio-bar[\s\S]*?<\/div>/i, "");
}

/** Prefer cutting before practical sections; else ~FREE_RATIO of prose. */
function cutAtPracticalOrRatio(html, start, end, ratio) {
  const region = html.slice(start, end);
  const markers =
    /<(?:h[2-4]|p|strong|li)\b[^>]*>[^<]{0,120}?(protokol|praktick|dávkov|davkov|checklist|jídelníček|jidelnicek|kroky|krok\s*[1-9]|meal\s*plan|dosing|protocol\s*steps?|how\s+to\s+apply|praktický\s+postup)/i;
  const m = markers.exec(region);
  if (m && m.index > 80) {
    const at = start + m.index;
    return snapCutOutsideTag(html, at, start, end);
  }
  return cutAtRatio(html, start, end, ratio);
}

function lockArticle(html, path, locale, env) {
  const blocks = findProseBlocks(html);
  if (!blocks.length) {
    // No prose marker — still gate: show chrome + paywall, hide the rest of <main> when possible.
    const main = html.search(/<main\b/i);
    const footerFallback = html.search(/<footer\b/i);
    if (main < 0) return html + continueBox(path, locale, env);
    const mainStart = html.indexOf(">", main) + 1;
    const cutAt = footerFallback > mainStart ? footerFallback : Math.min(html.length, mainStart + 1200);
    const head = stripLockedChrome(html.slice(0, cutAt));
    const tail = footerFallback > 0 ? html.slice(footerFallback) : "</main></body></html>";
    return `${head}${continueBox(path, locale, env)}${tail}`;
  }
  const start = blocks[0].start;
  const bodyEnd = blocks[blocks.length - 1].end;
  const footer = html.indexOf("<footer", bodyEnd);
  const cut = cutAtPracticalOrRatio(html, start, bodyEnd, FREE_RATIO);
  if (cut <= start) return html;
  const head = stripLockedChrome(html.slice(0, cut));
  const fade =
    '<div aria-hidden="true" style="height:2.5rem;margin:-2.5rem 0 0;background:linear-gradient(to bottom, rgba(246,241,231,0), #f6f1e7);pointer-events:none"></div>';
  // Without <footer>, do not return the full article unlocked — append paywall and drop the rest of prose.
  const tail = footer >= 0 ? html.slice(footer) : "</div></article></main></body></html>";
  return head + fade + continueBox(path, locale, env) + tail;
}

function injectTalirDemo(html, locale, env) {
  let out = String(html || "");
  const demo = talirDemoHtml(locale, env);
  if (/id=["']talir-demo["']/.test(out)) {
    return out.replace(/<section\b[^>]*\bid=["']talir-demo["'][^>]*>[\s\S]*?<\/section>/i, demo);
  }
  if (/id="predplatne-magazinu"/i.test(out)) {
    return out.replace(/(<section[^>]*id="predplatne-magazinu"[^>]*>)/i, `${demo}$1`);
  }
  if (/<\/main>/i.test(out)) return out.replace(/<\/main>/i, `${demo}</main>`);
  return out + demo;
}

function rewriteVisibleCopy(text) {
  return String(text || "")
    .replaceAll("\u00a0", " ")
    .replaceAll("ViaLongeVita Flow", "ViaLongeVita")
    .replaceAll("vialongevita flow", "ViaLongeVita")
    .replaceAll("MediFlow", "ViaLongeVita")
    .replaceAll("OrdiZapis", "ViaLongeVita")
    .replaceAll("MeDiprep", "ViaLongeVita")
    .replaceAll("MeDipacient", "ViaLongeVita")
    .replaceAll("MedScope Academy", "ViaLongeVita")
    .replaceAll("MedScopeGlobal", "ViaLongeVita")
    .replaceAll("MedScope Global", "ViaLongeVita")
    .replaceAll("medscopeglobal.com", "vialongevita.com")
    .replaceAll("info@medscopeglobal.com", "info@vialongevita.com")
    .replaceAll("Student LF", "ViaLongeVita")
    .replaceAll("Lékař v praxi", "ViaLongeVita")
    .replaceAll("Redakce 25 Kč", "ViaLongeVita PRO 49 Kč")
    .replaceAll("89 Kč", "249 Kč")
    .replaceAll("Časopis", "Magazín")
    .replaceAll("Hledat v časopise", "Hledat v magazínu")
    .replaceAll("Zpět na časopis", "Zpět na magazín")
    .replaceAll("Jídelní deník", "Štíhlý talíř")
    .replaceAll("Food diary", "Slim plate")
    .replaceAll("Můj talíř", "Štíhlý talíř")
    .replaceAll("My plate", "Slim plate")
    .replaceAll("Magazín Redakce od 25 Kč.", "ViaLongeVita PRO: 14 dní za 49 Kč, pak 249 Kč / měsíc nebo 1 490 Kč / rok.")
    .replaceAll("Články tohoto čísla jsou ke čtení hned.", "Úvod, problém a základní fakta jsou zdarma. Praktickou část a Talíř odemyká ViaLongeVita PRO.")
    .replaceAll("Úvod, problém a základní fakta jsou zdarma. Praktickou část odemyká PRO.", "Úvod, problém a základní fakta jsou zdarma. Praktickou část a Talíř odemyká PRO.")
    .replaceAll("Úvod, problém a základní fakta jsou zdarma. Praktickou část a Talíř dlouhověkosti odemyká ViaLongeVita PRO.", "Úvod, problém a základní fakta jsou zdarma. Praktickou část a Talíř odemyká ViaLongeVita PRO.")
    .replaceAll("Úvod, problém a základní fakta jsou zdarma. Praktickou část a Talíř dlouhověkosti odemyká PRO.", "Úvod, problém a základní fakta jsou zdarma. Praktickou část a Talíř odemyká PRO.")
    .replaceAll("Články v čísle zůstávají otevřené.", "Úvod zůstává zdarma. Praktický protokol, dávkování a checklist jsou v PRO.")
    .replaceAll("Předplatné otevírá protokol a deník.", "ViaLongeVita PRO odemyká praktické části článků, protokoly a Talíř. 14 dní za 49 Kč, pak 249 Kč / měsíc nebo 1 490 Kč / rok.")
    .replaceAll("ViaLongeVita PRO odemyká praktické části článků, protokoly a jídelní deník.", "ViaLongeVita PRO odemyká praktické části článků, protokoly a Talíř.")
    .replaceAll("ViaLongeVita PRO odemyká praktické části článků, protokoly a Talíř dlouhověkosti.", "ViaLongeVita PRO odemyká praktické části článků, protokoly a Talíř.")
    .replaceAll("Talíř dlouhověkosti", "Talíř")
    .replaceAll("Longevity Plate", "Plate")
    .replaceAll("Cena je 25 Kč měsíčně nebo 250 Kč ročně. Zrušit jde kdykoli.", "ViaLongeVita PRO: 14 dní za 49 Kč, pak 249 Kč měsíčně nebo 1 490 Kč ročně (ušetříte 50 %). Zrušit jde v zákaznickém portálu před koncem 14 dnů i později.")
    .replaceAll("Cena je 25 Kč měsíčně nebo 250 Kč ročně. Zrušit jde kdykoli. Úhrada se řídí obchodními podmínkami.", "ViaLongeVita PRO: 14 dní za 49 Kč, pak 249 Kč měsíčně nebo 1 490 Kč ročně (ušetříte 50 %). Zrušit jde v zákaznickém portálu před koncem 14 dnů i později. Úhrada se řídí obchodními podmínkami.")
    .replaceAll("Stories in this issue are free to read.", "Intro, problem, and basic facts stay free. Practical sections and the Plate unlock with ViaLongeVita PRO.")
    .replaceAll("Intro, problem, and basic facts stay free. Practical sections unlock with PRO.", "Intro, problem, and basic facts stay free. Practical sections and the Plate unlock with PRO.")
    .replaceAll("Intro, problem, and basic facts stay free. Practical sections and the Longevity Plate unlock with ViaLongeVita PRO.", "Intro, problem, and basic facts stay free. Practical sections and the Plate unlock with ViaLongeVita PRO.")
    .replaceAll("Intro, problem, and basic facts stay free. Practical sections and the Longevity Plate unlock with PRO.", "Intro, problem, and basic facts stay free. Practical sections and the Plate unlock with PRO.")
    .replaceAll("Stories in the issue stay open.", "The opening stays free. Step protocol, dosing, and checklist are in PRO.")
    .replaceAll("The subscription opens the protocol and the journal.", "ViaLongeVita PRO unlocks practical sections, protocols, and the Plate. 14 days for 49 CZK, then 249 CZK / month or 1,490 CZK / year.")
    .replaceAll("ViaLongeVita PRO unlocks practical sections, protocols, and the food diary.", "ViaLongeVita PRO unlocks practical sections, protocols, and the Plate.")
    .replaceAll("ViaLongeVita PRO unlocks practical sections, protocols, and the Longevity Plate.", "ViaLongeVita PRO unlocks practical sections, protocols, and the Plate.")
    .replaceAll("The price is US$1 a month or US$10 a year. Cancel any time.", "ViaLongeVita PRO: 14 days for 49 CZK, then 249 CZK / month or 1,490 CZK / year (save 50%). Cancel in the customer portal before the 14 days end, or later.")
    .replaceAll("The price is US$1 a month or US$10 a year. Cancel any time. Payment follows the publisher’s terms.", "ViaLongeVita PRO: 14 days for 49 CZK, then 249 CZK / month or 1,490 CZK / year (save 50%). Cancel in the customer portal before the 14 days end, or later. Payment follows the publisher’s terms.")
    .replaceAll("posílení svalů. zlepšení stability", "posílení svalů, zlepšení stability")
    .replaceAll("posílení svalů.zlepšení stability", "posílení svalů, zlepšení stability")
    .replaceAll("posílení svalů. zlepšení", "posílení svalů, zlepšení")
    .replaceAll("strengthening muscles. improving stability", "strengthening muscles, improving stability")
    .replaceAll("strengthening muscles.improving stability", "strengthening muscles, improving stability")
    .replaceAll("muscle strength. improving balance", "muscle strength, improving balance")
    // Mojibake → correct Czech street from lib/config/legal-entity.ts
    .replace(/T\?\?e\?\?\?\?ov\?\?/g, "Třešňová")
    .replace(/TÅ™eÅ¡ÅˆovÃ¡/g, "Třešňová")
    .replace(/TÅeÅ¡ÅovÃ¡/g, "Třešňová")
    .replace(/Etiqueta/g, "Etiketa");
}

function rewriteStalePricingEverywhere(html) {
  // JSON-LD / offer copy lives in <script> and is skipped by honestCopy's text pass.
  // Only exact legacy tripwire strings — safe for scripts and visible HTML.
  return String(html || "")
    .replaceAll(
      "ViaLongeVita 14 dní zdarma. ViaLongeVita PRO: 3 dny zdarma, pak 199 Kč / měsíc nebo 1 490 Kč / rok.",
      "Magazín ViaLongeVita je zdarma. ViaLongeVita PRO: 14 dní za 49 Kč, pak 1 490 Kč / rok nebo 249 Kč / měsíc."
    )
    .replaceAll(
      "ViaLongeVita PRO: 3 dny zdarma, pak 199 Kč měsíčně nebo 1 490 Kč ročně (ušetříte skoro 900 Kč).",
      "ViaLongeVita PRO: 14 dní za 49 Kč, pak 249 Kč měsíčně nebo 1 490 Kč ročně (ušetříte 50 %)."
    )
    .replaceAll(
      "OrdiZapis 14 dní zdarma. ViaLongeVita PRO: 3 dny zdarma, pak 199 Kč / měsíc nebo 1 490 Kč / rok.",
      "Magazín ViaLongeVita je zdarma. ViaLongeVita PRO: 14 dní za 49 Kč, pak 1 490 Kč / rok nebo 249 Kč / měsíc."
    )
    .replaceAll(
      "ViaLongeVita 14 days free. Editorial from 25 CZK.",
      "The ViaLongeVita magazine is free. ViaLongeVita PRO: 14 days for 49 CZK, then 1,490 CZK / year or 249 CZK / month."
    )
    .replaceAll(
      "ViaLongeVita PRO: 3 days free, then 199 CZK / month or 1,490 CZK / year (save almost 900 CZK).",
      "ViaLongeVita PRO: 14 days for 49 CZK, then 249 CZK / month or 1,490 CZK / year (save 50%)."
    )
    .replaceAll(
      "OrdiZapis 14 days free. Editorial from 25 CZK.",
      "The ViaLongeVita magazine is free. ViaLongeVita PRO: 14 days for 49 CZK, then 1,490 CZK / year or 249 CZK / month."
    );
}

function honestCopy(html) {
  // Never rewrite <script> / RSC flight. Changing those bytes makes the client
  // throw enqueueModel on null and Next replaces the page with "Application error".
  const visible = String(html || "").replace(/(<script\b[^>]*>[\s\S]*?<\/script>)|([^<]+)/gi, (full, script, text) => {
    if (script) return script;
    return rewriteVisibleCopy(text);
  });
  return rewriteStalePricingEverywhere(visible);
}

function visitorOpsLeak(html) {
  return /davidzeg|agent\s+worker\s+start|cloudflared|trycloudflare|\bngrok\b|127\.0\.0\.1|\blocalhost(?::\d+)?\b|application error|vlv-static:/i.test(
    String(html || "")
  );
}

async function fromMagazine(request, env, accessMode, timeoutMs = 1200) {
  if (!env.MAGAZINE) return null;
  try {
    const headers = new Headers(request.headers);
    if (accessMode === "open" || accessMode === "lock") {
      headers.set("x-vlv-access", accessMode);
    }
    const pending = env.MAGAZINE.fetch(new Request(request.url, { method: request.method || "GET", headers })).catch(() => null);
    const waitMs = Number.isFinite(timeoutMs) ? timeoutMs : 1200;
    const timeout = new Promise((resolve) => setTimeout(() => resolve(null), waitMs));
    const res = await Promise.race([pending, timeout]);
    if (!res) return null;
    const type = res.headers.get("content-type") || "";
    if (type.includes("text/html")) {
      const html = await res.text();
      if (visitorOpsLeak(html)) return null;
      const headersOut = new Headers(res.headers);
      headersOut.delete("content-length");
      return new Response(html, { status: res.status, headers: headersOut });
    }
    return res;
  } catch {
    return null;
  }
}

/** Forward unmatched /api/* to the magazine worker, including POST bodies. */
async function fromMagazineApi(request, env) {
  if (!env.MAGAZINE) return null;
  try {
    return await env.MAGAZINE.fetch(request);
  } catch {
    return null;
  }
}

async function magazineApiOrNotFound(request, env) {
  const upstream = await fromMagazineApi(request, env);
  if (!upstream) return apiNotFoundResponse();
  if (upstream.status === 404) return apiNotFoundResponse();
  const type = upstream.headers.get("content-type") || "";
  if (/text\/html/i.test(type)) {
    const html = await upstream.clone().text();
    if (looksLikeLegacyNotFound(html)) return apiNotFoundResponse();
  }
  return upstream;
}

function isLegalPath(pathname) {
  const path = String(pathname || "").replace(/\/$/, "") || "/";
  return path === "/cs/privacy" || path === "/en/privacy" || path === "/cs/terms" || path === "/en/terms";
}

/** Registered office from lib/config/legal-entity.ts (ARES IČO 06024963). */
const VLV_LEGAL_SEAT = "Třešňová 1046, Poruba, 73514 Orlová, Česká republika";
const VLV_LEGAL_FIRM = "Al Synaptica Research Institute s.r.o.";
const VLV_LEGAL_ICO = "06024963";
const VLV_PRO_PRICE_CS = "14 dní za 49 Kč, pak 1 490 Kč za rok nebo 249 Kč za měsíc";
const VLV_PRO_PRICE_EN = "14 days for 49 CZK, then 1,490 CZK per year or 249 CZK per month";

/** Legal pages are server HTML. Next hydration on this host replaces them with "Application error". */
function calmLegalHtml(html, locale = "cs") {
  const SEAT = VLV_LEGAL_SEAT;
  const cs = locale !== "en";
  let out = String(html || "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<link\b[^>]*\bas=["']script["'][^>]*>/gi, "");
  // Fix mojibake / literal ? corruption; firma+IČO stay (allowed only on terms/privacy).
  out = out.replace(/T\?\?e\?\?\?\?ov\?\?/g, "Třešňová");
  out = out.replace(/TÅ™eÅ¡ÅˆovÃ¡/g, "Třešňová");
  out = out.replace(/TÅeÅ¡ÅovÃ¡/g, "Třešňová");
  out = out.replace(/Orlov\?\?/g, "Orlová");
  out = out.replace(/\?\?esk\?\?\s*republika/gi, "Česká republika");
  out = out.replace(/Ceska republika/gi, "Česká republika");
  out = out.replace(/Orlova(?![áa])/g, "Orlová");
  // Full seat line when MagAZINE garbled part of it (Třešňová kept, Orlová/ČR broken).
  out = out.replace(
    /Třešňová\s*1046[^<]{0,80}(?:Orlov\?\?|Orlová|\?\?)[^<]{0,60}(?:republika|republika)/gi,
    SEAT
  );
  out = out.replace(/MedScope\s*Academy/gi, "ViaLongeVita");
  out = out.replace(/MedScopeGlobal/gi, "ViaLongeVita");
  out = out.replace(/MedScope\s*Global/gi, "ViaLongeVita");
  out = out.replace(/medscopeglobal\.com/gi, "vialongevita.com");
  out = out.replace(/info@medscopeglobal\.com/gi, "info@vialongevita.com");
  // Drop Premium/VIP wording — live offer is PRO only.
  out = out.replace(/Premium a VIP předplatné/gi, "ViaLongeVita PRO");
  out = out.replace(/Premium and VIP subscriptions?/gi, "ViaLongeVita PRO");
  out = out.replace(/Premium(?:\s+a\s+VIP|\s+and\s+VIP)?/gi, "ViaLongeVita PRO");
  out = out.replace(
    /se účtuje měsíčně nebo ročně dle zvoleného tarifu[^.<]*/gi,
    `se účtuje takto: ${VLV_PRO_PRICE_CS}`
  );
  out = out.replace(
    /(?:are|is) billed monthly or yearly[^.<]*/gi,
    `is billed as follows: ${VLV_PRO_PRICE_EN}`
  );
  if (cs && /předplatné|tarif|platb/i.test(out) && !/14 dní za 49 Kč/.test(out)) {
    out = out.replace(
      /(ViaLongeVita PRO)([^<]{0,120})/i,
      `$1: ${VLV_PRO_PRICE_CS}.$2`
    );
  }
  if (!cs && /subscription|billing|plan/i.test(out) && !/14 days for 49 CZK/.test(out)) {
    out = out.replace(
      /(ViaLongeVita PRO)([^<]{0,120})/i,
      `$1: ${VLV_PRO_PRICE_EN}.$2`
    );
  }
  // Always ensure one clean seat line on legal pages.
  if (/Orlov\?\?|\?\?esk\?\?/.test(out)) {
    out = out.replace(/Třešňová\s*1046[^<]{0,120}/g, SEAT);
  }
  if (!/Třešňová\s*1046,\s*Poruba,\s*73514\s*Orlová/.test(out)) {
    if (/sídlo|adresa provozovatele|registered office|provozovatel/i.test(out)) {
      out = out.replace(
        /(adresa provozovatele|sídlo|registered office)([^<]{0,80})/i,
        `$1: ${SEAT}`
      );
    }
    // Terms often name the company without a street — append seat once after IČO.
    if (!/Třešňová\s*1046/.test(out) && /06024963/.test(out)) {
      out = out.replace(
        /(IČO\s*06024963)/i,
        `$1. ${cs ? "Sídlo" : "Registered office"}: ${SEAT}`
      );
    }
  }
  return out;
}

/** Native privacy/terms — never depend on MagAZINE cold start (legal-down flake). */
function nativeLegalPage(locale, kind) {
  const cs = locale !== "en";
  const lang = cs ? "cs" : "en";
  const isPrivacy = kind === "privacy";
  const title = isPrivacy
    ? cs
      ? "Ochrana soukromí"
      : "Privacy"
    : cs
      ? "Obchodní podmínky"
      : "Terms";
  const seat = VLV_LEGAL_SEAT;
  const firm = VLV_LEGAL_FIRM;
  const ico = VLV_LEGAL_ICO;
  const pro = cs ? VLV_PRO_PRICE_CS : VLV_PRO_PRICE_EN;
  const body = isPrivacy
    ? cs
      ? `<main style="max-width:42rem;margin:auto;padding:2.25rem 1.25rem 3rem">
<p class="vlv-kicker" style="margin:0 0 .4rem;font:.72rem/1.2 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#8a6a2f">ViaLongeVita</p>
<h1 style="margin:0 0 1rem;font:600 clamp(1.6rem,4vw,2.1rem)/1.2 Georgia,serif">${title}</h1>
<p>Provozovatel služby ViaLongeVita na doméně vialongevita.com je <strong>${firm}</strong>, IČO ${ico}.</p>
<p><strong>Sídlo:</strong> ${seat}</p>
<p>Kontakt: <a href="mailto:info@vialongevita.com">info@vialongevita.com</a></p>
<p>Zpracováváme údaje potřebné pro účet, předplatné ViaLongeVita PRO, podporu a provoz webu. Údaje nepředáváme třetím stranám k jejich marketingu. Platby probíhají přes Stripe.</p>
<p>Máte právo na přístup, opravu a výmaz dle GDPR. Pište na výše uvedený e-mail.</p>
<p><a href="/cs/terms">Obchodní podmínky</a> · <a href="/cs">Magazín</a></p>
</main>`
      : `<main style="max-width:42rem;margin:auto;padding:2.25rem 1.25rem 3rem">
<p class="vlv-kicker" style="margin:0 0 .4rem;font:.72rem/1.2 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#8a6a2f">ViaLongeVita</p>
<h1 style="margin:0 0 1rem;font:600 clamp(1.6rem,4vw,2.1rem)/1.2 Georgia,serif">${title}</h1>
<p>The operator of ViaLongeVita on vialongevita.com is <strong>${firm}</strong>, Company ID (IČO) ${ico}.</p>
<p><strong>Registered office:</strong> ${seat}</p>
<p>Contact: <a href="mailto:info@vialongevita.com">info@vialongevita.com</a></p>
<p>We process data needed for accounts, ViaLongeVita PRO subscriptions, support, and running the site. We do not sell data for third-party marketing. Payments run through Stripe.</p>
<p>You may request access, correction, or deletion under GDPR at the e-mail above.</p>
<p><a href="/en/terms">Terms</a> · <a href="/en">Magazine</a></p>
</main>`
    : cs
      ? `<main style="max-width:42rem;margin:auto;padding:2.25rem 1.25rem 3rem">
<p class="vlv-kicker" style="margin:0 0 .4rem;font:.72rem/1.2 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#8a6a2f">ViaLongeVita</p>
<h1 style="margin:0 0 1rem;font:600 clamp(1.6rem,4vw,2.1rem)/1.2 Georgia,serif">${title}</h1>
<p>Tyto podmínky upravují vztah mezi provozovatelem <strong>${firm}</strong>, IČO ${ico}, a uživatelem služby ViaLongeVita na vialongevita.com.</p>
<p><strong>Sídlo:</strong> ${seat}</p>
<p>Kontakt: <a href="mailto:info@vialongevita.com">info@vialongevita.com</a></p>
<h2 style="font:600 1.15rem/1.3 Georgia,serif;margin:1.5rem 0 .6rem">Předplatné a platby</h2>
<p>ViaLongeVita PRO: ${pro}. Magazín zůstává zdarma. Platba probíhá přes Stripe. Předplatné lze zrušit v zákaznickém portálu.</p>
<h2 style="font:600 1.15rem/1.3 Georgia,serif;margin:1.5rem 0 .6rem">Obsah</h2>
<p>Texty a nástroje jsou vzdělávací a nenahrazují vyšetření lékařem.</p>
<p><a href="/cs/privacy">Ochrana soukromí</a> · <a href="/cs/predplatne">Předplatné</a> · <a href="/cs">Magazín</a></p>
</main>`
      : `<main style="max-width:42rem;margin:auto;padding:2.25rem 1.25rem 3rem">
<p class="vlv-kicker" style="margin:0 0 .4rem;font:.72rem/1.2 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#8a6a2f">ViaLongeVita</p>
<h1 style="margin:0 0 1rem;font:600 clamp(1.6rem,4vw,2.1rem)/1.2 Georgia,serif">${title}</h1>
<p>These terms govern the relationship between the operator <strong>${firm}</strong>, Company ID (IČO) ${ico}, and users of ViaLongeVita on vialongevita.com.</p>
<p><strong>Registered office:</strong> ${seat}</p>
<p>Contact: <a href="mailto:info@vialongevita.com">info@vialongevita.com</a></p>
<h2 style="font:600 1.15rem/1.3 Georgia,serif;margin:1.5rem 0 .6rem">Subscription and payments</h2>
<p>ViaLongeVita PRO: ${pro}. The magazine stays free. Payment runs through Stripe. Cancel in the customer portal.</p>
<h2 style="font:600 1.15rem/1.3 Georgia,serif;margin:1.5rem 0 .6rem">Content</h2>
<p>Texts and tools are educational and do not replace a clinical visit.</p>
<p><a href="/en/privacy">Privacy</a> · <a href="/en/predplatne">Subscribe</a> · <a href="/en">Magazine</a></p>
</main>`;
  const html = `<!doctype html><html lang="${lang}" data-site="vialongevita"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${title} | ViaLongeVita</title><style>body{margin:0;background:#f6f1e7;color:#1c140c;font:18px/1.55 Georgia,"Times New Roman",serif}a{color:#8a6a2f}</style></head><body>${vlvChromeHeader(lang)}${body}${vlvChromeFooter(lang)}</body></html>`;
  return htmlResponse(html, { "x-vlv-legal": isPrivacy ? "privacy" : "terms", "x-vlv-gate": "legal-native" }, { cacheable: true });
}

function subscribeFaqHtml(locale) {
  const cs = locale !== "en";
  if (cs) {
    return `<section id="faq" data-vlv-faq="1" style="margin:2.25rem 0 1rem;padding:1.25rem 1.15rem;border:1px solid #d9cbb6;background:#fffdf8">
<h2 style="margin:0 0 1rem;font:600 1.25rem/1.3 Georgia,serif">Časté otázky</h2>
<details style="margin:0 0 .75rem"><summary style="cursor:pointer;font:600 1rem/1.4 system-ui,sans-serif">Co je ViaLongeVita PRO?</summary>
<p style="margin:.55rem 0 0;font:1rem/1.5 Georgia,serif">Placená aplikace vedle bezplatného magazínu: Metoda Štíhlý talíř, domácí protokoly a osobní tipy. Magazín zůstává zdarma.</p></details>
<details style="margin:0 0 .75rem"><summary style="cursor:pointer;font:600 1rem/1.4 system-ui,sans-serif">Kolik to stojí?</summary>
<p style="margin:.55rem 0 0;font:1rem/1.5 Georgia,serif">14 dní za 49 Kč, pak 1 490 Kč / rok nebo 249 Kč / měsíc. Jiné tarify nenabízíme.</p></details>
<details style="margin:0 0 .75rem"><summary style="cursor:pointer;font:600 1rem/1.4 system-ui,sans-serif">Mohu zrušit?</summary>
<p style="margin:.55rem 0 0;font:1rem/1.5 Georgia,serif">Ano — v zákaznickém portálu před koncem 14 dnů i později. Platba jde přes Stripe.</p></details>
<details style="margin:0"><summary style="cursor:pointer;font:600 1rem/1.4 system-ui,sans-serif">Nahrazuje to lékaře?</summary>
<p style="margin:.55rem 0 0;font:1rem/1.5 Georgia,serif">Ne. Texty a nástroje jsou vzdělávací. Opíráme se o WHO, EFSA, NZIP a PubMed — nenahrazují vyšetření.</p></details>
</section>`;
  }
  return `<section id="faq" data-vlv-faq="1" style="margin:2.25rem 0 1rem;padding:1.25rem 1.15rem;border:1px solid #d9cbb6;background:#fffdf8">
<h2 style="margin:0 0 1rem;font:600 1.25rem/1.3 Georgia,serif">FAQ</h2>
<details style="margin:0 0 .75rem"><summary style="cursor:pointer;font:600 1rem/1.4 system-ui,sans-serif">What is ViaLongeVita PRO?</summary>
<p style="margin:.55rem 0 0;font:1rem/1.5 Georgia,serif">The paid app beside the free magazine: Slim Plate Method, home protocols, and personal tips. The magazine stays free.</p></details>
<details style="margin:0 0 .75rem"><summary style="cursor:pointer;font:600 1rem/1.4 system-ui,sans-serif">How much does it cost?</summary>
<p style="margin:.55rem 0 0;font:1rem/1.5 Georgia,serif">14 days for 49 CZK, then 1,490 CZK / year or 249 CZK / month.</p></details>
<details style="margin:0 0 .75rem"><summary style="cursor:pointer;font:600 1rem/1.4 system-ui,sans-serif">Can I cancel?</summary>
<p style="margin:.55rem 0 0;font:1rem/1.5 Georgia,serif">Yes — in the customer portal before the 14 days end, or later. Payment runs through Stripe.</p></details>
<details style="margin:0"><summary style="cursor:pointer;font:600 1rem/1.4 system-ui,sans-serif">Is this medical advice?</summary>
<p style="margin:.55rem 0 0;font:1rem/1.5 Georgia,serif">No. Content is educational (WHO, EFSA, NZIP, PubMed) and does not replace a clinical visit.</p></details>
</section>`;
}

function aboutPage(locale) {
  const cs = locale !== "en";
  const lang = cs ? "cs" : "en";
  const body = cs
    ? `<main style="max-width:42rem;margin:auto;padding:2.25rem 1.25rem 3rem">
<p class="vlv-kicker" style="margin:0 0 .4rem;font:.72rem/1.2 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#8a6a2f">ViaLongeVita</p>
<h1 style="margin:0 0 1rem;font:600 clamp(1.7rem,4vw,2.2rem)/1.2 Georgia,serif">O nás</h1>
<p>ViaLongeVita je vzdělávací magazín o zdraví, pohybu a dlouhověkosti. Vysvětlujeme ověřené principy srozumitelně — bez zázračných doplňků a bez paniky z internetu.</p>
<p><strong>Metoda Štíhlý talíř</strong> ukazuje, jak skládat běžná jídla podle fotky a porcí, které člověk opravdu jí. Domácí pohybové protokoly doplňují články o spánku, výživě a zdravém stárnutí.</p>
<p>Opíráme se o veřejné zdroje <strong>WHO</strong>, <strong>EFSA</strong>, <strong>NZIP</strong> a studie v <strong>PubMed</strong>. Texty nenahrazují vyšetření lékařem.</p>
<p><a href="/cs">Aktuální číslo</a> · <a href="/cs/predplatne">Předplatné PRO</a> · <a href="/cs/vialongevita/protokoly">${VLV_PROTO_NAV_CS}</a> · <a href="mailto:info@vialongevita.com">info@vialongevita.com</a></p>
</main>`
    : `<main style="max-width:42rem;margin:auto;padding:2.25rem 1.25rem 3rem">
<p class="vlv-kicker" style="margin:0 0 .4rem;font:.72rem/1.2 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#8a6a2f">ViaLongeVita</p>
<h1 style="margin:0 0 1rem;font:600 clamp(1.7rem,4vw,2.2rem)/1.2 Georgia,serif">About us</h1>
<p>ViaLongeVita is an educational magazine on health, movement, and longevity. We explain verified principles clearly — without miracle supplements or internet panic.</p>
<p>The <strong>Slim Plate Method</strong> helps people build everyday meals from photos and real portions. Home movement protocols sit beside articles on sleep, nutrition, and healthy aging.</p>
<p>We draw on <strong>WHO</strong>, <strong>EFSA</strong>, <strong>NZIP</strong>, and <strong>PubMed</strong>. Content does not replace a clinical visit.</p>
<p><a href="/en">Current issue</a> · <a href="/en/predplatne">PRO subscribe</a> · <a href="/en/vialongevita/protokoly">${VLV_PROTO_NAV_EN}</a> · <a href="mailto:info@vialongevita.com">info@vialongevita.com</a></p>
</main>`;
  const html = `<!doctype html><html lang="${lang}" data-site="vialongevita"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${cs ? "O nás" : "About"} | ViaLongeVita</title><meta name="description" content="${cs ? "ViaLongeVita — edukace zdraví, Metoda Štíhlý talíř, pohyb a dlouhověkost. WHO, EFSA, NZIP, PubMed." : "ViaLongeVita — health education, Slim Plate Method, movement and longevity."}"/><style>body{margin:0;background:#f6f1e7;color:#1c140c;font:18px/1.55 Georgia,"Times New Roman",serif}a{color:#8a6a2f}</style></head><body>${vlvChromeHeader(lang)}${body}${vlvChromeFooter(lang)}</body></html>`;
  return htmlResponse(html, { "x-vlv-about": "1" }, { cacheable: true });
}

function legalDownPage(locale) {
  const lang = locale === "en" ? "en" : "cs";
  const cs = lang === "cs";
  const title = cs ? "Právní text" : "Legal text";
  const body = cs
    ? `<h1>${title}</h1><p>Stránku se teď nepodařilo otevřít. Napište na <a href="mailto:info@vialongevita.com">info@vialongevita.com</a>.</p><p><a href="/cs">Zpět na magazín</a></p>`
    : `<h1>${title}</h1><p>This page did not open. Write to <a href="mailto:info@vialongevita.com">info@vialongevita.com</a>.</p><p><a href="/en">Back to the magazine</a></p>`;
  return htmlResponse(
    `<!doctype html><html lang="${lang}" data-site="vialongevita"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${title} | ViaLongeVita</title><style>body{margin:0;font:18px/1.55 Georgia,serif;background:#f6f1e7;color:#1c140c}main{max-width:40rem;margin:auto;padding:2.5rem 1.25rem}a{color:#8a6a2f}</style></head><body><main>${body}</main></body></html>`,
    { "x-vlv-gate": "legal-down" },
    { cacheable: false }
  );
}

function magazineDownPage(locale, path) {
  const lang = locale === "en" ? "en" : "cs";
  const cs = lang === "cs";
  const title = cs ? "Aktuální číslo" : "Current issue";
  const body = cs
    ? `<p>ViaLongeVita</p><h1>${title}</h1><p>Články, cvičení a talíř jsou uložené na webu.</p><p><a href="/${lang}">Otevřít číslo</a> · <a href="/${lang}/vialongevita/protokoly">${VLV_PROTO_NAV_CS}</a> · <a href="/${lang}/predplatne">Předplatné</a> · <a href="/${lang}/partneri">Tržiště</a></p>`
    : `<p>ViaLongeVita</p><h1>${title}</h1><p>Articles, the guide, and the plate are saved on the site.</p><p><a href="/${lang}">Open the issue</a> · <a href="/${lang}/vialongevita/protokoly">${VLV_PROTO_NAV_EN}</a> · <a href="/${lang}/predplatne">Subscribe</a> · <a href="/${lang}/partners">Partners</a></p>`;
  return htmlResponse(
    `<!doctype html><html lang="${lang}" data-site="vialongevita"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${title} | ViaLongeVita</title><style>body{margin:0;font:18px/1.55 Georgia,serif;background:#f6f1e7;color:#1c140c}main{max-width:40rem;margin:auto;padding:2.5rem 1.25rem}a{color:#8a6a2f}</style></head><body><main>${body}</main></body></html>`,
    { "x-vlv-gate": "fallback", "x-vlv-magazine": "down", "x-vlv-path": String(path || "").slice(0, 120) },
    { cacheable: false }
  );
}

function kvListCardHtml(article, lang) {
  const cover = article.cover || coverForRubrika(article.rubrika);
  const alt = htmlEscape(coverAltCs(article.title, article.rubrika));
  const href = `/${lang}/article/${article.slug}`;
  const cta = lang === "en" ? "Open" : "Otevřít";
  return `<article class="vlv-list-card" data-vlv-kv="1" data-published="${htmlEscape(article.publishedAt || "")}"><a href="${href}"><div class="vlv-list-media"><img src="${cover}" alt="${alt}" width="640" height="360" loading="lazy" decoding="async"/></div><div class="vlv-list-copy"><h2>${htmlEscape(article.title)}</h2><span class="vlv-list-cta">${cta}</span></div></a></article>`;
}

function filterKvForRubrika(articles, rubrika) {
  const want = String(rubrika || "").toLowerCase();
  if (!want) return articles;
  return articles.filter((a) => {
    const r = String(a.rubrika || "").toLowerCase();
    if (want === "vyziva" || want === "jidlo") return r === "vyziva" || r === "jidlo";
    return r === want;
  });
}

/** Merge KV ACCESS articles into static listing shells; newest publishedAt first. */
async function injectKvIntoListingHtml(html, env, { lang = "cs", rubrika = null } = {}) {
  let out = String(html || "");
  const kvAll = await listKvArticles(env);
  const kv = filterKvForRubrika(kvAll, rubrika);
  if (!kv.length) return out;

  if (/class="vlv-list-grid"/i.test(out)) {
    const cards = kv.map((a) => kvListCardHtml(a, lang)).join("");
    out = out.replace(/<div class="vlv-list-grid"([^>]*)>([\s\S]*?)<\/div>/i, (full, attrs, inner) => {
      const existing = String(inner || "");
      // Drop static duplicates of KV slugs
      let cleaned = existing;
      for (const a of kv) {
        const re = new RegExp(
          `<article class="vlv-list-card"[^>]*>\\s*<a href="/(?:cs|en)/article/${a.slug.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[^"]*"[\\s\\S]*?</article>`,
          "gi"
        );
        cleaned = cleaned.replace(re, "");
      }
      const count = (cleaned.match(/vlv-list-card/g) || []).length + kv.length;
      const nextAttrs = /data-vlv-article-count=/.test(attrs)
        ? attrs.replace(/data-vlv-article-count="\d+"/i, `data-vlv-article-count="${count}"`)
        : `${attrs} data-vlv-article-count="${count}" data-vlv-kv-merge="1"`;
      return `<div class="vlv-list-grid"${nextAttrs}>${cards}${cleaned}</div>`;
    });
    return out;
  }

  // Fallback: inject a grid before </main>
  const cards = kv.map((a) => kvListCardHtml(a, lang)).join("");
  const grid = `<div class="vlv-list-grid" data-vlv-article-count="${kv.length}" data-vlv-kv-merge="1">${cards}</div>`;
  if (/<\/main>/i.test(out)) return out.replace(/<\/main>/i, `${grid}</main>`);
  return out + grid;
}

function winterHomeIntroHtml(lang) {
  if (lang === "en") {
    return `<div class="vlv-monthly-intro" data-vlv-winter-intro="1" style="margin:1.25rem auto 0;max-width:44rem;padding:1.1rem 1.2rem;border:1px solid #d9cbb6;background:#fffdf8"><h3 style="margin:0 0 .45rem;font:600 1.15rem/1.3 Georgia,serif">ViaLongeVita · December 2026: Winter anchors</h3><p style="margin:0 0 .65rem;font:1rem/1.5 Georgia,serif">Short days, heating, and holiday tables. This issue holds sleep rhythm, winter walking, and the Slim Plate Method — with links to real magazine articles.</p><p style="margin:0;font:.95rem/1.45 Georgia,serif"><a href="/en/article/verejnost-zivotni-styl-2026-09-03-cs-spanek-rezim-hygiena">Sleep hygiene</a> · <a href="/en/article/verejnost-zivotni-styl-2026-09-03-cs-pohyb-chuze-sila">Walking &amp; strength</a> · <a href="/en/article/verejnost-zivotni-styl-2026-09-03-cs-vyziva-stredomorsky-talir">Mediterranean plate</a> · <a href="/en/clanky">All articles</a></p></div>`;
  }
  return `<div class="vlv-monthly-intro" data-vlv-winter-intro="1" style="margin:1.25rem auto 0;max-width:44rem;padding:1.1rem 1.2rem;border:1px solid #d9cbb6;background:#fffdf8"><h3 style="margin:0 0 .45rem;font:600 1.15rem/1.3 Georgia,serif">ViaLongeVita · prosinec 2026: zimní kotvy</h3><p style="margin:0 0 .65rem;font:1rem/1.5 Georgia,serif">Krátké dny, topení a sváteční stoly. V tomto čísle držíme spánkový rytmus, zimní chůzi a Metodu Štíhlý talíř — s odkazy na skutečné články v magazínu.</p><p style="margin:0;font:.95rem/1.45 Georgia,serif"><a href="/cs/article/verejnost-zivotni-styl-2026-09-03-cs-spanek-rezim-hygiena">Spánková hygiena</a> · <a href="/cs/article/verejnost-zivotni-styl-2026-09-03-cs-pohyb-chuze-sila">Chůze a síla</a> · <a href="/cs/article/verejnost-zivotni-styl-2026-09-03-cs-vyziva-stredomorsky-talir">Středomořský talíř</a> · <a href="/cs/clanky">Všechny články</a></p></div>`;
}

async function injectKvIntoHomeHtml(html, env, lang = "cs") {
  let out = String(html || "");
  // Winter editorial — always ensure one visible intro (RSC payloads may still mention the class).
  out = out.replace(/<div class="vlv-monthly-intro"[^>]*>[\s\S]*?<\/div>/gi, "");
  out = out.replace(/<section\b[^>]*aria-label="Úvodník"[^>]*>[\s\S]*?<\/section>/gi, "");
  if (/<main\b[^>]*>/i.test(out)) {
    out = out.replace(/<main\b[^>]*>/i, (m) => `${m}${winterHomeIntroHtml(lang)}`);
  } else if (!/data-vlv-winter-intro=/i.test(out)) {
    out = winterHomeIntroHtml(lang) + out;
  }
  // Drop invented interview cards (pečovatelka Jana Novotná / pan Karel)
  out = out.replace(
    /<article\b[^>]*>[\s\S]*?(?:Jana Novotná|pečovatelkou Jana|příběh pana Karla|pana Karla)[\s\S]*?<\/article>/gi,
    ""
  );
  out = out.replace(
    /<li>\s*<a href="\/(?:cs|en)\/article\/[^"]*rozhovory[^"]*"[^>]*>[\s\S]*?(?:pečovatel|Novotná|infarktu)[\s\S]*?<\/a>\s*<\/li>/gi,
    ""
  );

  const kv = await listKvArticles(env);
  if (!kv.length) return out;

  // TOC — prepend KV entries at top of Obsah čísla
  if (/<div class="vlv-toc">[\s\S]*?<ol>/i.test(out)) {
    const items = kv
      .slice(0, 8)
      .map(
        (a, i) =>
          `<li data-vlv-kv="1"><a href="/${lang}/article/${a.slug}?cteni=1"><span>${String(i + 1).padStart(2, "0")}</span><span>${htmlEscape(a.title)}</span></a></li>`
      )
      .join("");
    out = out.replace(/(<div class="vlv-toc">[\s\S]*?<ol>)/i, `$1${items}`);
  }

  // Page grid — prepend home-style cards for KV (newest first)
  if (/<div class="vlv-page-grid">/i.test(out)) {
    const deskLabel = (r) => {
      const d = VLV_DESKS.find((x) => x.slug === r || (r === "jidlo" && x.slug === "vyziva"));
      return d ? (lang === "en" ? d.en : d.cs) : lang === "en" ? "Magazine" : "Magazín";
    };
    const cards = kv
      .slice(0, 6)
      .map((a) => {
        const cover = a.cover || coverForRubrika(a.rubrika);
        const alt = htmlEscape(coverAltCs(a.title, a.rubrika));
        const href = `/${lang}/article/${a.slug}?cteni=1`;
        return `<article class="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-[#005B96]/30 hover:shadow-md " data-vlv-kv="1"><a aria-label="${lang === "en" ? "Read" : "Číst článek"}: ${htmlEscape(a.title)}" class="relative overflow-hidden bg-slate-100 aspect-[16/10]" href="${href}"><img src="${cover}" alt="${alt}" class="h-full w-full object-cover object-center" loading="lazy" decoding="async"/></a><div class="flex flex-1 flex-col p-5 "><p class="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#005B96]">${htmlEscape(deskLabel(a.rubrika))}</p><h2 class="mt-2 font-display font-semibold leading-snug text-[#021d33] group-hover:text-[#005B96] text-lg"><a href="${href}">${htmlEscape(a.title)}</a></h2><a class="mt-4 inline-flex text-sm font-semibold text-[#005B96] hover:underline" href="${href}">${lang === "en" ? "Read article" : "Číst článek"} →</a></div></article>`;
      })
      .join("");
    out = out.replace(/<div class="vlv-page-grid">/i, `<div class="vlv-page-grid" data-vlv-kv-merge="1">${cards}`);
  }

  return out;
}

async function serveListingShell(request, env, locale, kind) {
  const lang = locale === "en" ? "en" : "cs";
  const cs = lang === "cs";
  const candidates =
    kind === "clanky"
      ? lang === "en"
        ? [`/_vlv/en/articles.html`, `/_vlv/en/clanky.html`]
        : [`/_vlv/cs/clanky.html`]
      : [];
  let html = null;
  for (const shellPath of candidates) {
    try {
      let upstream = null;
      if (env && env.STATIC) {
        upstream = await env.STATIC.fetch(
          new Request(`https://vialongevita.com${shellPath}`, { method: "GET", headers: { accept: "text/html" } })
        );
      }
      if (!upstream || !upstream.ok) {
        upstream = await fetch(`https://vialongevita.com${shellPath}`, {
          method: "GET",
          headers: { accept: "text/html", "cache-control": "no-cache" },
        });
      }
      if (upstream && upstream.ok) {
        html = await upstream.text();
        break;
      }
    } catch {
      /* try next */
    }
  }
  if (!html || html.length < 100) {
    html = cs
      ? `<!doctype html><html lang="cs" data-site="vialongevita"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Články | ViaLongeVita</title></head><body>${vlvChromeHeader("cs")}<main style="max-width:40rem;margin:auto;padding:2.5rem 1.25rem"><p>ViaLongeVita</p><h1>Články a odborné protokoly</h1><p>Otevřete aktuální číslo — články jsou uložené u vydání.</p><p><a href="/cs">Aktuální číslo</a> · <a href="/cs/predplatne">Předplatné</a> · <a href="/cs/vialongevita/protokoly">${VLV_PROTO_NAV_CS}</a></p></main>${vlvChromeFooter("cs")}</body></html>`
      : `<!doctype html><html lang="en" data-site="vialongevita"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Articles | ViaLongeVita</title></head><body>${vlvChromeHeader("en")}<main style="max-width:40rem;margin:auto;padding:2.5rem 1.25rem"><p>ViaLongeVita</p><h1>Issue articles</h1><p>Open the current issue — the articles are saved with it.</p><p><a href="/en">Current issue</a> · <a href="/en/predplatne">Subscribe</a> · <a href="/en/vialongevita/protokoly">${VLV_PROTO_NAV_EN}</a></p></main>${vlvChromeFooter("en")}</body></html>`;
  }
  html = fixVlvArticleChrome(html, lang);
  html = await injectKvIntoListingHtml(html, env, { lang, rubrika: null });
  const headers = new Headers({
    "content-type": "text/html; charset=utf-8",
    "cache-control": "public, max-age=60, must-revalidate",
    "x-vlv-listing": kind || "clanky",
    "x-vlv-static-overlay": "1",
    "x-vlv-kv-merge": "1",
  });
  if (request.method === "HEAD") return new Response(null, { status: 200, headers });
  return new Response(html, { status: 200, headers });
}

function htmlResponse(body, extra, { cacheable = false } = {}) {
  const headers = new Headers(extra || {});
  headers.set("content-type", "text/html; charset=utf-8");
  if (cacheable) {
    headers.set("cache-control", "public, s-maxage=3600, stale-while-revalidate=86400");
    headers.delete("set-cookie");
    headers.delete("vary");
  } else {
    headers.set("cache-control", "private, no-store");
  }
  headers.delete("content-length");
  return new Response(body, { status: 200, headers });
}

function articleCacheKey(path) {
  // v7: clinic partner box + B2B inzerce chrome on article shells.
  return new Request(`https://vialongevita.com${path}?vlvChrome=7`, { method: "GET" });
}

function lockedKvKey(locale, slug) {
  return `html:lock:v7:${locale}:${slug}`;
}

async function resolveAccess(request, env, articlePathName) {
  const sess = await readSession(request, env);
  if (!sess) return { open: false, kind: null, account: null };
  const { account } = sess;
  if (subscriptionActive(account)) return { open: true, kind: "subscription", account };
  if (articlePathName && articleOwned(account, articlePathName)) return { open: true, kind: "article", account };
  return { open: false, kind: null, account };
}

async function gatePage(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, "") || "/";
  const article = articlePath(path);
  const locale = article
    ? article.startsWith("/en")
      ? "en"
      : "cs"
    : path.startsWith("/en")
      ? "en"
      : "cs";

  // Articles: resolve access first (KV I/O) so we can ask MAGAZINE for a prelocked shell.
  const access = article ? await resolveAccess(request, env, article) : { open: false, kind: null, account: null };

  // Anonymous locked article — STATIC shell first on Free (never MagAZINE KV/edge before shell).
  // Stale MagAZINE teaser HTML in KV previously skipped Free shells and risked 1101 when cold.
  if (article && !access.open && (request.method === "GET" || request.method === "HEAD")) {
    const preferShell = await serveArticleShell(request, env, article, locale, ctx);
    if (preferShell) return preferShell;
    try {
      const hit = await caches.default.match(articleCacheKey(path));
      if (hit) {
        const fixed = fixVlvArticleChrome(await hit.text(), locale);
        const headers = new Headers(hit.headers);
        headers.set("content-type", "text/html; charset=utf-8");
        headers.set("x-vlv-html-cache", "edge");
        headers.set("x-vlv-gate", headers.get("x-vlv-gate") || "locked");
        headers.delete("content-length");
        return new Response(fixed, { status: hit.status, headers });
      }
    } catch {
      /* Cache API unavailable — fall through */
    }
    if (env.ACCESS) {
      try {
        const slug = articleSlug(article);
        const kvHit = await env.ACCESS.get(lockedKvKey(locale, slug));
        if (kvHit) {
          return htmlResponse(fixVlvArticleChrome(kvHit, locale), { "x-vlv-gate": "locked", "x-vlv-html-cache": "kv" }, { cacheable: true });
        }
      } catch {
        /* ignore KV read errors */
      }
    }
  }

  // Article listings must never trust MAGAZINE (it can return the magazine home for /en/articles).
  if (isListingPath(path)) {
    const listing = await serveListingShell(request, env, locale, "clanky");
    if (listing) return listing;
  }

  const legal = isLegalPath(path);
  const upstream = await fromMagazine(request, env, article ? (access.open ? "open" : "lock") : null, legal ? 6000 : 1200);
  const type = upstream ? upstream.headers.get("content-type") || "" : "";
  if (!upstream || !upstream.ok || !type.includes("text/html")) {
    // MagAZINE timeout/1101 used to return legal-down ("Stránku se teď nepodařilo otevřít").
    if (legal) return nativeLegalPage(locale, path.includes("privacy") ? "privacy" : "terms");
    // MagAZINE 1101/500 or missing binding — never forward CF error pages for HTML routes.
    if (isVlvHomePath(path)) {
      const home = await serveVlvHomeShell(request, env, locale);
      if (home) return home;
    }
    if (isPartneriPath(path)) {
      const partneri = await servePartneriShell(request, env, locale);
      if (partneri) return partneri;
    }
    if (isListingPath(path)) {
      const listing = await serveListingShell(request, env, locale, "clanky");
      if (listing) return listing;
    }
    if (article) {
      const shell = await serveArticleShell(request, env, article, locale, ctx);
      if (shell) return shell;
    }
    if (isVlvHomePath(path) || isPartneriPath(path) || isListingPath(path) || legal) {
      return magazineDownPage(locale, path);
    }
    return vlvNotFoundResponse(locale);
  }

  // Prelocked edge article: stream through — do not parse/lock HTML (Workers Free CPU).
  if (article && !access.open && upstream.headers.get("x-vlv-prelocked") === "1") {
    const headers = new Headers(upstream.headers);
    headers.set("cache-control", "public, s-maxage=3600, stale-while-revalidate=86400");
    headers.set("x-vlv-gate", "locked");
    headers.delete("set-cookie");
    headers.delete("vary");
    headers.delete("content-length");
    let prelockedHtml = fixVlvArticleChrome(await upstream.text(), locale);
    const buf = new TextEncoder().encode(prelockedHtml).buffer;
    const response = new Response(buf, { status: 200, headers });
    if (env.ACCESS) {
      try {
        const slug = articleSlug(article);
        await env.ACCESS.put(lockedKvKey(locale, slug), buf, { expirationTtl: 3600 });
      } catch {
        /* Free KV write budget — ignore */
      }
    }
    if (ctx && (request.method === "GET" || request.method === "HEAD")) {
      try {
        ctx.waitUntil(caches.default.put(articleCacheKey(path), response.clone()));
      } catch {
        /* ignore */
      }
    }
    return response;
  }

  const html = await upstream.text();
  if (!article) {
    const homePath = isVlvHomePath(path);
    // Always strip MSG host/footer chrome on every gated magazine shell (home, legal, etc.).
    const rewritten = legal
      ? calmLegalHtml(fixVlvArticleChrome(honestCopy(html), locale), locale)
      : fixVlvArticleChrome(honestCopy(html), locale);
    // Home must never be CDN-cached: MSG catch-all can poison query-string URLs.
    if (homePath) {
      return htmlResponse(rewritten, { "x-vlv-gate": "copy", "x-vlv-home": "gate" }, { cacheable: false });
    }
    return htmlResponse(rewritten, { "x-vlv-gate": "copy", "x-vlv-footer": "1" }, { cacheable: false });
  }

  if (access.open) {
    const thank = url.searchParams.get("cteno") === "1";
    let body = fixVlvArticleChrome(html, locale);
    if (thank) body = body.replace(/<h1\b[^>]*>/, (tag) => thanksBox(locale, access.kind) + tag);
    else if (access.account) {
      const bar = `<p style="margin:0 0 1rem;font:.85rem/1.4 system-ui,sans-serif;color:#5c4d3a">${locale === "cs" ? "Přihlášen:" : "Signed in:"} ${access.account.email} · <a href="/${locale}/odhlasit" style="color:#1c140c">${locale === "cs" ? "Odhlásit" : "Sign out"}</a></p>`;
      body = body.replace(/<h1\b[^>]*>/, (tag) => bar + tag);
    }
    return htmlResponse(body, { "x-vlv-gate": access.kind === "article" ? "article" : "open" });
  }

  // Fallback lock path (non-prelocked upstream, e.g. older MAGAZINE).
  const locked = lockArticle(fixVlvArticleChrome(html, locale), article, locale, env);
  const response = htmlResponse(locked, { "x-vlv-gate": "locked" }, { cacheable: true });
  if (env.ACCESS) {
    try {
      const slug = articleSlug(article);
      await env.ACCESS.put(lockedKvKey(locale, slug), locked, { expirationTtl: 3600 });
    } catch {
      /* ignore */
    }
  }
  if (ctx && (request.method === "GET" || request.method === "HEAD")) {
    try {
      ctx.waitUntil(caches.default.put(articleCacheKey(path), response.clone()));
    } catch {
      /* ignore */
    }
  }
  return response;
}

function isAccountPath(path) {
  return (
    path === "/cs/ucet" ||
    path === "/en/ucet" ||
    path === "/en/account" ||
    path === "/cs/prihlaseni" ||
    path === "/en/prihlaseni" ||
    path === "/en/login" ||
    path === "/cs/zapomenute-heslo" ||
    path === "/en/zapomenute-heslo" ||
    path === "/en/forgot-password" ||
    path === "/cs/nove-heslo" ||
    path === "/en/nove-heslo" ||
    path === "/en/new-password" ||
    path === "/cs/odhlasit" ||
    path === "/en/odhlasit" ||
    path === "/en/logout"
  );
}

function isVlvHomePath(pathname) {
  const path = String(pathname || "").replace(/\/$/, "") || "/";
  return (
    path === "/cs" ||
    path === "/cs/vialongevita" ||
    path === "/en" ||
    path === "/en/vialongevita" ||
    path === "/en-us" ||
    path === "/en-us/vialongevita"
  );
}

/** Locale-keyed TikTok posts — keep in sync with components/magazine/vlv-tiktok-embed.tsx */
const VLV_TIKTOK_ID_EN = "7714867332664872214";
const VLV_TIKTOK_ID_CS = "7714864164161867030";

function vlvTikTokIdForLocale(locale) {
  const lang = String(locale || "cs").toLowerCase();
  return lang === "en" || lang.startsWith("en") ? VLV_TIKTOK_ID_EN : VLV_TIKTOK_ID_CS;
}

/** Force home/magazine HTML to the locale TikTok post (CS vs EN). */
function applyLocaleTikTok(html, locale) {
  const id = vlvTikTokIdForLocale(locale);
  return String(html || "").replace(/https?:\/\/(?:www\.)?tiktok\.com\/player\/v1\/\d+/g, `https://www.tiktok.com/player/v1/${id}`);
}


/**
 * Home is a frozen HTML snapshot. Its RSC flight does not match the live
 * /_next chunks, so hydration throws enqueueModel on null and Next replaces
 * the magazine with "Application error". CSS and images stay; only the
 * Next client bootstrap is removed.
 */

/** Hero signup was a client component. Post JSON to the existing VLV newsletter route. */
function wireHomeNewsletter(html, locale) {
  const lang = locale === "en" ? "en" : "cs";
  const script = '<script data-vlv-newsletter="1">(function(){var lang=' + JSON.stringify(lang) + ';document.querySelectorAll("form").forEach(function(form){var email=form.querySelector(\'input[type="email"]\');if(!email||form.getAttribute("action"))return;form.addEventListener("submit",function(ev){ev.preventDefault();var btn=form.querySelector("button");if(btn)btn.disabled=true;fetch("/api/newsletter/subscribe",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:email.value,locale:lang})}).then(function(r){return r.json()}).then(function(j){if(!btn)return;btn.textContent=(j&&j.ok)?(lang==="en"?"Saved":"Ulo\u017eeno"):(lang==="en"?"Try again":"Zkuste to znovu");if(!(j&&j.ok))btn.disabled=false;}).catch(function(){if(btn)btn.disabled=false;});});});})();</script>';
  if (/<\/body>/i.test(html)) return html.replace(/<\/body>/i, script + "</body>");
  return html + script;
}

/** Home hero: brand-led title, plan CTA + editorial proof, phone mock of Smart Plate. */
function wireHomeHero(html, lang) {
  const L = lang === "en" ? "en" : "cs";
  const cs = L === "cs";
  const t = cs
    ? {
        h1: "Zdraví podložené vědou. Bez vážení jídla a zbytečných extrémů.",
        sub: "Přečtěte si ověřené principy v magazínu a přeneste je do praxe v jedné aplikaci. Spočítejte si svůj denní cíl a skládejte jídla během 10 sekund podle fotek.",
        feature: "Chytrý tip k večeři",
        featureLead: "V Talíři uvidíte, co ještě chybí do denního cíle — bez kuchyňské váhy.",
        primary: "Diagnóza večerních chutí za 60 sekund",
        secondary: "Číst magazín",
        social:
          "Metodu využívá přes 1 400 čtenářů · 84 % z nich potvrzuje ústup večerních chutí během prvních 10 dnů.",
        magazine: "/cs/clanky",
      }
    : {
        h1: "Science-backed health. No food weighing and no pointless extremes.",
        sub: "Read verified principles in the magazine and put them into practice in one app. Calculate your daily target and build meals in about 10 seconds from photos.",
        feature: "Smart dinner tip",
        featureLead: "In the Plate you see what is still missing from today’s target — no kitchen scale.",
        primary: "60-second evening-craving check",
        secondary: "Read the magazine",
        social:
          "Used by over 1,400 readers · 84% report fewer evening cravings within the first 10 days.",
        magazine: "/en/articles",
      };
  const block = `<div data-vlv-home-hero="1" style="margin:1rem 0 1.35rem;display:grid;gap:1.25rem;align-items:start">
<div style="max-width:40rem">
<p style="margin:0 0 .85rem;font:1.05rem/1.55 Georgia,serif;color:#3d3226">${t.sub}</p>
<p style="margin:0 0 1rem;padding:.75rem .9rem;border-left:3px solid #8a6a2f;background:#f3ecdf;font:.95rem/1.45 Georgia,serif;color:#1c140c"><strong>${t.feature}</strong> — ${t.featureLead}</p>
<p style="display:flex;flex-wrap:wrap;gap:.65rem;margin:0">
<a href="#vlv-craving-quiz" style="display:inline-flex;align-items:center;justify-content:center;padding:.85rem 1.25rem;border-radius:999px;background:#1c140c;color:#fbf7ef;font:700 .95rem/1.2 system-ui,sans-serif;text-decoration:none">${t.primary}</a>
<a href="${t.magazine}" style="display:inline-flex;align-items:center;justify-content:center;padding:.85rem 1.25rem;border-radius:999px;border:1px solid #1c140c;background:#fffdf8;color:#1c140c;font:700 .95rem/1.2 system-ui,sans-serif;text-decoration:none">${t.secondary}</a>
</p>
<p style="margin:.75rem 0 0;font:.88rem/1.45 system-ui,sans-serif;color:#5c4d3a">${t.social}</p>
${verificationBoxHtml(L)}
<p style="margin:.75rem 0 0;font:.78rem/1.4 system-ui,sans-serif;letter-spacing:.03em;color:#8a6a2f">${methodSeal(cs)}</p>
</div>
${heroPhoneMock(cs)}
</div>
<style>@media(min-width:900px){[data-vlv-home-hero="1"]{grid-template-columns:minmax(0,1.15fr) minmax(16rem,.85fr)}}</style>
<!--vlv-after-hero-->`;
  let out = String(html || "");
  out = out.replace(/<h1\b[^>]*>[\s\S]*?<\/h1>/i, `<h1>${t.h1}</h1>`);
  if (/data-vlv-home-hero="1"/.test(out)) {
    out = out.replace(/<div data-vlv-home-hero="1"[\s\S]*?<!--vlv-after-hero-->/i, block);
    if (!/<!--vlv-after-hero-->/.test(out)) {
      out = out.replace(/<\/h1>/i, `</h1>${block}`);
    }
  } else {
    out = out.replace(/<\/h1>/i, `</h1>${block}`);
  }
  return out;
}

function stripNextHydration(html) {
  return String(html || "")
    .replace(/<link\b[^>]*\brel=["'](?:preload|modulepreload)["'][^>]*\bas=["']script["'][^>]*>/gi, "")
    .replace(/<script\b[^>]*\bsrc=["'][^"']*\/_next\/static\/[^"']+["'][^>]*>\s*<\/script>/gi, "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, (block) =>
      /__next_f|__next_s|__NEXT_DATA__/.test(block) ? "" : block
    );
}

async function serveVlvHomeShell(request, env, locale) {
  const lang = locale === "en" ? "en" : "cs";
  const shellPath = `/_vlv/${lang}.html`;
  let upstream = null;
  try {
    if (env && env.STATIC) {
      upstream = await env.STATIC.fetch(
        new Request(`https://vialongevita.com${shellPath}`, {
          method: "GET",
          headers: { accept: "text/html", "cache-control": "no-cache" },
        })
      );
    }
  } catch {
    upstream = null;
  }
  if (!upstream || !upstream.ok) {
    try {
      upstream = await fetch(`${ORIGIN}${shellPath}`, {
        method: "GET",
        headers: { accept: "text/html", "cache-control": "no-cache", pragma: "no-cache" },
      });
    } catch {
      return null;
    }
  }
  if (!upstream || !upstream.ok) return null;
  const raw = await upstream.text();
  if (!raw || raw.length < 500) return null;
  let   html = fixVlvArticleChrome(honestCopy(raw), lang, env);
  html = applyLocaleTikTok(html, lang);
  html = stripNextHydration(html);
  html = wireHomeHero(html, lang);
  if (!/id=["']vlv-craving-quiz["']/.test(html)) {
    const quiz = cravingQuizBlock(lang);
    html = /<!--vlv-after-hero-->/i.test(html)
      ? html.replace(/<!--vlv-after-hero-->/i, `${quiz}<!--vlv-after-hero-->`)
      : html.replace(/<\/h1>/i, `</h1>${quiz}`);
  }
  html = wireHomeNewsletter(html, lang);
  html = wireHomeInstall(html, lang);
  const demo = talirDemoHtml(lang, env);
  html = reshapeHomeLayout(html, lang, demo);
  html = await injectKvIntoHomeHtml(html, env, lang);
  if (!/data-vlv-winter-intro=/i.test(html)) {
    html = /<main\b[^>]*>/i.test(html)
      ? html.replace(/<main\b[^>]*>/i, (m) => `${m}${winterHomeIntroHtml(lang)}`)
      : winterHomeIntroHtml(lang) + html;
  }
  const headers = new Headers({
    "content-type": "text/html; charset=utf-8",
    "cache-control": "private, no-store",
    "cdn-cache-control": "no-store",
    "x-vlv-home": "1",
    "x-vlv-winter": /data-vlv-winter-intro=/i.test(html) ? "1" : "0",
    "x-vlv-static-shell": "1",
    "x-vlv-static-overlay": "1",
    "x-vlv-kv-merge": "1",
    "x-vlv-tiktok": lang,
    "x-vlv-tiktok-id": vlvTikTokIdForLocale(lang),
  });
  if (request.method === "HEAD") return new Response(null, { status: 200, headers });
  return new Response(html, { status: 200, headers });
}

function isPartneriPath(pathname) {
  const path = String(pathname || "").replace(/\/$/, "") || "/";
  return (
    path === "/cs/partneri" ||
    path === "/en/partneri" ||
    path === "/en/partners" ||
    path === "/en-us/partners" ||
    path === "/en-us/partneri"
  );
}

/** Native VLV partner market shell — OpenNext SSR on Free Workers returns CF 1101. */
async function servePartneriShell(request, env, locale) {
  const lang = locale === "en" ? "en" : "cs";
  // Prefer STATIC service binding — public self-fetch to vialongevita.com/_vlv/* can hang on Free.
  const candidates =
    lang === "en" ? [`/_vlv/en/partners.html`, `/_vlv/en/partneri.html`] : [`/_vlv/cs/partneri.html`];
  let html = null;
  for (const shellPath of candidates) {
    try {
      let upstream = null;
      if (env && env.STATIC) {
        upstream = await env.STATIC.fetch(
          new Request(`https://vialongevita.com${shellPath}`, {
            method: "GET",
            headers: { accept: "text/html", "cache-control": "no-cache" },
          })
        );
      }
      if ((!upstream || !upstream.ok) && typeof caches !== "undefined") {
        /* fall through — never await a same-zone public fetch that can deadlock */
      }
      if (upstream && upstream.ok) {
        const text = await upstream.text();
        if (text && text.length > 200) {
          html = text;
          break;
        }
      }
    } catch {
      /* try next / fallback */
    }
  }
  if (!html || html.length < 200) {
    const cs = lang === "cs";
    html = `<!doctype html><html lang="${lang}" data-site="vialongevita"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${cs ? "Tržiště pro firmy" : "Partner market"} | ViaLongeVita</title></head><body>${vlvChromeHeader(lang)}<main style="max-width:44rem;margin:auto;padding:2rem 1.25rem"><p class="muted">ViaLongeVita</p><h1>${cs ? "Tržiště pro firmy" : "Partner market"}</h1><p>${cs ? "Výlohy u čtenářů dlouhověkosti — e-shopy a partnerská inzerce." : "Storefronts for longevity readers — shops and partner ads."}</p><p><a href="/${lang}/inzerce">${cs ? "Inzerce" : "Advertise"}</a> · <a href="/${lang}">${cs ? "Číslo" : "Issue"}</a></p></main>${vlvChromeFooter(lang)}</body></html>`;
  }
  html = fixVlvArticleChrome(html, lang);
  const headers = new Headers({
    "content-type": "text/html; charset=utf-8",
    "cache-control": "public, max-age=60, must-revalidate",
    "x-vlv-partneri": "1",
    "x-vlv-footer": "1",
    "x-vlv-static-overlay": "1",
  });
  if (request.method === "HEAD") return new Response(null, { status: 200, headers });
  return new Response(html, { status: 200, headers });
}

// Root install aliases otherwise fall through to MagAZINE (legacy portal host).
const INSTALL_REDIRECTS = {
  "/stahnout": "/cs/stahnout",
  "/aplikace": "/cs/stahnout",
  "/app": "/cs/stahnout",
  "/download": "/en/download",
  "/install": "/en/download",
  "/cs/aplikace": "/cs/stahnout",
  "/cs/app": "/cs/stahnout",
  "/cs/instalace": "/cs/stahnout",
  "/cs/download": "/cs/stahnout",
  "/en/stahnout": "/en/download",
  "/en/app": "/en/download",
  "/en/install": "/en/download",
  "/en-us/download": "/en/download",
  "/en-us/stahnout": "/en/download",
};

function installPagePath(path) {
  if (path === "/cs/stahnout") return "cs";
  if (path === "/en/download") return "en";
  return null;
}

const VLV_INSTALL_HEAD = (lang) =>
  `<link rel="manifest" href="/vialongevita/${lang === "en" ? "manifest-en" : "manifest"}.webmanifest"/><meta name="theme-color" content="#070d18"/><link rel="apple-touch-icon" href="/assets/vialongevita/apple-touch-icon.png"/><meta name="apple-mobile-web-app-capable" content="yes"/><meta name="mobile-web-app-capable" content="yes"/><meta name="apple-mobile-web-app-title" content="ViaLongeVita"/>`;

// Shared client: registers the install SW, keeps the deferred install prompt, and wires every [data-vlv-install].
function vlvInstallScript(lang) {
  const L = lang === "en" ? "en" : "cs";
  const fallback = L === "en" ? "/en/download" : "/cs/stahnout";
  const msg =
    L === "en"
      ? { done: "Ready — open ViaLongeVita from your home screen.", ios: "iPhone: 1) Share → 2) Add to Home Screen → 3) Add.", other: "Android: 1) three dots → 2) Add to Home screen → 3) confirm." }
      : { done: "Hotovo — ViaLongeVita otevřete z plochy.", ios: "iPhone: 1) Sdílet → 2) Přidat na plochu → 3) Přidat.", other: "Android: 1) tři tečky → 2) Přidat na plochu → 3) potvrďte." };
  return `<script data-vlv-install-js="1">(function(){var deferred=null,M=${JSON.stringify(msg)},FB=${JSON.stringify(fallback)};
function isIos(){return /iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);}
function standalone(){return (window.matchMedia&&matchMedia("(display-mode: standalone)").matches)||navigator.standalone===true;}
function say(t){document.querySelectorAll("[data-vlv-install-status]").forEach(function(n){n.textContent=t;n.hidden=false;});}
function os(){var o=isIos()?"ios":(/android/i.test(navigator.userAgent)?"android":"desktop");document.documentElement.setAttribute("data-vlv-os",o);return o;}
if("serviceWorker" in navigator){navigator.serviceWorker.register("/sw-vlv-flow.js",{scope:"/"}).catch(function(){});}
window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();deferred=e;document.documentElement.setAttribute("data-vlv-installable","1");});
window.addEventListener("appinstalled",function(){deferred=null;say(M.done);});
document.addEventListener("DOMContentLoaded",function(){os();if(standalone())say(M.done);});
document.addEventListener("click",function(ev){var b=ev.target&&ev.target.closest?ev.target.closest("[data-vlv-install]"):null;if(!b)return;ev.preventDefault();
if(deferred){var d=deferred;deferred=null;d.prompt();if(d.userChoice)d.userChoice.then(function(c){if(c&&c.outcome==="accepted")say(M.done);}).catch(function(){});return;}
if(standalone()){say(M.done);return;}
var help=document.getElementById("vlv-install-help");
if(!help){location.href=FB;return;}
say(os()==="ios"?M.ios:M.other);help.hidden=false;help.setAttribute("data-open","1");try{help.scrollIntoView({behavior:"smooth",block:"start"});}catch(_){}});
})();</script>`;
}

function installPage(locale) {
  const lang = locale === "en" ? "en" : "cs";
  const cs = lang === "cs";
  const url = cs ? "https://vialongevita.com/cs/stahnout" : "https://vialongevita.com/en/download";
  const qr = cs ? "/assets/vialongevita/qr-stahnout-cs.svg" : "/assets/vialongevita/qr-download-en.svg";
  const t = cs
    ? {
        title: "Mít aplikaci ViaLongeVita po ruce",
        kicker: "Aplikace ViaLongeVita",
        lead: "Přidejte si aplikaci na plochu — bez App Store i Google Play a bez zaplnění telefonu. Talíř (jídla podle fotky) a Deník (návyky) máte hned u sebe.",
        btn: "Přidat na plochu",
        qrTitle: "QR kód pro telefon",
        qrText: "Naskenujte fotoaparátem. Otevře se tato stránka a uvidíte tři kroky.",
        helpTitle: "Tři kroky",
        android: "<strong>Android:</strong> 1) klepněte na tři tečky v prohlížeči → 2) Přidat na plochu / Nainstalovat aplikaci → 3) potvrďte.",
        ios: "<strong>iPhone a iPad (Safari):</strong> 1) Sdílet (čtverec se šipkou) → 2) Přidat na plochu → 3) Přidat.",
        desktop: "<strong>Počítač (Chrome / Edge):</strong> tlačítko výše, nebo ikona instalace v adresním řádku.",
        open: "Otevřít magazín v prohlížeči",
        alt: "QR kód: vialongevita.com/cs/stahnout",
      }
    : {
        title: "Keep the ViaLongeVita app at hand",
        kicker: "ViaLongeVita app",
        lead: "Add the app to your home screen — without the App Store or Google Play, and without filling your phone. Plate (meals from a photo) and Journal (habits) stay one tap away.",
        btn: "Add to Home Screen",
        qrTitle: "QR code for your phone",
        qrText: "Scan with your camera. This page opens with three short steps.",
        helpTitle: "Three steps",
        android: "<strong>Android:</strong> 1) tap the three dots in the browser → 2) Add to Home screen / Install app → 3) confirm.",
        ios: "<strong>iPhone and iPad (Safari):</strong> 1) Share (square with arrow) → 2) Add to Home Screen → 3) Add.",
        desktop: "<strong>Computer (Chrome / Edge):</strong> the button above, or the install icon in the address bar.",
        open: "Open the magazine in your browser",
        alt: "QR code: vialongevita.com/en/download",
      };
  const html = `<!doctype html><html lang="${lang}" data-site="vialongevita"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${t.title} | ViaLongeVita</title><meta name="description" content="${t.lead}"/><link rel="canonical" href="${url}"/><link rel="alternate" hreflang="cs" href="https://vialongevita.com/cs/stahnout"/><link rel="alternate" hreflang="en" href="https://vialongevita.com/en/download"/>${VLV_INSTALL_HEAD(lang)}<meta name="vlv-qa" content="app-download-2026-12-11"/>
<style>body{margin:0;background:#f6f1e7;color:#1c140c;font:18px/1.55 Georgia,serif}
${VLV_CHROME_CSS}
.vlv-install{max-width:44rem;margin:0 auto;padding:2rem 1.25rem 3rem}
.vlv-install .kicker{margin:0;font:600 .75rem/1.2 system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#8a6a2f}
.vlv-install h1{margin:.35rem 0 .75rem;font-size:clamp(1.7rem,5vw,2.4rem);line-height:1.15}
.vlv-install-hero{display:flex;gap:1rem;align-items:center;margin:1.25rem 0}
.vlv-install-hero img{width:72px;height:72px;border-radius:18px;box-shadow:0 4px 14px rgba(7,13,24,.2)}
.vlv-install-btn{display:inline-flex;align-items:center;justify-content:center;gap:.5rem;min-width:12rem;padding:1rem 1.75rem;border:0;border-radius:999px;background:#070d18;color:#f6f1e7;font:700 1.15rem/1 system-ui,sans-serif;cursor:pointer;text-decoration:none}
.vlv-install-btn:focus-visible{outline:3px solid #c9a227;outline-offset:3px}
.vlv-install-status{margin:.75rem 0 0;font:.95rem/1.4 system-ui,sans-serif;color:#2f5d3a}
.vlv-install-grid{display:grid;gap:1.25rem;margin-top:2rem}
@media(min-width:720px){.vlv-install-grid{grid-template-columns:240px 1fr}}
.vlv-install-card{background:#fff;border:1px solid rgba(176,141,62,.35);border-radius:16px;padding:1.25rem}
.vlv-install-card h2{margin:0 0 .5rem;font-size:1.15rem}
.vlv-install-qr{display:block;width:100%;max-width:200px;height:auto;margin:0 auto .75rem;image-rendering:pixelated}
.vlv-install-url{display:block;text-align:center;font:.85rem/1.3 system-ui,sans-serif;color:#5c4a32;word-break:break-all}
.vlv-install-card ul{margin:0;padding-left:1.1rem}.vlv-install-card li{margin:.45rem 0;font-size:1rem}
#vlv-install-help[data-open="1"]{border-color:#c9a227;box-shadow:0 0 0 3px rgba(201,162,39,.25)}
html[data-vlv-os="ios"] li[data-os="ios"],html[data-vlv-os="android"] li[data-os="android"],html[data-vlv-os="desktop"] li[data-os="desktop"]{font-weight:600}
.vlv-install a{color:#8a6a2f}</style></head>
<body>${vlvChromeHeader(lang)}<main class="vlv-install" data-vlv-install-page="${lang}">
<p class="kicker">${t.kicker}</p>
<h1>${t.title}</h1>
<p>${t.lead}</p>
<div class="vlv-install-hero"><img src="/assets/vialongevita/icon-192.png" alt="" width="72" height="72"/><button type="button" class="vlv-install-btn" data-vlv-install="1">${t.btn}</button></div>
<p class="vlv-install-status" data-vlv-install-status="1" role="status" aria-live="polite" hidden></p>
<div class="vlv-install-grid">
<section class="vlv-install-card" id="qr" aria-label="${t.qrTitle}"><h2>${t.qrTitle}</h2><img class="vlv-install-qr" src="${qr}" alt="${t.alt}" width="200" height="200"/><p style="margin:0 0 .5rem;font-size:.95rem">${t.qrText}</p><a class="vlv-install-url" href="${url}">${url.replace("https://", "")}</a></section>
<section class="vlv-install-card" id="vlv-install-help" aria-label="${t.helpTitle}"><h2>${t.helpTitle}</h2><ul><li data-os="android">${t.android}</li><li data-os="ios">${t.ios}</li><li data-os="desktop">${t.desktop}</li></ul><p style="margin:1rem 0 0"><a href="/${lang}">${t.open}</a></p></section>
</div></main>${vlvChromeFooter(lang)}${vlvInstallScript(lang)}</body></html>`;
  return new Response(html, {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=300, must-revalidate",
      "x-vlv-install": lang,
      "x-vlv-static-overlay": "1",
    },
  });
}

/** Home shells: expand “how to add to home screen” + real QR for vialongevita.com (no dead QR link). */
function wireHomeInstall(html, lang) {
  const L = lang === "en" ? "en" : "cs";
  let out = String(html || "");
  if (!/rel="manifest"/i.test(out) && /<\/head>/i.test(out)) out = out.replace(/<\/head>/i, `${VLV_INSTALL_HEAD(L)}</head>`);
  const card = homeInstallExpand(L);
  if (/data-vlv-home-install="1"/.test(out)) {
    out = out.replace(/<aside data-vlv-home-install="1"[\s\S]*?<\/aside>/i, card);
  } else if (/<nav class="vlv-desks"[\s\S]*?<\/nav>/i.test(out)) {
    out = out.replace(/(<nav class="vlv-desks"[\s\S]*?<\/nav>)/i, `$1${card}`);
  } else if (/<main\b[^>]*>/i.test(out)) {
    out = out.replace(/(<main\b[^>]*>)/i, `$1${card}`);
  }
  return out;
}

const LEGAL_REDIRECTS = {
  "/podminky": "/cs/terms",
  "/obchodni-podminky": "/cs/terms",
  "/cs/obchodni-podminky": "/cs/terms",
  "/en/obchodni-podminky": "/en/terms",
  "/cs/podminky": "/cs/terms",
  "/en/podminky": "/en/terms",
  "/cs/vop": "/cs/terms",
  "/terms": "/en/terms",
  "/vop": "/cs/terms",
  "/ochrana-udaju": "/cs/privacy",
  "/ochrana-soukromi": "/cs/privacy",
  "/cs/ochrana-soukromi": "/cs/privacy",
  "/en/ochrana-soukromi": "/en/privacy",
  "/cs/ochrana-udaju": "/cs/privacy",
  "/en/ochrana-udaju": "/en/privacy",
  "/cs/gdpr": "/cs/privacy",
  "/en/gdpr": "/en/privacy",
  "/privacy": "/en/privacy",
  "/gdpr": "/cs/privacy",
  "/advertise": "/cs/inzerce",
  "/cs/advertise": "/cs/inzerce",
  "/en/advertise": "/en/inzerce",
  "/en-us/advertise": "/en/inzerce",
};

const VLV_DESKS = [
  { slug: "spanek", cs: "Spánek", en: "Sleep", words: "spanek spat sleep noc night insomnie" },
  { slug: "pohyb", cs: "Pohyb", en: "Movement", words: "pohyb cviceni sport movement exercise fitness chuze" },
  // Jídlo + Výživa merged into one reader-facing desk (Výživa / Nutrition).
  { slug: "vyziva", cs: "Výživa a Štíhlý talíř", en: "Nutrition and the slim plate", words: "vyziva nutrition protein vitamin jidlo strava food diet jist talir" },
  { slug: "starnuti", cs: "Zdravé stárnutí", en: "Healthy aging", words: "starnuti dlouhovekost longevity aging ageing healthspan senior" },
  { slug: "prevence", cs: "Prevence", en: "Prevention", words: "prevence prevention screening" },
  { slug: "aktuality", cs: "Aktuality", en: "News", words: "aktuality novinky news" },
];

function foldText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function htmlEscape(value) {
  return String(value || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function isSearchPath(path) {
  return path === "/cs/search" || path === "/en/search" || path === "/en-us/search";
}

// MagAZINE search returns no rows on Free; index the static listing + rubrika shells instead.
async function serveSearchPage(request, env, path) {
  const lang = path.startsWith("/en") ? "en" : "cs";
  const cs = lang === "cs";
  const url = new URL(request.url);
  const q = String(url.searchParams.get("q") || "").trim().slice(0, 80);
  const shells = [
    cs ? "/_vlv/cs/clanky.html" : "/_vlv/en/articles.html",
    ...VLV_DESKS.map((d) => `/_vlv/${lang}/rubrika-${d.slug}.html`),
    `/_vlv/${lang}/rubrika-jidlo.html`, // merged into Výživa; still index the old shell
  ];
  const pages = await Promise.all(shells.map((s) => fetchStaticHtml(env, s)));
  const items = new Map();
  const vyzivaDesk = VLV_DESKS.find((d) => d.slug === "vyziva");
  pages.forEach((html, i) => {
    let desk = null;
    if (i > 0 && i <= VLV_DESKS.length) desk = VLV_DESKS[i - 1];
    else if (i > VLV_DESKS.length) desk = vyzivaDesk; // legacy jidlo shell → Výživa
    for (const m of String(html || "").matchAll(/<a href="(\/(?:cs|en)\/article\/[^"#?]+)"[^>]*>[\s\S]*?<h[23][^>]*>([\s\S]*?)<\/h[23]>/g)) {
      const title = m[2].replace(/<[^>]+>/g, "").trim();
      const item = items.get(m[1]) || { href: m[1], title, desks: [] };
      if (desk && !item.desks.includes(desk)) item.desks.push(desk);
      items.set(m[1], item);
    }
  });
  // KV editorial articles — searchable with desk tags
  try {
    const kvArts = await listKvArticles(env);
    for (const a of kvArts) {
      const href = `/${lang}/article/${a.slug}`;
      const desk =
        VLV_DESKS.find((d) => d.slug === a.rubrika || (a.rubrika === "jidlo" && d.slug === "vyziva")) || vyzivaDesk;
      const item = items.get(href) || { href, title: a.title, desks: [] };
      if (desk && !item.desks.includes(desk)) item.desks.push(desk);
      item.title = a.title || item.title;
      items.set(href, item);
    }
  } catch {
    /* KV optional */
  }
  const tokens = foldText(q).split(/[^a-z0-9]+/).filter((t) => t.length > 1);
  const deskHits = tokens.length ? VLV_DESKS.filter((d) => tokens.some((t) => foldText(`${d.cs} ${d.en} ${d.words}`).includes(t))) : [];
  const results = tokens.length
    ? [...items.values()].filter((it) => {
        const hay = foldText(`${it.title} ${it.href.replace(/[-/]/g, " ")} ${it.desks.map((d) => `${d.cs} ${d.en} ${d.words}`).join(" ")}`);
        return tokens.every((t) => hay.includes(t));
      })
    : [];
  const chips = (deskHits.length ? deskHits : VLV_DESKS)
    .map((d) => `<a class="vlv-search-chip" href="/${lang}/rubrika/${d.slug}">${cs ? d.cs : d.en}</a>`)
    .join("");
  const list = results
    .map((it) => `<li><a href="${it.href}"><strong>${htmlEscape(it.title)}</strong>${it.desks.length ? `<span>${it.desks.map((d) => (cs ? d.cs : d.en)).join(" · ")}</span>` : ""}</a></li>`)
    .join("");
  const t = cs
    ? { title: "Hledat v magazínu", ph: "Spánek, pohyb, jídlo, stárnutí…", btn: "Hledat", none: "Tomuto dotazu neodpovídá žádný článek. Zkuste rubriku:", found: (n) => `${n} ${n === 1 ? "článek" : n < 5 ? "články" : "článků"}`, desks: "Rubriky", all: "Všechny články" }
    : { title: "Search the magazine", ph: "Sleep, movement, food, aging…", btn: "Search", none: "No article matches this search. Try a desk:", found: (n) => `${n} ${n === 1 ? "article" : "articles"}`, desks: "Desks", all: "All articles" };
  const body = `<main class="vlv-search"><p class="vlv-kicker">ViaLongeVita</p><h1>${t.title}</h1>
<form method="get" action="/${lang}/search" role="search"><input type="search" name="q" value="${htmlEscape(q)}" placeholder="${t.ph}" aria-label="${t.title}"/><input type="hidden" name="z" value="vlv"/><button type="submit">${t.btn}</button></form>
${q ? (results.length ? `<p class="vlv-search-count">${t.found(results.length)}</p><ul class="vlv-search-results">${list}</ul>` : `<p class="vlv-search-count">${t.none}</p>`) : ""}
<p class="vlv-kicker" style="margin-top:1.75rem">${t.desks}</p><nav class="vlv-search-chips" aria-label="${t.desks}">${chips}</nav>
<p style="margin-top:1.5rem"><a href="${cs ? "/cs/clanky" : "/en/articles"}">${t.all}</a></p></main>`;
  const html = `<!doctype html><html lang="${lang}" data-site="vialongevita"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${t.title} | ViaLongeVita</title><meta name="robots" content="noindex,follow"/><style>${VLV_CHROME_CSS}
body{margin:0;background:#f6f1e7;color:#1c140c;font:18px/1.55 Georgia,"Times New Roman",serif}
.vlv-search{max-width:44rem;margin:0 auto;padding:2rem 1.25rem 3rem}
.vlv-kicker{margin:0 0 .4rem;font:.72rem/1.2 system-ui,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#5c4a32}
.vlv-search h1{margin:0 0 1rem;font-size:clamp(1.8rem,4.5vw,2.3rem);line-height:1.15}
.vlv-search form{display:flex;gap:.5rem;flex-wrap:wrap}
.vlv-search input[type=search]{flex:1 1 16rem;padding:.8rem .9rem;border:1px solid rgba(28,20,12,.25);border-radius:10px;font:1.05rem system-ui,sans-serif;background:#fff}
.vlv-search button{padding:.8rem 1.3rem;border:0;border-radius:999px;background:#0B0F17;color:#f6f1e7;font:700 1rem system-ui,sans-serif;cursor:pointer}
.vlv-search-count{margin:1.25rem 0 .5rem;font:.95rem system-ui,sans-serif;color:#5c4a32}
.vlv-search-results{list-style:none;margin:0;padding:0;display:grid;gap:.75rem}
.vlv-search-results a{display:block;padding:1rem 1.1rem;background:#fff;border:1px solid rgba(176,141,62,.35);border-radius:12px;color:inherit;text-decoration:none}
.vlv-search-results strong{display:block;font-size:1.08rem;line-height:1.3}
.vlv-search-results span{display:block;margin-top:.35rem;font:.8rem system-ui,sans-serif;letter-spacing:.05em;text-transform:uppercase;color:#8a6a2f}
.vlv-search-chips{display:flex;flex-wrap:wrap;gap:.5rem}
.vlv-search-chip{padding:.45rem .9rem;border:1px solid rgba(28,20,12,.2);border-radius:999px;background:#fff;color:#1c140c;text-decoration:none;font:.95rem system-ui,sans-serif}
.vlv-search a{color:#8a6a2f}.vlv-search .vlv-search-chip,.vlv-search-results a{color:#1c140c}</style></head><body>${vlvChromeHeader(lang)}${body}${vlvChromeFooter(lang)}</body></html>`;
  const headers = new Headers({
    "content-type": "text/html; charset=utf-8",
    "cache-control": "public, max-age=120",
    "x-vlv-search": String(results.length),
    "x-vlv-static-overlay": "1",
  });
  if (request.method === "HEAD") return new Response(null, { status: 200, headers });
  return new Response(addVlvDownloadNavLink(html, lang, env), { status: 200, headers });
}

// /{lang}/vialongevita/<desk> only ever rendered the thin "Číslo se načítá" fallback on Free.
function vlvSectionAlias(path) {
  const m = String(path || "").match(
    /^\/(cs|en)\/vialongevita\/(spanek|pohyb|jidlo|vyziva|starnuti|prevence|aktuality|clanky|articles|predplatne|stahnout|download)$/
  );
  if (!m) return null;
  const [, lang, part] = m;
  if (part === "clanky" || part === "articles") return lang === "en" ? "/en/articles" : "/cs/clanky";
  if (part === "predplatne") return `/${lang}/predplatne`;
  if (part === "stahnout" || part === "download") return lang === "en" ? "/en/download" : "/cs/stahnout";
  return `/${lang}/rubrika/${part}`;
}

function isRubrikaPath(pathname) {
  const path = String(pathname || "").replace(/\/$/, "") || "/";
  return /^\/(cs|en|en-us)\/rubrika\/(spanek|pohyb|jidlo|vyziva|starnuti|prevence|aktuality)$/.test(path);
}

function isListingPath(pathname) {
  const path = String(pathname || "").replace(/\/$/, "") || "/";
  return (
    path === "/cs/clanky" ||
    path === "/en/clanky" ||
    path === "/en/articles" ||
    path === "/cs/magazin" ||
    path === "/en/magazine"
  );
}

async function fetchStaticHtml(env, shellPath) {
  try {
    let upstream = null;
    if (env && env.STATIC) {
      upstream = await env.STATIC.fetch(
        new Request(`https://vialongevita.com${shellPath}`, {
          method: "GET",
          headers: { accept: "text/html", "cache-control": "no-cache" },
        })
      );
    }
    if (!upstream || !upstream.ok) {
      upstream = await fetch(`https://vialongevita.com${shellPath}`, {
        method: "GET",
        headers: { "cache-control": "no-cache", accept: "text/html" },
        cf: { cacheTtl: 0, cacheEverything: false },
      });
    }
    if (upstream && upstream.ok) {
      const html = await upstream.text();
      if (html && html.length > 200) return html;
    }
  } catch {
    /* ignore */
  }
  return null;
}

async function serveArticleShell(request, env, articleHref, locale, ctx) {
  const lang = locale === "en" ? "en" : "cs";
  const slug = articleSlug(articleHref);
  if (!slug) return null;
  const candidates = [`/_vlv/${lang}/article-${slug}.html`, `/_vlv/${lang}/article/${slug}.html`];
  let html = null;
  for (const shellPath of candidates) {
    html = await fetchStaticHtml(env, shellPath);
    if (html) break;
  }
  if (!html) return null;
  html = fixVlvArticleChrome(html, lang);
  html = upgradeArticleShellPaywall(html, articleHref, lang, env);
  html = injectClinicPartnerBox(html, lang);
  const headers = new Headers({
    "content-type": "text/html; charset=utf-8",
    // Short TTL so PRO paywall copy refreshes after pricing deploys.
    "cache-control": "public, s-maxage=60, stale-while-revalidate=600",
    "x-vlv-gate": "locked",
    "x-vlv-article-shell": "1",
    "x-vlv-static-overlay": "1",
    "x-vlv-html-cache": "shell",
    "x-vlv-clinic-box": "1",
  });
  if (request.method === "HEAD") return new Response(null, { status: 200, headers });
  const response = new Response(html, { status: 200, headers });
  if (ctx && (request.method === "GET" || request.method === "HEAD")) {
    try {
      ctx.waitUntil(caches.default.put(articleCacheKey(articleHref), response.clone()));
    } catch {
      /* Cache API optional on Free */
    }
  }
  if (env && env.ACCESS) {
    try {
      await env.ACCESS.put(lockedKvKey(lang, slug), html, { expirationTtl: 600 });
    } catch {
      /* Free KV write budget */
    }
  }
  return response;
}

async function serveRubrikaShell(request, env, pathname) {
  const path = String(pathname || "").replace(/\/$/, "") || "/";
  const m = path.match(/^\/(cs|en|en-us)\/rubrika\/(spanek|pohyb|jidlo|vyziva|starnuti|prevence|aktuality)$/);
  if (!m) return null;
  const lang = m[1].startsWith("en") ? "en" : "cs";
  const slug = m[2];
  // Flat ASSETS keys — nested `/_vlv/{lang}/rubrika/*.html` 404'd on Workers Assets.
  const candidates = [`/_vlv/${lang}/rubrika-${slug}.html`, `/_vlv/${lang}/rubrika/${slug}.html`];
  let html = null;
  for (const shellPath of candidates) {
    try {
      let upstream = null;
      if (env && env.STATIC) {
        upstream = await env.STATIC.fetch(
          new Request(`https://vialongevita.com${shellPath}`, {
            method: "GET",
            headers: { accept: "text/html", "cache-control": "no-cache" },
          })
        );
      }
      if (!upstream || !upstream.ok) {
        upstream = await fetch(`https://vialongevita.com${shellPath}`, {
          method: "GET",
          headers: { "cache-control": "no-cache", accept: "text/html" },
          cf: { cacheTtl: 0, cacheEverything: false },
        });
      }
      if (upstream && upstream.ok) {
        html = await upstream.text();
        if (html && html.length > 200) break;
        html = null;
      }
    } catch {
      /* try next */
    }
  }
  if (!html) {
    // Last-resort inline shell when ASSETS lag behind deploy.
    const title =
      {
        spanek: lang === "cs" ? "Spánek" : "Sleep",
        pohyb: lang === "cs" ? "Pohyb" : "Movement",
        jidlo: lang === "cs" ? "Jídlo" : "Food",
        vyziva: lang === "cs" ? "Výživa" : "Nutrition",
        starnuti: lang === "cs" ? "Zdravé stárnutí" : "Healthy aging",
        prevence: lang === "cs" ? "Prevence" : "Prevention",
        aktuality: lang === "cs" ? "Aktuality" : "News",
      }[slug] || slug;
    html = `<!doctype html><html lang="${lang}" data-site="vialongevita"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${title} | ViaLongeVita</title></head><body>${vlvChromeHeader(lang)}<main style="max-width:44rem;margin:auto;padding:2rem 1.25rem"><p class="muted">${lang === "cs" ? "Rubrika" : "Desk"}</p><h1>${title}</h1><p><a href="/${lang}">${lang === "cs" ? "Zpět na číslo" : "Back to issue"}</a></p></main>${vlvChromeFooter(lang)}</body></html>`;
  }
  html = fixVlvArticleChrome(html, lang);
  html = await injectKvIntoListingHtml(html, env, { lang, rubrika: slug === "jidlo" ? "vyziva" : slug });
  const headers = new Headers({
    "content-type": "text/html; charset=utf-8",
    "cache-control": "public, max-age=60, must-revalidate",
    "x-vlv-rubrika": "1",
    "x-vlv-footer": "1",
    "x-vlv-static-overlay": "1",
    "x-vlv-kv-merge": "1",
  });
  if (request.method === "HEAD") return new Response(null, { status: 200, headers });
  return new Response(html, { status: 200, headers });
}

function feedEsc(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Sitemap + RSS: MagAZINE upstream + all KV ACCESS articles. */
async function serveVlvFeeds(path, env) {
  const kv = await listKvArticles(env);
  let upstreamXml = "";
  try {
    if (env?.MAGAZINE) {
      const up = await env.MAGAZINE.fetch(
        new Request(`https://vialongevita.com${path}`, {
          method: "GET",
          headers: { accept: "application/xml, application/rss+xml, text/xml, */*" },
        })
      );
      if (up && up.ok) upstreamXml = await up.text();
    }
  } catch {
    upstreamXml = "";
  }

  if (path === "/sitemap.xml") {
    const kvUrls = kv.map((a) => ({
      loc: a.url || `${ORIGIN}/cs/article/${a.slug}`,
      lastmod: String(a.publishedAt || "").slice(0, 10) || new Date().toISOString().slice(0, 10),
    }));
    if (upstreamXml && /<urlset[\s>]/i.test(upstreamXml)) {
      let xml = upstreamXml;
      for (const u of kvUrls) {
        if (xml.includes(u.loc)) continue;
        xml = xml.replace(
          /<\/urlset>/i,
          `<url><loc>${feedEsc(u.loc)}</loc><lastmod>${feedEsc(u.lastmod)}</lastmod></url>\n</urlset>`
        );
      }
      return new Response(xml, {
        headers: {
          "content-type": "application/xml; charset=utf-8",
          "cache-control": "public, max-age=900",
          "x-vlv-kv-sitemap": String(kvUrls.length),
        },
      });
    }
    const staticUrls = [
      `${ORIGIN}/cs`,
      `${ORIGIN}/en`,
      `${ORIGIN}/cs/magazin`,
      `${ORIGIN}/cs/predplatne`,
      `${ORIGIN}/cs/search`,
      ...VLV_DESKS.map((d) => `${ORIGIN}/cs/rubrika/${d.slug}`),
    ];
    const urls = [
      ...staticUrls.map((loc) => ({ loc, lastmod: new Date().toISOString().slice(0, 10) })),
      ...kvUrls,
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `<url><loc>${feedEsc(u.loc)}</loc><lastmod>${feedEsc(u.lastmod)}</lastmod></url>`)
      .join("\n")}\n</urlset>`;
    return new Response(xml, {
      headers: {
        "content-type": "application/xml; charset=utf-8",
        "cache-control": "public, max-age=900",
        "x-vlv-kv-sitemap": String(kvUrls.length),
      },
    });
  }

  // RSS / feed — endpoint already exists via MagAZINE growth; merge KV items.
  if (upstreamXml && /<channel[\s>]/i.test(upstreamXml)) {
    let xml = upstreamXml;
    for (const a of kv) {
      const link = a.url || `${ORIGIN}/cs/article/${a.slug}`;
      if (xml.includes(link)) continue;
      const item = `<item><title>${feedEsc(a.title)}</title><link>${feedEsc(link)}</link><guid>${feedEsc(link)}</guid><pubDate>${feedEsc(
        new Date(a.publishedAt || Date.now()).toUTCString()
      )}</pubDate><description>${feedEsc(a.title)}</description></item>`;
      xml = xml.replace(/<\/channel>/i, `${item}</channel>`);
    }
    return new Response(xml, {
      headers: {
        "content-type": "application/rss+xml; charset=utf-8",
        "cache-control": "public, max-age=900",
        "x-vlv-kv-rss": String(kv.length),
      },
    });
  }
  const items = kv
    .slice(0, 40)
    .map((a) => {
      const link = a.url || `${ORIGIN}/cs/article/${a.slug}`;
      return `<item><title>${feedEsc(a.title)}</title><link>${feedEsc(link)}</link><guid>${feedEsc(link)}</guid><pubDate>${feedEsc(
        new Date(a.publishedAt || Date.now()).toUTCString()
      )}</pubDate><description>${feedEsc(a.title)}</description></item>`;
    })
    .join("");
  const rss = `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>ViaLongeVita</title><link>${ORIGIN}/cs</link><description>Magazín o spánku, pohybu, výživě a zdravém stárnutí.</description><language>cs</language>${items}</channel></rss>`;
  return new Response(rss, {
    headers: {
      "content-type": "application/rss+xml; charset=utf-8",
      "cache-control": "public, max-age=900",
      "x-vlv-kv-rss": String(kv.length),
    },
  });
}

const vlvPayWorker = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, "") || "/";

    if (url.hostname === "www.vialongevita.com") {
      url.hostname = "vialongevita.com";
      url.protocol = "https:";
      return Response.redirect(url.toString(), 308);
    }

    const installTarget = INSTALL_REDIRECTS[path];
    if (installTarget && (request.method === "GET" || request.method === "HEAD")) {
      const dest = new URL(request.url);
      dest.hostname = "vialongevita.com";
      dest.pathname = installTarget;
      return Response.redirect(dest.toString(), 302);
    }
    const installLang = installPagePath(path);
    if (installLang && (request.method === "GET" || request.method === "HEAD")) {
      const response = installPage(installLang);
      if (request.method === "HEAD") return new Response(null, { status: 200, headers: response.headers });
      return response;
    }

    const deskAlias = vlvSectionAlias(path);
    if (deskAlias && (request.method === "GET" || request.method === "HEAD")) {
      const dest = new URL(request.url);
      dest.hostname = "vialongevita.com";
      dest.pathname = deskAlias;
      return Response.redirect(dest.toString(), 301);
    }

    const legalTarget = LEGAL_REDIRECTS[path];
    if (legalTarget && (request.method === "GET" || request.method === "HEAD")) {
      const dest = new URL(request.url);
      dest.hostname = "vialongevita.com";
      dest.pathname = legalTarget;
      return Response.redirect(dest.toString(), 308);
    }

    // Legacy CS `/clanek/` alias → canonical `/article/` (static shells + Free cache keys).
    if ((request.method === "GET" || request.method === "HEAD") && /^\/(cs|en)\/clanek\/[a-z0-9-]+$/.test(path)) {
      const dest = new URL(request.url);
      dest.hostname = "vialongevita.com";
      dest.pathname = path.replace(/\/clanek\//, "/article/");
      return Response.redirect(dest.toString(), 308);
    }

    // Editorial KV articles (cron-published) — before MagAZINE / static shells.
    if ((request.method === "GET" || request.method === "HEAD") && /^\/(cs|en)\/article\/[a-z0-9-]+$/i.test(path)) {
      const kvArt = await serveKvArticle(request, env, path);
      if (kvArt) return kvArt;
    }

    // Sitemap + RSS — merge MagAZINE feed with KV ACCESS articles.
    if (
      (request.method === "GET" || request.method === "HEAD") &&
      (path === "/sitemap.xml" || path === "/rss.xml" || path === "/feed.xml" || path === "/feed-cs.xml")
    ) {
      const feed = await serveVlvFeeds(path, env);
      if (request.method === "HEAD") return new Response(null, { status: 200, headers: feed.headers });
      return feed;
    }

    if (path === "/robots.txt" && (request.method === "GET" || request.method === "HEAD")) {
      const body = `User-agent: Googlebot
Allow: /

User-agent: SeznamBot
Allow: /

User-agent: GPTBot
Disallow: /

User-agent: CCBot
Disallow: /

User-agent: Bytespider
Disallow: /

User-agent: ClaudeBot
Disallow: /

User-agent: Amazonbot
Disallow: /

User-agent: Applebot-Extended
Disallow: /

User-agent: *
Allow: /

Sitemap: https://vialongevita.com/sitemap.xml
`;
      return new Response(request.method === "HEAD" ? null : body, {
        status: 200,
        headers: {
          "content-type": "text/plain; charset=utf-8",
          "cache-control": "public, max-age=3600",
          "x-robots-tag": "noai, noimageai",
        },
      });
    }

    if (
      (request.method === "POST" || request.method === "OPTIONS") &&
      (path === "/api/vlv/calculate-plate" || path === "/api/vlv/calculate_plate")
    ) {
      return handleCalculatePlate(request, env);
    }
    if (request.method === "POST" && path === "/api/vlv/b2b-lead") {
      return handleB2bLeadApi(request, env);
    }

    if ((request.method === "GET" || request.method === "HEAD") && path === "/api/vlv/checkout") {
      const response = await checkout(request, env);
      if (request.method === "HEAD") return new Response(null, { status: response.status, headers: response.headers });
      return response;
    }
    if ((request.method === "GET" || request.method === "HEAD") && path === "/api/vlv/paid") {
      return paidReturn(request, env);
    }
    if ((request.method === "GET" || request.method === "HEAD") && path === "/api/vlv/protocol-paid") {
      return protocolPaidReturn(request, env);
    }
    if (request.method === "POST" && path === "/api/checkout/protocol") {
      return protocolCheckoutApi(request, env);
    }
    if ((request.method === "GET" || request.method === "HEAD") && path === "/api/checkout/protocol/return") {
      return protocolPaidReturn(request, env);
    }
    if (
      request.method === "POST" &&
      (path === "/api/vlv/stripe-webhook" || path === "/api/vlv/webhook")
    ) {
      return stripeWebhook(request, env);
    }
    if ((request.method === "GET" || request.method === "HEAD") && path === "/api/vlv/billing-portal") {
      return billingPortal(request, env);
    }
    if ((request.method === "GET" || request.method === "HEAD") && path === "/api/vlv/stripe-health") {
      return stripeHealth(env);
    }
    // MagAZINE pricing hreflang points at /sk|/pl|/de|/en-us/predplatne — those either
    // hit OpenNext 1101/1102 or 404. Keep subscribe on the native cs/en edge shell.
    if (
      (request.method === "GET" || request.method === "HEAD") &&
      (path === "/en-us/predplatne" || /^\/(sk|pl|de)\/predplatne$/.test(path))
    ) {
      const dest = path.startsWith("/en-us/") ? `${ORIGIN}/en/predplatne` : `${ORIGIN}/cs/predplatne`;
      return Response.redirect(dest, 302);
    }
    if (
      (request.method === "GET" || request.method === "HEAD") &&
      (path === "/cs/protokol-overovani" || path === "/en/verification-protocol")
    ) {
      const locale = path.startsWith("/en") ? "en" : "cs";
      const cs = locale !== "en";
      const response = page(
        cs ? "Protokol ověřování" : "Verification protocol",
        `<h1>${cs ? "Jak vznikají naše doporučení" : "How our recommendations are made"}</h1>
<p>${cs ? "Výpočty příjmu a texty Metody Štíhlý talíř vycházejí z veřejných zdrojů WHO, EFSA a českého NZIP a z recenzovaných studií indexovaných v PubMed. Neuvádíme jména lékařů v reklamě." : "Intake calculations and Slim Plate Method copy come from public WHO, EFSA, and Czech NZIP sources and from peer-reviewed studies indexed in PubMed. We do not put doctor names in ads."}</p>
<p>${cs ? "Každý praktický tip má oporu ve střízlivých veřejných doporučeních — bez zázračných slibů a bez nahrazování vyšetření." : "Every practical tip rests on sober public guidance — no miracle claims and no substitute for a clinical visit."}</p>
<p class="muted"><a href="/${locale}">${cs ? "Zpět na magazín" : "Back to the magazine"}</a></p>`,
        locale,
        env
      );
      if (request.method === "HEAD") return new Response(null, { status: response.status, headers: response.headers });
      return response;
    }
    if (request.method === "POST" && path === "/api/vlv/quiz-diagnosis") {
      return handleQuizDiagnosis(request);
    }
    if (
      (request.method === "GET" || request.method === "HEAD") &&
      (path === "/cs/kvizy" || path === "/en/kvizy" || path === "/en/quizzes")
    ) {
      const locale = path.startsWith("/en") ? "en" : "cs";
      const raw = quizPage(locale);
      let html = await raw.text();
      if (!html.includes('data-vlv-chrome="1"')) {
        html = html.replace(/<\/head>/i, `<style id="data-vlv-article-chrome">${VLV_CHROME_CSS}</style></head>`);
        html = html.replace(/<body([^>]*)>/i, `<body$1>${vlvChromeHeader(locale, env)}`);
        html = html.replace(/<\/body>/i, `${vlvChromeFooter(locale)}</body>`);
      }
      const headers = new Headers(raw.headers);
      headers.delete("content-length");
      if (request.method === "HEAD") return new Response(null, { status: 200, headers });
      return new Response(html, { status: 200, headers });
    }
    // Native B2B inzerce landing — clinics, spas, partners (prefer pay over static shell).
    if ((request.method === "GET" || request.method === "HEAD") && isInzerceLandingPath(path)) {
      const locale = path.startsWith("/en") ? "en" : "cs";
      const response = inzerceLandingPage(locale, env);
      if (request.method === "HEAD") return new Response(null, { status: response.status, headers: response.headers });
      return response;
    }
    // Native inzerce form — MagAZINE OpenNext + gate HTML rewrites crashed client RSC ("Connection closed.").
    if (
      (request.method === "GET" || request.method === "HEAD" || request.method === "POST") &&
      isInzerceFormularPath(path)
    ) {
      return handleInzerceFormular(request, env);
    }
    // Native subscribe shell — do not proxy MagAZINE (V27 buttons + OpenNext 1101/1102).
    if (
      (request.method === "GET" || request.method === "HEAD") &&
      (path === "/cs/predplatne" || path === "/en/predplatne" || path === "/en/subscribe" || path === "/cs/subscribe")
    ) {
      const locale = path.startsWith("/en") ? "en" : "cs";
      const response = subscribePage(locale, env);
      if (request.method === "HEAD") return new Response(null, { status: response.status, headers: response.headers });
      return response;
    }
    if (request.method === "POST" && path === "/api/newsletter/subscribe") return newsletterSubscribe(request, env);
    if ((request.method === "GET" || request.method === "POST") && path === "/api/vlv/cron/magazine-mail") {
      const secret = String(env.CRON_SECRET || env.VLV_CRON_SECRET || env.VLV_STRIPE_WEBHOOK_SECRET || env.STRIPE_WEBHOOK_SECRET || "").trim();
      const auth = String(request.headers.get("authorization") || "");
      const token = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "";
      // Require Bearer secret — never allow open magazine blast (and never accept ?secret= in URL logs).
      if (!secret || token !== secret) return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
      const result = await dispatchReadyIssues(env);
      return Response.json(result, { status: result.ok ? 200 : 500 });
    }
    if ((request.method === "GET" || request.method === "POST") && path === "/api/vlv/editorial-publish") {
      const secret = String(env.CRON_SECRET || env.VLV_CRON_SECRET || env.VLV_STRIPE_WEBHOOK_SECRET || env.STRIPE_WEBHOOK_SECRET || "").trim();
      const auth = String(request.headers.get("authorization") || "");
      const token = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "";
      if (!secret || token !== secret) return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
      let opts = {};
      if (request.method === "POST") {
        try {
          const body = await request.json();
          if (body && typeof body === "object") {
            if (body.topicId) opts.topicId = String(body.topicId);
            if (body.slug) opts.slug = String(body.slug);
            if (body.patchMedia) opts.patchMedia = true;
          }
        } catch {
          opts = {};
        }
      } else if (new URL(request.url).searchParams.get("patchMedia") === "1") {
        opts.patchMedia = true;
        const s = new URL(request.url).searchParams.get("slug");
        if (s) opts.slug = s;
      }
      if (opts.patchMedia) {
        const result = await patchKvArticlesMedia(env, { slug: opts.slug });
        return Response.json(result, { status: result.ok ? 200 : 500 });
      }
      const result = await runEditorialPublish(env, opts);
      return Response.json(result, { status: result.ok ? 200 : 500 });
    }

    if (path === "/cs/dopis" || path === "/en/dopis") return letterPage(request, env);
    if (
      (request.method === "GET" || request.method === "HEAD") &&
      (path === "/cs/tipy-odhlasit" || path === "/en/tipy-odhlasit" || path === "/en/unsubscribe-tips")
    ) {
      return tipsUnsubscribePage(request, env);
    }

    if (isAccountPath(path)) {
      if (path.endsWith("/odhlasit") || path.endsWith("/logout")) return logout(request, env);
      if (path.includes("zapomenute-heslo") || path.endsWith("/forgot-password")) return forgotPage(request, env);
      if (path.includes("nove-heslo") || path.endsWith("/new-password")) return newPasswordPage(request, env);
      if (path.includes("prihlaseni") || path.endsWith("/login")) return loginPage(request, env);
      return accountPage(request, env);
    }

    if ((request.method === "GET" || request.method === "HEAD") && isVlvHomePath(path)) {
      const locale = path.startsWith("/en") ? "en" : "cs";
      const home = await serveVlvHomeShell(request, env, locale);
      if (home) return home;
    }

    // /{lang}/o-nas — native About (MagAZINE shell was a thin fallback).
    if (
      (request.method === "GET" || request.method === "HEAD") &&
      (path === "/cs/o-nas" || path === "/en/o-nas" || path === "/en/about" || path === "/cs/about" ||
        path === "/de/o-nas" || path === "/de/about" || path === "/pl/o-nas" || path === "/pl/about")
    ) {
      const locale = path.startsWith("/en") ? "en" : "cs";
      const about = aboutPage(locale);
      if (request.method === "HEAD") return new Response(null, { status: 200, headers: about.headers });
      return about;
    }

    // Privacy/terms — native first so MagAZINE cold starts never show legal-down.
    if ((request.method === "GET" || request.method === "HEAD") && isLegalPath(path)) {
      const locale = path.startsWith("/en") ? "en" : "cs";
      const legal = nativeLegalPage(locale, path.includes("privacy") ? "privacy" : "terms");
      if (request.method === "HEAD") return new Response(null, { status: 200, headers: legal.headers });
      return legal;
    }

    // 301: old quiz nav /{lang}/salon and /{lang}/vialongevita/salon → /{lang}/kvizy
    if ((request.method === "GET" || request.method === "HEAD") && /^\/(cs|en)\/(?:vialongevita\/)?salon$/i.test(path)) {
      const lang = /^\/en\//i.test(path) ? "en" : "cs";
      return Response.redirect(`${ORIGIN}/${lang}/kvizy`, 301);
    }

    // 301: /{lang}/vialongevita → /{lang}; /{lang}/vialongevita/<rest> → /{lang}/<rest>
    // Keep protokoly under /vialongevita/protokoly (existing shells + Stripe return).
    if ((request.method === "GET" || request.method === "HEAD") && /^\/(cs|en|de|pl)\/vialongevita\/?$/.test(path)) {
      const lang = path.match(/^\/(cs|en|de|pl)/i)?.[1]?.toLowerCase() || "cs";
      return Response.redirect(`${ORIGIN}/${lang}`, 301);
    }
    if (
      (request.method === "GET" || request.method === "HEAD") &&
      /^\/(cs|en|de|pl)\/vialongevita\/(?!protokoly(?:\/|$))([a-z0-9/-]+)$/i.test(path)
    ) {
      const m = path.match(/^\/(cs|en|de|pl)\/vialongevita\/(.+)$/i);
      if (m) return Response.redirect(`${ORIGIN}/${m[1].toLowerCase()}/${m[2]}`.replace(/\/$/, ""), 301);
    }

    // 301: demo- slugs → clean article slug
    if ((request.method === "GET" || request.method === "HEAD") && /^\/(cs|en|de|pl)\/article\/demo-[a-z0-9-]+$/i.test(path)) {
      const dest = path.replace(/\/article\/demo-/i, "/article/");
      return Response.redirect(`${ORIGIN}${dest}`, 301);
    }

    // Home nav "Zboží a služby" → B2B Tržiště (employer licences). Clinics stay on /inzerce.
    if ((request.method === "GET" || request.method === "HEAD") && /^\/(cs|en|de|pl)\/vialongevita\/trziste$/.test(path)) {
      const lang = path.match(/^\/(cs|en|de|pl)/i)?.[1]?.toLowerCase() || "cs";
      return Response.redirect(`${ORIGIN}/${lang}/trziste`, 301);
    }

    if (isTrzistePath(path) || path === "/cs/trziste" || path === "/en/trziste") {
      return handleB2bLead(request, env, {
        chromeHeader: vlvChromeHeader,
        chromeFooter: vlvChromeFooter,
      });
    }

    // Legacy partner market shells — keep GET working; prefer native Tržiště above.
    if ((request.method === "GET" || request.method === "HEAD") && isPartneriPath(path)) {
      const locale = path.startsWith("/en") ? "en" : "cs";
      const partneri = await servePartneriShell(request, env, locale);
      if (partneri) return partneri;
    }

    // Rubrika desks — static VLV shells (topic hubs /aktualni-zpravy 500 on Free Workers).
    if ((request.method === "GET" || request.method === "HEAD") && /^\/(cs|en|en-us)\/rubrika\/jidlo$/.test(path)) {
      const lang = path.includes("/en") ? "en" : "cs";
      return Response.redirect(`${ORIGIN}/${lang}/rubrika/vyziva`, 301);
    }
    if ((request.method === "GET" || request.method === "HEAD") && isRubrikaPath(path)) {
      const rubrika = await serveRubrikaShell(request, env, path);
      if (rubrika) return rubrika;
    }

    if ((request.method === "GET" || request.method === "HEAD") && isSearchPath(path)) {
      return serveSearchPage(request, env, path);
    }

    // Article listings — static shells only (MAGAZINE /en/articles returned the magazine home).
    if ((request.method === "GET" || request.method === "HEAD") && isListingPath(path)) {
      const locale = path.startsWith("/en") ? "en" : "cs";
      const listing = await serveListingShell(request, env, locale, "clanky");
      if (listing) return listing;
    }

    if ((request.method === "GET" || request.method === "HEAD") && (path === "/cs" || path.startsWith("/cs/") || path === "/en" || path.startsWith("/en/"))) {
      const gated = await gatePage(request, env, ctx);
      if (gated) {
        if (gated.status === 404) return gated;
        if (request.method === "HEAD") return new Response(null, { status: gated.status, headers: gated.headers });
        return gated;
      }
    }
    if (path.startsWith("/api/")) {
      return magazineApiOrNotFound(request, env);
    }
    // Unmatched paths must not fall through to the legacy magazine 404 HTML.
    if (!(path === "/cs" || path.startsWith("/cs/") || path === "/en" || path.startsWith("/en/"))) {
      const passthrough = await fromMagazine(request, env);
      if (passthrough && passthrough.status >= 300 && passthrough.status < 400) {
        const location = String(passthrough.headers.get("location") || "");
        const legacyHost = legacyPortalSlug() + ".com";
        if (location.toLowerCase().includes(legacyHost)) return vlvNotFoundResponse(localeFromPath(path));
      }
      if (passthrough && passthrough.status < 400) return passthrough;
    }
    return vlvNotFoundResponse(localeFromPath(path));
  },

  async scheduled(event, env, ctx) {
    // Workers Free: one cron slot. Daily 07:00 UTC (= 08:00 Europe/Prague in CET winter,
    // 09:00 CEST summer). Retention always; editorial Mon/Wed/Fri via waitUntil + random offset.
    try {
      await runRetentionDayCron(env);
      const now = new Date(event?.scheduledTime || Date.now());
      if (now.getUTCDay() === 1) {
        await runRetentionMondayCron(env);
      }
      if (now.getUTCDate() === 1) {
        await dispatchReadyIssues(env);
      }
      await scheduleEditorialCron(event, env, ctx);
    } catch {
      /* free cron must never throw the isolate */
    }
  },
};

export default {
  async fetch(request, env, ctx) {
    return brandVlvResponse(await vlvPayWorker.fetch(request, env, ctx), request);
  },
  scheduled(event, env, ctx) {
    return vlvPayWorker.scheduled(event, env, ctx);
  },
};
