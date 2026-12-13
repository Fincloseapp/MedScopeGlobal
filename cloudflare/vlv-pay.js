/**
 * ViaLongeVita Checkout + reading gate + account access.
 * Subscription is tied to the payer e-mail (password after payment).
 * Max 2 devices signed in at once. Secrets never live in this file.
 */
const FREE_RATIO = 0.25;
const MONTH_MAX_AGE = 31 * 86400;
const YEAR_MAX_AGE = 366 * 86400;
const SESS_MAX_AGE = 180 * 86400;
const MAX_SESSIONS = 2;
const STRIPE_TIMEOUT_MS = 12_000;
const ORIGIN = "https://vialongevita.com";
const SESS_COOKIE = "vlv_sess";
const PROTOCOL_PASS_COOKIE = "vlv_protocol_pass";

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
      amount: 2500,
      currency: "czk",
      mode: "subscription",
      interval: "month",
      name: "ViaLongeVita Redakce měsíčně",
      product: "public-month",
      maxAge: MONTH_MAX_AGE,
    },
    year: {
      amount: 25000,
      currency: "czk",
      mode: "subscription",
      interval: "year",
      name: "ViaLongeVita Redakce ročně",
      product: "public-year",
      maxAge: YEAR_MAX_AGE,
    },
  },
  en: {
    article: {
      amount: 80,
      currency: "eur",
      mode: "payment",
      name: "ViaLongeVita — one article",
      product: "article-once",
    },
    month: {
      amount: 100,
      currency: "eur",
      mode: "subscription",
      interval: "month",
      name: "ViaLongeVita monthly",
      product: "public-month",
      maxAge: MONTH_MAX_AGE,
    },
    year: {
      amount: 1000,
      currency: "eur",
      mode: "subscription",
      interval: "year",
      name: "ViaLongeVita yearly",
      product: "public-year",
      maxAge: YEAR_MAX_AGE,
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

function page(title, body, locale = "cs") {
  const lang = locale === "en" ? "en" : "cs";
  return new Response(
    `<!doctype html><html lang="${lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>
body{margin:0;background:#f6f1e7;color:#1c140c;font:18px/1.5 Georgia,serif}
main{max-width:28rem;margin:auto;padding:2.5rem 1.25rem}
a{color:#1c140c} label{display:block;margin:1rem 0 .35rem;font:600 .9rem/1.3 system-ui,sans-serif}
input{width:100%;box-sizing:border-box;padding:.75rem .8rem;border:1px solid #d9cbb6;background:#fffdf8;font:1rem/1.3 Georgia,serif}
button,.btn{display:inline-block;margin-top:1rem;background:#1c140c;color:#fbf7ef;border:0;padding:.85rem 1.1rem;font:700 .95rem/1.2 system-ui,sans-serif;text-decoration:none;cursor:pointer}
.muted{font:.85rem/1.45 system-ui,sans-serif;color:#5c4d3a}
.err{margin:0 0 1rem;padding:.7rem .85rem;background:#f8e8e4;border-left:3px solid #8a3b2f}
.ok{margin:0 0 1rem;padding:.7rem .85rem;background:#f3ecdf;border-left:3px solid #8a6a2f}
</style>
<body><main>${body}</main></body></html>`,
    { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } }
  );
}

function planFrom(url) {
  const locale = (url.searchParams.get("locale") || "cs").toLowerCase().startsWith("en") ? "en" : "cs";
  const kind = String(url.searchParams.get("kind") || "").toLowerCase();
  // Accept plan= as alias — some clients/bookmarks still send plan=month|year.
  const intervalRaw = String(url.searchParams.get("interval") || url.searchParams.get("plan") || "").toLowerCase();
  let key = "month";
  if (kind === "article" || intervalRaw === "article" || intervalRaw === "once") key = "article";
  else if (intervalRaw === "year" || intervalRaw === "yearly" || intervalRaw === "annual") key = "year";
  else if (intervalRaw === "month" || intervalRaw === "monthly") key = "month";
  return { locale, key, plan: PLANS[locale][key] };
}

function safeNext(raw, fallback) {
  const path = String(raw || "").split("?")[0].split("#")[0];
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return fallback;
  if (path.length > 220) return fallback;
  if (/^\/(cs|en)\/article\/[a-z0-9-]+$/.test(path)) return path;
  if (/^\/(cs|en)\/predplatne$/.test(path)) return path;
  if (/^\/(cs|en)\/(prihlaseni|ucet|login|account|zapomenute-heslo|nove-heslo|forgot-password|new-password)$/.test(path)) return path;
  if (path === "/cs" || path === "/en") return path;
  return fallback;
}

function articlePath(pathname) {
  const path = pathname.replace(/\/$/, "") || "/";
  return /^\/(cs|en)\/article\/[a-z0-9-]+$/.test(path) ? path : "";
}

function articleSlug(path) {
  const m = String(path || "").match(/^\/(cs|en)\/article\/([a-z0-9-]+)$/);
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
  return String(env.VLV_STRIPE_WEBHOOK_SECRET || env.VLV_STRIPE_SECRET_KEY || "").trim();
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
  const secret = String(env.VLV_STRIPE_SECRET_KEY || "").trim();
  if (!secret || !subscriptionId) return fallback;
  try {
    const res = await stripeFetch(`https://api.stripe.com/v1/subscriptions/${encodeURIComponent(subscriptionId)}`, {
      headers: { authorization: `Bearer ${secret}` },
    });
    const json = await res.json().catch(() => ({}));
    const end = Number(json.current_period_end || 0);
    return Number.isFinite(end) && end > 0 ? end : fallback;
  } catch {
    return fallback;
  }
}

/** Stamp payer_email on the Stripe subscription so later webhook events can find the account. */
async function stampSubscriptionPayerEmail(env, subscriptionId, email) {
  const secret = String(env.VLV_STRIPE_SECRET_KEY || "").trim();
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
  if (account.subStatus === "canceled" || account.subStatus === "unpaid") return false;
  const end = Number(account.periodEnd || 0);
  return Number.isFinite(end) && end > Date.now() / 1000;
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
    const maxAge = interval === "year" ? YEAR_MAX_AGE : MONTH_MAX_AGE;
    account.kind = "subscription";
    account.interval = interval === "year" ? "year" : "month";
    account.subStatus = "active";
    account.stripeSubscriptionId = typeof session.subscription === "string" ? session.subscription : account.stripeSubscriptionId || null;
    const fallbackEnd = Math.floor(Date.now() / 1000) + maxAge;
    account.periodEnd = await stripePeriodEnd(env, account.stripeSubscriptionId, fallbackEnd);
    if (account.stripeSubscriptionId) {
      await stampSubscriptionPayerEmail(env, account.stripeSubscriptionId, email);
    }
  }
  await putAccount(env, account);
  try {
    await upsertNewsletter(env, email, locale, kind === "article" ? "vialongevita-article-paid" : "vialongevita-paid");
  } catch {
    /* non-blocking */
  }
  try {
    await sendMagazineEmail(env, {
      email,
      locale,
      kind: kind === "article" ? "article" : "subscription",
      interval: account.interval || interval,
      articlePath: String(session.metadata?.article_path || session.metadata?.return_path || ""),
    });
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
    env.PROTOCOL_PASS_SECRET || env.VLV_STRIPE_SECRET_KEY || env.STRIPE_SECRET_KEY || env.VLV_STRIPE_WEBHOOK_SECRET || ""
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
  const body = `${tier}.${exp}`;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  return `${body}.${bytesToB64Url(new Uint8Array(sig))}`;
}

function safeProtocolNext(raw, locale) {
  const path = String(raw || "").split("?")[0].split("#")[0];
  if (/^\/(cs|en)\/vialongevita\/protokoly$/.test(path)) return path;
  return `/${locale}/vialongevita/protokoly`;
}

/** Lightweight subscribe shell — avoids MagAZINE OpenNext 1101/1102 + broken V27 CTAs. */
function subscribePage(locale) {
  const cs = locale !== "en";
  const month = `/api/vlv/checkout?locale=${locale}&interval=month&next=/${locale}/predplatne`;
  const year = `/api/vlv/checkout?locale=${locale}&interval=year&next=/${locale}/predplatne`;
  const login = `/${locale}/prihlaseni?next=/${locale}`;
  const title = cs ? "Předplatné Redakce" : "Editorial subscription";
  const body = `<!DOCTYPE html><html lang="${locale}"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${title} | ViaLongeVita</title>
<meta name="robots" content="index,follow"/>
<link rel="canonical" href="https://vialongevita.com/${locale}/predplatne"/>
<style>
body{margin:0;background:#f7f1e6;color:#1c140c;font:1.05rem/1.55 Georgia,"Times New Roman",serif}
main{max-width:36rem;margin:0 auto;padding:2.5rem 1.25rem 3.5rem}
h1{font:700 clamp(1.6rem,4vw,2.1rem)/1.15 Georgia,serif;margin:0 0 1rem}
p{margin:0 0 .9rem}
button,.btn{display:inline-block;margin-top:1rem;background:#1c140c;color:#fbf7ef;border:0;padding:.85rem 1.1rem;font:700 .95rem/1.2 system-ui,sans-serif;text-decoration:none;cursor:pointer}
.muted{font:.85rem/1.45 system-ui,sans-serif;color:#5c4d3a}
.ok{margin:0 0 1rem;padding:.7rem .85rem;background:#f3ecdf;border-left:3px solid #8a6a2f}
</style></head><body><main data-vlv-subscribe="1">
<h1>${title}</h1>
<p>${cs ? "Začátek každého článku (asi 25 %) je zdarma. Celé čtení otevře předplatné na vašem e-mailu (max. 2 zařízení), nebo jeden článek." : "About 25 % of each story is free. Full reading opens with a subscription on your e-mail (max 2 devices), or one article."}</p>
<p class="ok"><strong>${cs ? "25 Kč" : "€1"}</strong> ${cs ? "měsíčně" : "a month"} · ${cs ? "nebo 250 Kč ročně" : "or €10 a year"}</p>
<p><a class="btn" href="${year}">${cs ? "250 Kč / rok" : "€10 / year"}</a></p>
<p><a class="btn" href="${month}" style="background:#fffdf8;color:#1c140c;border:1px solid #1c140c">${cs ? "25 Kč / měsíc" : "€1 / month"}</a></p>
<p class="muted">${cs ? "Platba přes Stripe. Po zaplacení nastavíte heslo k e-mailu z pokladny." : "Paid via Stripe. After payment you set a password for the checkout e-mail."}</p>
<p class="muted"><a href="${login}">${cs ? "Už mám předplatné — přihlásit se" : "I already subscribe — sign in"}</a> · <a href="/${locale}">${cs ? "Zpět na časopis" : "Back to magazine"}</a></p>
</main></body></html>`;
  // Cacheable edge shell — conversion path must stay off MagAZINE OpenNext.
  return htmlResponse(body, { "x-vlv-gate": "subscribe", "x-vlv-pay": "growth-health-8bf2" }, { cacheable: true });
}

/** Magazine legal shells — keep ViaLongeVita copy on-host (no MedScopeGlobal body / no MSG redirects). */
function legalPage(locale, kind) {
  const cs = locale !== "en";
  const isTerms = kind === "terms";
  const path = isTerms ? "terms" : "privacy";
  const title = isTerms
    ? cs
      ? "Obchodní podmínky"
      : "Terms of use"
    : cs
      ? "Ochrana soukromí"
      : "Privacy policy";
  const entity = "Al Synaptica Research Institute s.r.o., IČO 06024963";
  const mail = "info@vialongevita.com";
  const bodyCsTerms = `
<h1>Obchodní podmínky</h1>
<p class="muted">Platí pro magazín <strong>ViaLongeVita</strong> na <strong>vialongevita.com</strong>.</p>
<h2>1. Provozovatel</h2>
<p>Provozovatelem je ${entity}. Kontakt: <a href="mailto:${mail}">${mail}</a>.</p>
<h2>2. Služba</h2>
<p>ViaLongeVita je vzdělávací magazín o spánku, pohybu, výživě a zdravém stárnutí. Texty nenahrazují vyšetření ani léčbu lékařem.</p>
<h2>3. Předplatné a platby</h2>
<p>Začátek článků (asi 25&nbsp;%) je zdarma. Celé čtení otevírá předplatné Redakce na e-mailu z pokladny (max. 2 zařízení) nebo platba za jeden článek. Platby zpracovává Stripe. Předplatné můžete zrušit v účtu.</p>
<ul>
<li>Měsíčně: 25&nbsp;Kč</li>
<li>Ročně: 250&nbsp;Kč</li>
</ul>
<h2>4. Odpovědnost</h2>
<p>Obsah slouží ke vzdělávání. Provozovatel nenese odpovědnost za rozhodnutí učiněná jen na základě textů na webu. Při bolesti, závrati nebo tíži na hrudi přestaňte a vyhledejte lékařskou pomoc.</p>
<h2>5. Kontakt</h2>
<p>Dotazy a reklamace: <a href="mailto:${mail}">${mail}</a>.</p>`;
  const bodyEnTerms = `
<h1>Terms of use</h1>
<p class="muted">These terms apply to the <strong>ViaLongeVita</strong> magazine on <strong>vialongevita.com</strong>.</p>
<h2>1. Publisher</h2>
<p>Operated by ${entity}. Contact: <a href="mailto:${mail}">${mail}</a>.</p>
<h2>2. Service</h2>
<p>ViaLongeVita is an educational magazine about sleep, movement, nutrition, and healthy aging. It does not replace medical examination or treatment.</p>
<h2>3. Subscriptions and payments</h2>
<p>About 25% of each article is free. Full reading opens with an Editorial subscription tied to the checkout e-mail (max 2 devices) or a one-article payment. Payments are processed by Stripe. You can cancel in your account.</p>
<ul>
<li>Monthly: 25&nbsp;CZK</li>
<li>Yearly: 250&nbsp;CZK</li>
</ul>
<h2>4. Liability</h2>
<p>Content is educational only. The publisher is not liable for decisions made solely from website text. Stop and seek care if you have sharp pain, dizziness, or chest pressure.</p>
<h2>5. Contact</h2>
<p>Questions: <a href="mailto:${mail}">${mail}</a>.</p>`;
  const bodyCsPrivacy = `
<h1>Ochrana soukromí</h1>
<p class="muted">Informace o zpracování údajů pro <strong>ViaLongeVita</strong> (vialongevita.com).</p>
<h2>1. Správce</h2>
<p>Správcem je ${entity}. Kontakt: <a href="mailto:${mail}">${mail}</a>.</p>
<h2>2. Co zpracováváme</h2>
<ul>
<li>E-mail při odběru newsletteru nebo předplatném</li>
<li>Údaje o předplatném a platbě (Stripe — čísla karet neukládáme)</li>
<li>Technické logy potřebné pro provoz a bezpečnost</li>
</ul>
<h2>3. Účel</h2>
<p>Doručení magazínu a průvodců, správa předplatného, odpovědi na dotazy a provoz webu. Newsletter lze odhlásit v každém vydání.</p>
<h2>4. Příjemci</h2>
<p>Supabase (účet a data), Stripe (platby), Cloudflare (hosting). Neprodáváme kontakty třetím stranám pro jejich marketing.</p>
<h2>5. Práva</h2>
<p>Máte právo na přístup, opravu, výmaz a omezení zpracování. Pište na <a href="mailto:${mail}">${mail}</a>.</p>`;
  const bodyEnPrivacy = `
<h1>Privacy policy</h1>
<p class="muted">How <strong>ViaLongeVita</strong> (vialongevita.com) processes personal data.</p>
<h2>1. Controller</h2>
<p>Controller: ${entity}. Contact: <a href="mailto:${mail}">${mail}</a>.</p>
<h2>2. What we process</h2>
<ul>
<li>E-mail for newsletter or subscription</li>
<li>Subscription and payment metadata (Stripe — we do not store card numbers)</li>
<li>Technical logs needed to run and secure the site</li>
</ul>
<h2>3. Purpose</h2>
<p>Delivering magazine content and guides, managing subscriptions, answering requests, and operating the site. You can unsubscribe from every issue.</p>
<h2>4. Recipients</h2>
<p>Supabase (accounts/data), Stripe (payments), Cloudflare (hosting). We do not sell contacts for third-party marketing.</p>
<h2>5. Rights</h2>
<p>You may request access, correction, deletion, or restriction. Write to <a href="mailto:${mail}">${mail}</a>.</p>`;
  const inner = isTerms ? (cs ? bodyCsTerms : bodyEnTerms) : cs ? bodyCsPrivacy : bodyEnPrivacy;
  const html = `<!DOCTYPE html><html lang="${locale}"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${title} | ViaLongeVita</title>
<meta name="robots" content="index,follow"/>
<link rel="canonical" href="https://vialongevita.com/${locale}/${path}"/>
<style>
body{margin:0;background:#f7f1e6;color:#1c140c;font:1.05rem/1.55 Georgia,"Times New Roman",serif}
main{max-width:40rem;margin:0 auto;padding:2.5rem 1.25rem 3.5rem}
h1{font:700 clamp(1.6rem,4vw,2.1rem)/1.15 Georgia,serif;margin:0 0 1rem}
h2{font:700 1.1rem/1.3 Georgia,serif;margin:1.6rem 0 .55rem}
p,li{margin:0 0 .75rem}
ul{padding-left:1.2rem;margin:0 0 1rem}
a{color:#1c140c}
.muted{font:.9rem/1.45 system-ui,sans-serif;color:#5c4d3a}
.nav{font:.85rem/1.4 system-ui,sans-serif;margin:0 0 1.5rem}
</style></head><body><main data-vlv-legal="${kind}">
<p class="nav"><a href="/${locale}">ViaLongeVita</a> · <a href="/${locale}/terms">${cs ? "Podmínky" : "Terms"}</a> · <a href="/${locale}/privacy">${cs ? "Soukromí" : "Privacy"}</a></p>
${inner}
<p class="muted"><a href="/${locale}">${cs ? "Zpět na časopis" : "Back to magazine"}</a></p>
</main></body></html>`;
  return htmlResponse(html, { "x-vlv-gate": "legal", "x-vlv-pay": "growth-health-8bf2" }, { cacheable: true });
}

/** Lead magnet — „Pět návyků“ / Five habits. Avoid MagAZINE OpenNext 1101. */
function guidePage(locale, newsletterStatus = "") {
  const cs = locale !== "en";
  const title = cs ? "Pět návyků pro spánek a zdravé roky" : "Five habits for sleep and healthy years";
  const notice =
    newsletterStatus === "ok"
      ? `<p class="ok">${cs ? "Díky — průvodce máte výše; upozornění na číslo pošleme na e-mail." : "Thanks — the guide is above; we will e-mail the next issue note."}</p>`
      : newsletterStatus === "dup"
        ? `<p class="ok">${cs ? "Tento e-mail už v seznamu je." : "This e-mail is already on the list."}</p>`
        : newsletterStatus === "invalid"
          ? `<p class="err">${cs ? "Zadejte platný e-mail." : "Enter a valid e-mail."}</p>`
          : newsletterStatus === "err"
            ? `<p class="err">${cs ? "Odeslání teď selhalo. Zkuste to znovu, nebo napište na info@vialongevita.com." : "Submit failed. Try again, or write to info@vialongevita.com."}</p>`
            : "";
  const habits = cs
    ? [
        ["Stejné ráno", "Vstávejte v podobný čas i o víkendu — hodiny těla řídí denní rytmus spíš než večerní tipy z reklamy."],
        ["Tma a klid před spaním", "Ložnici nechte tmavší a chladnější; obrazovku odložte asi hodinu před spaním."],
        ["Denní pohyb", "Choďte většinu dní. Po 65 přidejte sílu a rovnováhu — stačí stání u kuchyňské linky."],
        ["Jídlo bez zázraků", "Na talíř dejte bílkovinu, zeleninu sezóny a celozrnnou přílohu. Doplněk není oběd."],
        ["Hranice stresu", "Nastavte jednu pevnou hranici (vypnutí práce nebo notifikací). Když úzkost trvá týdny, patří k lékaři."],
      ]
    : [
        ["Steady mornings", "Wake at a similar time even on weekends — body clocks follow mornings more than late-night tips."],
        ["Dark and quiet before bed", "Keep the bedroom darker and cooler; put screens away about an hour before sleep."],
        ["Daily movement", "Walk most days. After 65, add strength and balance — standing at a kitchen counter counts."],
        ["Food without miracles", "Build plates around protein, seasonal vegetables, and whole grains. A supplement is not lunch."],
        ["One stress boundary", "Set one firm boundary (work shutdown or notifications). If anxiety lasts for weeks, see a clinician."],
      ];
  const list = habits
    .map(
      ([h, p], i) =>
        `<li><strong>${i + 1}. ${h}</strong><p>${p}</p></li>`
    )
    .join("");
  const html = `<!DOCTYPE html><html lang="${locale}"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${title} | ViaLongeVita</title>
<meta name="description" content="${cs ? "Stručný průvodce ViaLongeVita bez zázračných doplňků." : "A short ViaLongeVita guide without miracle supplements."}"/>
<meta name="robots" content="index,follow"/>
<link rel="canonical" href="https://vialongevita.com/${locale}/${cs ? "pruvodce" : "guide"}"/>
<style>
body{margin:0;background:#f7f1e6;color:#1c140c;font:1.05rem/1.55 Georgia,"Times New Roman",serif}
main{max-width:40rem;margin:0 auto;padding:2.5rem 1.25rem 3.5rem}
h1{font:700 clamp(1.55rem,4vw,2.05rem)/1.15 Georgia,serif;margin:0 0 1rem}
p{margin:0 0 .85rem}
ol{padding-left:1.2rem;margin:0 0 1.25rem}
li{margin:0 0 1rem}
li p{margin:.35rem 0 0;color:#3a2f22}
.btn{display:inline-block;margin-top:.4rem;background:#1c140c;color:#fbf7ef;border:0;padding:.85rem 1.1rem;font:700 .95rem/1.2 system-ui,sans-serif;text-decoration:none}
.muted{font:.85rem/1.45 system-ui,sans-serif;color:#5c4d3a}
.box{margin:1.25rem 0;padding:1rem 1.1rem;background:#fbf7ef;border:1px solid #eadfce}
.ok{margin:0 0 1rem;padding:.7rem .85rem;background:#f3ecdf;border-left:3px solid #8a6a2f}
.err{margin:0 0 1rem;padding:.7rem .85rem;background:#f8e8e4;border-left:3px solid #8a3b2f}
</style></head><body><main data-vlv-guide="1">
<p class="muted"><a href="/${locale}">ViaLongeVita</a> · ${cs ? "Průvodce čtenáře" : "Reader guide"}</p>
<h1>${title}</h1>
${notice}
<p>${cs ? "Stručný přehled bez doplňků. Uložte si stránku; e-mail nechte jen pokud chcete upozornění na další číslo." : "A short overview without supplements. Bookmark the page; leave e-mail only if you want the next issue note."}</p>
<ol>${list}</ol>
<div class="box">
<p><strong>${cs ? "Další číslo e-mailem" : "Next issue by e-mail"}</strong></p>
<form method="post" action="/api/newsletter/subscribe">
<input type="hidden" name="locale" value="${locale}"/>
<input type="hidden" name="source" value="pruvodce"/>
<label class="muted" for="vlv-guide-email">${cs ? "Váš e-mail" : "Your e-mail"}</label>
<p><input id="vlv-guide-email" name="email" type="email" required autocomplete="email" placeholder="name@email.cz" style="width:100%;max-width:22rem;box-sizing:border-box;padding:.75rem .8rem;border:1px solid #d9cbb6;background:#fffdf8;font:1rem/1.3 Georgia,serif"/></p>
<button class="btn" type="submit">${cs ? "Chci upozornění" : "Notify me"}</button>
</form>
<p class="muted" style="margin-top:.85rem">${cs ? "Odhlášení je v každém vydání. Kontakt:" : "Unsubscribe is in every edition. Contact:"} <a href="mailto:info@vialongevita.com">info@vialongevita.com</a></p>
</div>
<p class="muted"><a href="/${locale}/predplatne">${cs ? "Předplatné Redakce" : "Editorial subscription"}</a> · <a href="/${locale}">${cs ? "Zpět na časopis" : "Back to magazine"}</a></p>
</main></body></html>`;
  return htmlResponse(html, { "x-vlv-gate": "guide", "x-vlv-pay": "growth-health-8bf2" }, { cacheable: true });
}

function localeFromAccept(request) {
  const first = (request.headers.get("accept-language") || "cs").split(",")[0].trim().toLowerCase();
  return first.startsWith("en") ? "en" : "cs";
}

/** Apex / alias paths that must stay on vialongevita.com (never medscopeglobal.com). */
function magazineAliasTarget(path, request) {
  const lower = path.toLowerCase();
  const locale = localeFromAccept(request);
  if (lower === "/podminky" || lower === "/vop" || lower === "/terms") return `/${locale}/terms`;
  if (lower === "/ochrana-udaju" || lower === "/ochrana-soukromi" || lower === "/privacy" || lower === "/gdpr") {
    return `/${locale}/privacy`;
  }
  if (lower === "/cs/podminky" || lower === "/cs/vop" || lower === "/cs/ochrana-udaju" || lower === "/cs/ochrana-soukromi") {
    return lower.includes("ochrana") || lower.includes("soukrom") ? "/cs/privacy" : "/cs/terms";
  }
  if (lower === "/en/podminky" || lower === "/en/vop" || lower === "/en/ochrana-udaju" || lower === "/en/ochrana-soukromi" || lower === "/en/gdpr") {
    return lower.includes("ochrana") || lower.includes("soukrom") || lower.includes("gdpr") || lower.includes("privacy")
      ? "/en/privacy"
      : "/en/terms";
  }
  if (lower === "/cs/lead-magnet" || lower === "/cs/platba") {
    return lower.endsWith("platba") ? "/cs/predplatne" : "/cs/pruvodce";
  }
  if (lower === "/en/lead-magnet" || lower === "/en/platba") {
    return lower.endsWith("platba") ? "/en/predplatne" : "/en/guide";
  }
  if (lower === "/cs/clanky") return "/cs";
  if (lower === "/en/clanky" || lower === "/en/articles") return "/en";
  return null;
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
  const secret = String(env.VLV_STRIPE_SECRET_KEY || "").trim();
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
  const secret = String(env.VLV_STRIPE_SECRET_KEY || "").trim();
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
  const { locale, key, plan } = planFrom(url);
  const secret = String(env.VLV_STRIPE_SECRET_KEY || "").trim();
  const nextFallback = key === "article" ? `/${locale}` : `/${locale}/predplatne`;
  const next = safeNext(url.searchParams.get("next"), nextFallback);
  const back = `${ORIGIN}${next}`;
  if (!secret) {
    return page("ViaLongeVita", `<h1>${locale === "cs" ? "Pokladna teď není připojená." : "Checkout is not connected."}</h1><p><a href="${back}">${locale === "cs" ? "Zpět" : "Back"}</a></p>`, locale);
  }
  if (key === "article" && !articlePath(next)) {
    return page("ViaLongeVita", `<h1>${locale === "cs" ? "Chybí odkaz na článek." : "Article link is missing."}</h1>`, locale);
  }
  const body = new URLSearchParams();
  body.set("mode", plan.mode);
  body.set("locale", locale === "cs" ? "cs" : "en");
  body.set("managed_payments[enabled]", "false");
  body.set("success_url", `${ORIGIN}/api/vlv/paid?session_id={CHECKOUT_SESSION_ID}&next=${encodeURIComponent(next)}`);
  body.set("cancel_url", back);
  body.set("line_items[0][quantity]", "1");
  body.set("line_items[0][price_data][currency]", plan.currency);
  body.set("line_items[0][price_data][unit_amount]", String(plan.amount));
  body.set("line_items[0][price_data][product_data][name]", plan.name);
  if (plan.mode === "subscription") {
    body.set("line_items[0][price_data][recurring][interval]", plan.interval);
    body.set("subscription_data[metadata][product_id]", plan.product);
    body.set("subscription_data[metadata][kind]", "subscription");
    body.set("subscription_data[metadata][source]", "vialongevita");
    body.set("subscription_data[metadata][locale]", locale);
    body.set("subscription_data[metadata][interval]", plan.interval);
    body.set("subscription_data[metadata][v27_checkout]", "false");
  }
  body.set("metadata[product_id]", plan.product);
  body.set("metadata[kind]", key === "article" ? "article" : "subscription");
  body.set("metadata[source]", "vialongevita");
  body.set("metadata[locale]", locale);
  body.set("metadata[interval]", key);
  body.set("metadata[return_path]", next);
  body.set("metadata[article_path]", key === "article" ? next : "");
  body.set("metadata[v27_checkout]", "false");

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

async function stripeWebhook(request, env) {
  const webhookSecret = String(env.VLV_STRIPE_WEBHOOK_SECRET || "").trim();
  if (!webhookSecret) return Response.json({ error: "webhook_not_configured" }, { status: 503 });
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
  if (event?.type === "checkout.session.completed" && obj?.metadata?.source === "vialongevita") {
    try {
      await grantFromStripeSession(env, obj);
    } catch {
      // Stripe can retry.
    }
  }
  if ((event?.type === "customer.subscription.deleted" || event?.type === "customer.subscription.updated") && obj) {
    const email = normEmail(obj.metadata?.payer_email || "");
    const customerId = typeof obj.customer === "string" ? obj.customer : "";
    let account = email ? await getAccount(env, email) : null;
    if (!account && customerId) account = await getAccountByCustomerId(env, customerId);
    if (account) {
      if (event.type === "customer.subscription.deleted" || obj.status === "canceled" || obj.status === "unpaid") {
        account.subStatus = "canceled";
        account.periodEnd = Math.min(Number(account.periodEnd || 0), Math.floor(Date.now() / 1000));
      } else if (obj.status === "active" || obj.status === "trialing") {
        account.subStatus = "active";
        const end = obj.current_period_end ? Number(obj.current_period_end) : account.periodEnd;
        if (Number.isFinite(end)) account.periodEnd = end;
      }
      if (customerId) account.stripeCustomerId = customerId;
      if (typeof obj.id === "string") account.stripeSubscriptionId = obj.id;
      await putAccount(env, account);
    }
  }
  return Response.json({ received: true });
}

async function paidReturn(request, env) {
  const url = new URL(request.url);
  const next = safeNext(url.searchParams.get("next"), "/cs/predplatne");
  const sessionId = String(url.searchParams.get("session_id") || "");
  const secret = String(env.VLV_STRIPE_SECRET_KEY || "").trim();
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
  const paidOk = json.payment_status === "paid" || json.status === "complete";
  if (!res.ok || !paidOk || json.metadata?.source !== "vialongevita") {
    return Response.redirect(`${ORIGIN}${next}`, 302);
  }
  const account = await grantFromStripeSession(env, json);
  const locale = String(json.metadata?.locale || "cs").startsWith("en") ? "en" : "cs";
  const dest = new URL(`${ORIGIN}/${locale}/ucet`);
  dest.searchParams.set("session_id", sessionId);
  dest.searchParams.set("next", next);
  if (account?.passHash) {
    dest.searchParams.set("ready", "1");
  }
  return Response.redirect(dest.toString(), 303);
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
  const secret = String(env.VLV_STRIPE_SECRET_KEY || "").trim();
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
    const paidOk = json.payment_status === "paid" || json.status === "complete";
    if (!res.ok || !paidOk || json.metadata?.source !== "vialongevita") {
      return shell(locale, "ViaLongeVita", `<div class="err">${cs ? "Platbu se nepodařilo ověřit." : "Could not verify payment."}</div>`);
    }
    const account = await grantFromStripeSession(env, json);
    if (!account) {
      return shell(locale, "ViaLongeVita", `<div class="err">${cs ? "V pokladně chybí e-mail. Napište stejný e-mail při platbě." : "Checkout e-mail missing."}</div>`);
    }
    await setPassword(account, password);
    const sess = await createSession(env, account, request);
    const dest = new URL(`${ORIGIN}${nxt}`);
    dest.searchParams.set("cteno", "1");
    return new Response(null, {
      status: 303,
      headers: {
        location: dest.toString(),
        "set-cookie": sessionCookie(sess.id, sess.exp),
        "cache-control": "no-store",
      },
    });
  }

  // GET
  if (!secret || !sessionId.startsWith("cs_")) {
    return shell(
      locale,
      cs ? "Účet Redakce" : "Desk account",
      `<h1>${cs ? "Účet Redakce" : "Desk account"}</h1>
<p>${cs ? "Po platbě sem přijdete automaticky. Pokud už máte heslo:" : "You land here after payment. If you already have a password:"} <a href="/${locale}/prihlaseni">${cs ? "přihlásit se" : "sign in"}</a>.</p>`
    );
  }
  const res = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`, {
    headers: { authorization: `Bearer ${secret}` },
  });
  const json = await res.json().catch(() => ({}));
  const paidOk = json.payment_status === "paid" || json.status === "complete";
  if (!res.ok || !paidOk || json.metadata?.source !== "vialongevita") {
    return shell(locale, "ViaLongeVita", `<div class="err">${cs ? "Platbu se nepodařilo ověřit." : "Could not verify payment."}</div>`);
  }
  const email = normEmail(json.customer_details?.email || json.customer_email || "");
  const account = await grantFromStripeSession(env, json);
  if (account?.passHash && url.searchParams.get("ready") === "1") {
    const sess = await createSession(env, account, request);
    const dest = new URL(`${ORIGIN}${next}`);
    dest.searchParams.set("cteno", "1");
    return new Response(null, {
      status: 303,
      headers: { location: dest.toString(), "set-cookie": sessionCookie(sess.id, sess.exp), "cache-control": "no-store" },
    });
  }
  return shell(
    locale,
    cs ? "Nastavit přístup" : "Set up access",
    `<h1>${cs ? "Nastavit přístup" : "Set up access"}</h1>
<div class="ok">${cs ? "Platba je v pořádku." : "Payment confirmed."} ${email ? `<strong>${escHtml(email)}</strong>` : ""}</div>
<p>${cs ? "Heslo platí jen pro tento e-mail z platby. Předplatné funguje na libovolném zařízení po přihlášení — nejvýše na 2 zařízeních najednou." : "This password belongs only to the e-mail from payment. Access works on any device after sign-in — at most 2 devices at once."}</p>
<form method="post" action="/${locale}/ucet">
<input type="hidden" name="session_id" value="${escHtml(sessionId)}">
<input type="hidden" name="next" value="${escHtml(next)}">
<label>${cs ? "Heslo (min. 8 znaků)" : "Password (min. 8 characters)"}</label>
<input type="password" name="password" minlength="8" required autocomplete="new-password">
<label>${cs ? "Heslo znovu" : "Confirm password"}</label>
<input type="password" name="password2" minlength="8" required autocomplete="new-password">
<button type="submit">${cs ? "Uložit a číst dál" : "Save and continue reading"}</button>
</form>
<p class="muted">${cs ? "Platba přes Stripe. Vydavatel: Al Synaptica Research Institute s.r.o., IČO 06024963." : "Paid via Stripe. Publisher: Al Synaptica Research Institute s.r.o."}</p>`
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
    return new Response(null, {
      status: 303,
      headers: {
        location: `${ORIGIN}${nxt}`,
        "set-cookie": sessionCookie(sess.id, sess.exp),
        "cache-control": "no-store",
      },
    });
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
const FROM_CANDIDATES = ["info@vialongevita.com", "info@medscopeglobal.com"];
const FROM_NAME = "ViaLongeVita Redakce";
const FROM_EMAIL = "info@vialongevita.com";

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
  const monthPrice = cs ? "25 Kč" : "€1";
  const yearPrice = cs ? "250 Kč" : "€10";
  const articlePrice = cs ? "20 Kč" : "€0.80";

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
        ? "Vaše roční Redakce ViaLongeVita je aktivní"
        : "Vaše měsíční Redakce ViaLongeVita je aktivní"
      : yearly
        ? "Your ViaLongeVita yearly Desk is active"
        : "Your ViaLongeVita monthly Desk is active";
    headline = cs ? "Děkujeme — předplatné je hotové" : "Thank you — your subscription is live";
    lead = cs
      ? `Přístup je vázaný na e-mail <strong>${escHtml(email)}</strong>. Celé články čtete po přihlášení z libovolného zařízení (max. 2 najednou).`
      : `Access is tied to <strong>${escHtml(email)}</strong>. Full articles open after sign-in on any device (max 2 at once).`;
    primaryHref = home;
    primaryLabel = cs ? "Otevřít aktuální číslo" : "Open the current issue";
    secondary = yearly
      ? cs
        ? `<p style="font-size:.92rem;color:#5c4d3a">Roční plán šetří oproti měsíčnímu. Heslo nastavíte na <a href="${account}">účtu</a>; přihlášení: <a href="${login}">${login}</a>.</p>`
        : `<p style="font-size:.92rem;color:#5c4d3a">Yearly saves vs monthly. Set your password on your <a href="${account}">account</a>; sign-in: <a href="${login}">${login}</a>.</p>`
      : cs
        ? `<p style="font-size:.92rem;color:#5c4d3a">Tip pro zisk i klid: roční Redakce za ${yearPrice} vyjde levněji. <a href="${yearCta}">Přepnout na rok</a> · účet: <a href="${account}">${account}</a></p>`
        : `<p style="font-size:.92rem;color:#5c4d3a">Tip: yearly Desk (${yearPrice}) costs less over time. <a href="${yearCta}">Switch to yearly</a> · account: <a href="${account}">${account}</a></p>`;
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
      ? `<p style="font-size:.92rem;color:#5c4d3a">Chcete celé číslo bez dalších 20 Kč za text? Redakce ${monthPrice}/měsíc nebo ${yearPrice}/rok. <a href="${sub}">Předplatné</a></p>`
      : `<p style="font-size:.92rem;color:#5c4d3a">Want the full issue without per-article fees? Desk ${monthPrice}/mo or ${yearPrice}/yr. <a href="${sub}">Subscribe</a></p>`;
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
          .join("")}</ol><p style="font-size:.92rem;color:#5c4d3a">${cs ? `Předplatné Redakce ${monthPrice}/měsíc odemyká celé texty.` : `Desk ${monthPrice}/mo unlocks full articles.`} <a href="${sub}">${cs ? "Předplatit" : "Subscribe"}</a></p>`
      : `<p style="font-size:.92rem;color:#5c4d3a"><a href="${sub}">${cs ? "Předplatné Redakce" : "Desk subscription"}</a></p>`;
  } else {
    subject = cs ? "Váš průvodce ViaLongeVita je připravený" : "Your ViaLongeVita guide is ready";
    headline = cs ? "Děkujeme za zájem o Redakci" : "Thanks for joining the Desk list";
    lead = cs
      ? "Průvodce „Pět návyků pro spánek a zdravé roky“ máte hned. E-mail použijeme jen pro zprávu o dalším čísle — odhlášení je v každém vydání."
      : "Your sleep & longevity guide is ready now. We only e-mail the next issue — unsubscribe is in every edition.";
    primaryHref = guide;
    primaryLabel = cs ? "Otevřít průvodce" : "Open the guide";
    secondary = cs
      ? `<p style="font-size:.92rem;color:#5c4d3a">Když chcete jít dál: Předplatné Redakce ${monthPrice}/měsíc nebo ${yearPrice}/rok odemyká celé články a protokol. <a href="${sub}">Aktivovat předplatné</a></p>`
      : `<p style="font-size:.92rem;color:#5c4d3a">Go further: Desk ${monthPrice}/mo or ${yearPrice}/yr unlocks full articles and the protocol. <a href="${sub}">Subscribe</a></p>`;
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
    <p style="margin:1.4rem 0 0;font-size:.82rem;color:#5c4d3a">${FROM_NAME} · <a href="mailto:${FROM_EMAIL}" style="color:#5c4d3a">${FROM_EMAIL}</a><br>${cs ? "Vydavatel: Al Synaptica Research Institute s.r.o." : "Publisher: Al Synaptica Research Institute s.r.o."}</p>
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
  let source = "vialongevita";
  let formPost = false;
  const ctype = (request.headers.get("content-type") || "").toLowerCase();
  try {
    if (ctype.includes("application/json")) {
      const body = await request.json();
      email = normEmail(body.email);
      locale = String(body.locale || "cs").toLowerCase().startsWith("en") ? "en" : "cs";
      source = String(body.source || source).slice(0, 64);
    } else {
      formPost = true;
      const form = await request.formData();
      email = normEmail(form.get("email"));
      locale = String(form.get("locale") || "cs").toLowerCase().startsWith("en") ? "en" : "cs";
      source = String(form.get("source") || source).slice(0, 64);
    }
  } catch {
    if (formPost || ctype.includes("application/x-www-form-urlencoded") || ctype.includes("multipart/form-data")) {
      return Response.redirect(`${ORIGIN}/${locale || "cs"}/pruvodce?newsletter=err`, 303);
    }
    return Response.json({ ok: false }, { status: 400 });
  }
  if (!validEmail(email) || email.length > 200) {
    if (formPost) {
      const dest = locale === "en" ? `${ORIGIN}/en/guide?newsletter=invalid` : `${ORIGIN}/cs/pruvodce?newsletter=invalid`;
      return Response.redirect(dest, 303);
    }
    return Response.json({ ok: false }, { status: 400 });
  }
  const saved = await upsertNewsletter(env, email, locale, source || "vialongevita");
  if (!saved.ok) {
    if (formPost) {
      const dest = locale === "en" ? `${ORIGIN}/en/guide?newsletter=err` : `${ORIGIN}/cs/pruvodce?newsletter=err`;
      return Response.redirect(dest, 303);
    }
    return Response.json({ ok: false }, { status: 502 });
  }
  let mail = { ok: false };
  try {
    mail = await sendMagazineEmail(env, { email, locale, kind: "newsletter" });
  } catch {
    mail = { ok: false };
  }
  const mailed = !!mail.ok;
  const rateLimited = /over_email_send_rate_lim|429/i.test(String(mail.error || ""));
  if (formPost) {
    const flag = saved.already ? "dup" : "ok";
    const dest = locale === "en" ? `${ORIGIN}/en/guide?newsletter=${flag}` : `${ORIGIN}/cs/pruvodce?newsletter=${flag}`;
    return Response.redirect(dest, 303);
  }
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

function continueBox(path, locale) {
  const cs = locale !== "en";
  const article = `/api/vlv/checkout?kind=article&locale=${locale}&next=${encodeURIComponent(path)}`;
  const month = `/api/vlv/checkout?interval=month&locale=${locale}&next=${encodeURIComponent(path)}`;
  const year = `/api/vlv/checkout?interval=year&locale=${locale}&next=${encodeURIComponent(path)}`;
  const login = `/${locale}/prihlaseni?next=${encodeURIComponent(path)}`;
  return `<section id="pokracovat" style="margin:1.5rem 0 2rem;padding:1.4rem 1.25rem;background:#fbf7ef;border:1px solid #d9cbb6;border-top:3px solid #1c140c;color:#1c140c">
<p style="margin:0;font:700 11px/1.4 system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#8a6a2f">ViaLongeVita Redakce</p>
<h2 style="margin:.45rem 0 0;font:1.55rem/1.25 Georgia,serif">${cs ? "Pokračovat ve čtení" : "Continue reading"}</h2>
<p style="margin:.7rem 0 0;font:1.05rem/1.5 Georgia,serif">${cs ? "Začátek (asi 25 %) je zdarma. Zbývá asi 70 % článku. Žádné skryté poplatky." : "About 25 % is free. About 70 % remains. No hidden fees."}</p>
<p style="margin:.85rem 0 0;font:.95rem/1.45 Georgia,serif;color:#3d3226">${cs ? "Nejvýhodnější: předplatné 25 Kč měsíčně — všechna čtení na vašem účtu (max. 2 zařízení). Zrušit jde kdykoli." : "Best value: €1 a month — every article on your account (max 2 devices). Cancel any time."}</p>
<p style="margin:1.05rem 0 0"><a href="${month}" style="display:inline-block;background:#1c140c;color:#fbf7ef;text-decoration:none;padding:.9rem 1.15rem;font:700 .95rem/1.2 system-ui,sans-serif">${cs ? "Předplatné · 25 Kč měsíčně" : "Subscribe · €1 a month"}</a></p>
<p style="margin:.8rem 0 0"><a href="${article}" style="display:inline-block;border:1px solid #1c140c;color:#1c140c;text-decoration:none;padding:.75rem 1rem;font:600 .92rem/1.2 system-ui,sans-serif">${cs ? "Jen tento článek · 20 Kč" : "This article only · €0.80"}</a></p>
<p style="margin:.75rem 0 0;font:.95rem/1.4 Georgia,serif"><a href="${year}" style="color:#1c140c">${cs ? "nebo 250 Kč za rok (2 měsíce zdarma)" : "or €10 a year (two months free)"}</a></p>
<p style="margin:.85rem 0 0;font:.95rem/1.4 Georgia,serif"><a href="${login}" style="color:#1c140c">${cs ? "Už mám předplatné — přihlásit se" : "I already subscribe — sign in"}</a></p>
<p style="margin:.85rem 0 0;font:.8rem/1.45 system-ui,sans-serif;color:#5c4d3a">${cs ? "Platba přes Stripe. Přístup je vázaný na e-mail z platby — ne na sdílení hesla s dalšími lidmi. Vydavatel: Al Synaptica Research Institute s.r.o., IČO 06024963." : "Paid via Stripe. Access is tied to the payment e-mail — not for sharing the password. Publisher: Al Synaptica Research Institute s.r.o."}</p>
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

function lockArticle(html, path, locale) {
  const blocks = findProseBlocks(html);
  if (!blocks.length) {
    // No prose marker — still gate: show chrome + paywall, hide the rest of <main> when possible.
    const main = html.search(/<main\b/i);
    const footerFallback = html.search(/<footer\b/i);
    if (main < 0) return html + continueBox(path, locale);
    const mainStart = html.indexOf(">", main) + 1;
    const cutAt = footerFallback > mainStart ? footerFallback : Math.min(html.length, mainStart + 1200);
    const head = stripLockedChrome(html.slice(0, cutAt));
    const tail = footerFallback > 0 ? html.slice(footerFallback) : "</main></body></html>";
    return `${head}${continueBox(path, locale)}${tail}`;
  }
  const start = blocks[0].start;
  const bodyEnd = blocks[blocks.length - 1].end;
  const footer = html.indexOf("<footer", bodyEnd);
  const cut = cutAtRatio(html, start, bodyEnd, FREE_RATIO);
  if (cut <= start) return html;
  const head = stripLockedChrome(html.slice(0, cut));
  const fade =
    '<div aria-hidden="true" style="height:2.5rem;margin:-2.5rem 0 0;background:linear-gradient(to bottom, rgba(246,241,231,0), #f6f1e7);pointer-events:none"></div>';
  // Without <footer>, do not return the full article unlocked — append paywall and drop the rest of prose.
  const tail = footer >= 0 ? html.slice(footer) : "</div></article></main></body></html>";
  return head + fade + continueBox(path, locale) + tail;
}

function rewriteVisibleCopy(text) {
  return String(text || "")
    .replaceAll("\u00a0", " ")
    .replaceAll("Články tohoto čísla jsou ke čtení hned.", "Začátek každého článku (asi 25 %) je zdarma. Zbytek otevřete předplatným 25 Kč / měsíc na svém účtu, nebo jedním článkem za 20 Kč.")
    .replaceAll("Články v čísle zůstávají otevřené.", "Začátek je zdarma. Celé čtení: předplatné na účtu, nebo 20 Kč za článek.")
    .replaceAll("Předplatné otevírá protokol a deník.", "Předplatné otevírá celé články na vašem účtu (max. 2 zařízení). Platba přes Stripe.")
    .replaceAll("Cena je 25 Kč měsíčně nebo 250 Kč ročně. Zrušit jde kdykoli.", "Předplatné Redakce: 25 Kč měsíčně nebo 250 Kč ročně na vašem e-mailu. Max. 2 zařízení. Zrušit jde kdykoli. Platba přes Stripe.")
    .replaceAll("Stories in this issue are free to read.", "About 25 % of each story is free. Continue with a subscription on your account, or €0.80 per article.")
    .replaceAll("Stories in the issue stay open.", "The opening is free. Full reading needs your account subscription, or €0.80 per article.")
    .replaceAll("The subscription opens the protocol and the journal.", "A subscription opens every full article on your account (max 2 devices). Paid via Stripe.");
}

function honestCopy(html) {
  // Never rewrite <script> / RSC flight. Changing those bytes makes the client
  // throw enqueueModel on null and Next replaces the page with "Application error".
  return String(html || "").replace(/(<script\b[^>]*>[\s\S]*?<\/script>)|([^<]+)/gi, (full, script, text) => {
    if (script) return script;
    return rewriteVisibleCopy(text);
  });
}

async function fromMagazine(request, env, accessMode) {
  if (!env.MAGAZINE) return null;
  const headers = new Headers(request.headers);
  if (accessMode === "open" || accessMode === "lock") {
    headers.set("x-vlv-access", accessMode);
  }
  return env.MAGAZINE.fetch(new Request(request.url, { method: request.method || "GET", headers }));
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
  // v2: bust truncated paywall-only edge entries from earlier Free-path caching.
  return new Request(`https://vialongevita.com${path}?vlv_html=2`, { method: "GET" });
}

function lockedKvKey(locale, slug) {
  return `html:lock:${locale}:${slug}:v2`;
}

/** Reject paywall-only / empty shells so we never pin a broken free teaser in Cache API / KV / CF. */
function isHealthyLockedArticleHtml(html) {
  const body = typeof html === "string" ? html : "";
  if (body.length < 5000) return false;
  if (!/<h1\b/i.test(body)) return false;
  if (!/id=["']pokracovat["']/i.test(body) && !/Předplatné|Subscribe/i.test(body)) return false;
  return true;
}

function bufferToText(buf) {
  try {
    return new TextDecoder("utf-8").decode(buf);
  } catch {
    return "";
  }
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

  // Anonymous locked article — edge Cache API (same worker; no route-table change).
  if (article && !access.open && (request.method === "GET" || request.method === "HEAD")) {
    try {
      const hit = await caches.default.match(articleCacheKey(path));
      if (hit) {
        const cachedText = await hit.clone().text();
        if (isHealthyLockedArticleHtml(cachedText)) {
          const headers = new Headers(hit.headers);
          headers.set("x-vlv-html-cache", "edge");
          return new Response(cachedText, { status: hit.status, headers });
        }
        try {
          await caches.default.delete(articleCacheKey(path));
        } catch {
          /* ignore */
        }
      }
    } catch {
      /* Cache API unavailable — fall through */
    }
    if (env.ACCESS) {
      try {
        const slug = articleSlug(article);
        const kvHit = await env.ACCESS.get(lockedKvKey(locale, slug));
        if (kvHit && isHealthyLockedArticleHtml(kvHit)) {
          return htmlResponse(kvHit, { "x-vlv-gate": "locked", "x-vlv-html-cache": "kv" }, { cacheable: true });
        }
        if (kvHit && !isHealthyLockedArticleHtml(kvHit)) {
          try {
            await env.ACCESS.delete(lockedKvKey(locale, slug));
          } catch {
            /* ignore */
          }
        }
      } catch {
        /* ignore KV read errors */
      }
    }
  }

  const upstream = await fromMagazine(request, env, article ? (access.open ? "open" : "lock") : null);
  if (!upstream) return null;
  const type = upstream.headers.get("content-type") || "";
  if (!upstream.ok || !type.includes("text/html")) return upstream;

  // Prelocked edge article: stream through — do not parse/lock HTML (Workers Free CPU).
  if (article && !access.open && upstream.headers.get("x-vlv-prelocked") === "1") {
    const buf = await upstream.arrayBuffer();
    const text = bufferToText(buf);
    const healthy = isHealthyLockedArticleHtml(text);
    const headers = new Headers(upstream.headers);
    headers.set("cache-control", healthy ? "public, s-maxage=3600, stale-while-revalidate=86400" : "private, no-store");
    headers.set("x-vlv-gate", "locked");
    if (!healthy) headers.set("x-vlv-html-cache", "skip-thin");
    headers.delete("set-cookie");
    headers.delete("vary");
    headers.delete("content-length");
    const response = new Response(text || buf, { status: 200, headers });
    if (healthy && env.ACCESS) {
      try {
        const slug = articleSlug(article);
        await env.ACCESS.put(lockedKvKey(locale, slug), text, { expirationTtl: 3600 });
      } catch {
        /* Free KV write budget — ignore */
      }
    }
    if (healthy && ctx && (request.method === "GET" || request.method === "HEAD")) {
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
    const rewritten = honestCopy(html);
    if (rewritten === html) {
      const headers = new Headers(upstream.headers);
      headers.delete("content-length");
      // Anonymous magazine shells can be briefly cached; never when Set-Cookie is present.
      if (!headers.has("set-cookie") && !parseCookies(request)[SESS_COOKIE]) {
        headers.set("cache-control", "public, s-maxage=300, stale-while-revalidate=3600");
        headers.delete("vary");
      }
      return new Response(rewritten, { status: upstream.status, headers });
    }
    return htmlResponse(rewritten, { "x-vlv-gate": "copy" }, { cacheable: !parseCookies(request)[SESS_COOKIE] });
  }

  if (access.open) {
    const thank = url.searchParams.get("cteno") === "1";
    let body = html;
    if (thank) body = body.replace(/<h1\b[^>]*>/, (tag) => thanksBox(locale, access.kind) + tag);
    else if (access.account) {
      const bar = `<p style="margin:0 0 1rem;font:.85rem/1.4 system-ui,sans-serif;color:#5c4d3a">${locale === "cs" ? "Přihlášen:" : "Signed in:"} ${access.account.email} · <a href="/${locale}/odhlasit" style="color:#1c140c">${locale === "cs" ? "Odhlásit" : "Sign out"}</a></p>`;
      body = body.replace(/<h1\b[^>]*>/, (tag) => bar + tag);
    }
    return htmlResponse(body, { "x-vlv-gate": access.kind === "article" ? "article" : "open" });
  }

  // Fallback lock path (non-prelocked upstream, e.g. older MAGAZINE).
  const locked = lockArticle(html, article, locale);
  const healthy = isHealthyLockedArticleHtml(locked);
  const response = htmlResponse(
    locked,
    { "x-vlv-gate": "locked", ...(healthy ? {} : { "x-vlv-html-cache": "skip-thin" }) },
    { cacheable: healthy }
  );
  if (healthy && env.ACCESS) {
    try {
      const slug = articleSlug(article);
      await env.ACCESS.put(lockedKvKey(locale, slug), locked, { expirationTtl: 3600 });
    } catch {
      /* ignore */
    }
  }
  if (healthy && ctx && (request.method === "GET" || request.method === "HEAD")) {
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

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, "") || "/";

    if (url.hostname === "www.vialongevita.com") {
      url.hostname = "vialongevita.com";
      url.protocol = "https:";
      return Response.redirect(url.toString(), 308);
    }

    // Keep Czech legal aliases on vialongevita.com — never bounce to medscopeglobal.com.
    if (request.method === "GET" || request.method === "HEAD") {
      const alias = magazineAliasTarget(path, request);
      if (alias) {
        const dest = new URL(request.url);
        dest.hostname = "vialongevita.com";
        dest.protocol = "https:";
        dest.pathname = alias;
        dest.search = "";
        return Response.redirect(dest.toString(), 302);
      }
      if (path === "/cs/terms" || path === "/en/terms") {
        const response = legalPage(path.startsWith("/en") ? "en" : "cs", "terms");
        if (request.method === "HEAD") return new Response(null, { status: response.status, headers: response.headers });
        return response;
      }
      if (path === "/cs/privacy" || path === "/en/privacy") {
        const response = legalPage(path.startsWith("/en") ? "en" : "cs", "privacy");
        if (request.method === "HEAD") return new Response(null, { status: response.status, headers: response.headers });
        return response;
      }
      if (path === "/cs/pruvodce" || path === "/en/guide") {
        const status = String(url.searchParams.get("newsletter") || "").toLowerCase();
        const response = guidePage(path.startsWith("/en") ? "en" : "cs", status);
        if (request.method === "HEAD") return new Response(null, { status: response.status, headers: response.headers });
        return response;
      }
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
    if (request.method === "POST" && path === "/api/vlv/stripe-webhook") return stripeWebhook(request, env);
    // Native subscribe shell — do not proxy MagAZINE (V27 buttons + OpenNext 1101/1102).
    if ((request.method === "GET" || request.method === "HEAD") && (path === "/cs/predplatne" || path === "/en/predplatne")) {
      const locale = path.startsWith("/en") ? "en" : "cs";
      const response = subscribePage(locale);
      if (request.method === "HEAD") return new Response(null, { status: response.status, headers: response.headers });
      return response;
    }
    if (request.method === "POST" && path === "/api/newsletter/subscribe") return newsletterSubscribe(request, env);
    if ((request.method === "GET" || request.method === "POST") && path === "/api/vlv/cron/magazine-mail") {
      const secret = String(env.CRON_SECRET || env.VLV_CRON_SECRET || env.VLV_STRIPE_WEBHOOK_SECRET || "").trim();
      const auth = String(request.headers.get("authorization") || "");
      const token = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "";
      // Require Bearer secret — never allow open magazine blast (and never accept ?secret= in URL logs).
      if (!secret || token !== secret) return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
      const result = await dispatchReadyIssues(env);
      return Response.json(result, { status: result.ok ? 200 : 500 });
    }

    if (path === "/cs/dopis" || path === "/en/dopis") return letterPage(request, env);

    if (isAccountPath(path)) {
      if (path.endsWith("/odhlasit") || path.endsWith("/logout")) return logout(request, env);
      if (path.includes("zapomenute-heslo") || path.endsWith("/forgot-password")) return forgotPage(request, env);
      if (path.includes("nove-heslo") || path.endsWith("/new-password")) return newPasswordPage(request, env);
      if (path.includes("prihlaseni") || path.endsWith("/login")) return loginPage(request, env);
      return accountPage(request, env);
    }

    if ((request.method === "GET" || request.method === "HEAD") && (path === "/cs" || path.startsWith("/cs/") || path === "/en" || path.startsWith("/en/"))) {
      const gated = await gatePage(request, env, ctx);
      if (gated) {
        if (request.method === "HEAD") return new Response(null, { status: gated.status, headers: gated.headers });
        return gated;
      }
    }
    return new Response("ViaLongeVita", { status: 404 });
  },

  async scheduled(_event, env) {
    try {
      await dispatchReadyIssues(env);
    } catch {
      /* free cron must never throw the isolate */
    }
  },
};
