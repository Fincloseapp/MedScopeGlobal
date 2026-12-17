/**
 * ViaLongeVita growth automation: /admin, welcome mail, Seznam/FB packs, sitemap/RSS, IndexNow.
 * Magazín contact: info@vialongevita.com — ViaLongeVita brand only.
 */

const ORIGIN = "https://vialongevita.com";
const FROM_EMAIL = "info@vialongevita.com";
const FROM_NAME = "ViaLongeVita";
const STATE_KEY = "__vlv_growth_state__";
const INDEXNOW_KEY = "8f3c1a9b2e4d6f70a1c3e5b7d9f20468";
const COOKIE = "vlv_admin";
const SESSION_DAYS = 14;

const SEED_PACKS = [
  {
    slug: "verejnost-zivotni-styl-2026-09-03-cs-spanek-rezim-hygiena",
    title: "Spánek a zdravé roky: sedm hodin, tma a kdy už k lékaři",
    url: `${ORIGIN}/cs/article/verejnost-zivotni-styl-2026-09-03-cs-spanek-rezim-hygiena`,
    tips: [
      "Držte stejný čas vstávání i o víkendu — hodiny těla řídí ráno, ne melatonin z reklamy.",
      "Ložnici nechte tmavou, tichou a chladnější; obrazovku odložte asi hodinu před spaním.",
      "Cilte na sedm a více hodin. Když nespavost trvá týdny, patří k praktickému lékaři.",
    ],
    question: "Kolik hodin spánku se vám daří držet většinu pracovních nocí?",
  },
  {
    slug: "verejnost-zivotni-styl-2026-09-03-cs-pohyb-sila-rovnovaha-seniori",
    title: "Po pětašedesátce: síla, rovnováha a pád, který zkrátí zdravé roky naráz",
    url: `${ORIGIN}/cs/article/verejnost-zivotni-styl-2026-09-03-cs-pohyb-sila-rovnovaha-seniori`,
    tips: [
      "Choďte většinu dní — cíl je 150–300 minut týdně, ne perfektní sportovní výkon.",
      "Dvakrát týdně přidejte sílu (vlastní váha, gumy, lehké činky).",
      "Po 65 přidávejte rovnováhu: stání na jedné noze u kuchyňské linky stačí začít.",
    ],
    question: "Která část pohybu vám teď chybí nejvíc — chůze, síla, nebo rovnováha?",
  },
  {
    slug: "verejnost-zivotni-styl-2026-09-03-cs-vyziva-stredomorsky-talir",
    title: "Výživa bez extrémů: středomořský talíř v české kuchyni",
    url: `${ORIGIN}/cs/article/verejnost-zivotni-styl-2026-09-03-cs-vyziva-stredomorsky-talir`,
    tips: [
      "Na talíř dejte bílkovinu, zeleninu sezóny a celozrnnou přílohu — ne zázračnou dietu.",
      "Doplněk není oběd. Nejdřív jídlo, teprve potom prášek z reklamy.",
      "Vařte v úterý, ne jen na dovolené: jeden jednoduchý recept týdně drží návyk.",
    ],
    question: "Co na vašem talíři nejčastěji chybí — zelenina, bílkovina, nebo celozrnná příloha?",
  },
  {
    slug: "verejnost-zivotni-styl-2026-09-03-cs-stres-odolnost-spanek",
    title: "Stres a odolnost: spánek, chůze a hranice, kdy už k odborníkovi",
    url: `${ORIGIN}/cs/article/verejnost-zivotni-styl-2026-09-03-cs-stres-odolnost-spanek`,
    tips: [
      "První linie odolnosti je spánek a denní chůze — ne motivační video.",
      "Nastavte jednu hranici: čas vypnutí práce nebo notifikací.",
      "Když úzkost nebo nespavost trvá týdny, patří to k lékaři nebo krizové lince — ne k dalšímu tipu.",
    ],
    question: "Co vám teď nejvíc pomáhá v těžkém týdnu — spánek, pohyb, nebo pevná hranice?",
  },
];

function defaultState() {
  const packs = Object.fromEntries(SEED_PACKS.map((a) => [a.slug, buildPack(a)]));
  return {
    active: true,
    updatedAt: new Date().toISOString(),
    lastRunAt: null,
    processed: Object.keys(packs),
    packs,
    logs: [
      {
        at: new Date().toISOString(),
        level: "info",
        message: "Počáteční balíčky pro 4 články čísla jsou připravené (Seznam Médium + Facebook).",
      },
    ],
    emailQueue: [],
  };
}

function buildPack(article) {
  const seznamTitle = rewriteTitle(article.title);
  const seznamIntro = rewriteIntro(article);
  const seznamCta = `Celý text, praktický protokol a deník návyků MediFlow najdete na ViaLongeVita: ${article.url}`;
  const fbFooter = "Celý vědecký rozpis a praktický protokol najdete na ViaLongeVita – odkaz v prvním komentáři";
  const firstComment = `Odkaz na článek a protokol: ${article.url}\nPrůvodce zdarma: ${ORIGIN}/cs/pruvodce\nRedakce ViaLongeVita · ${FROM_EMAIL}`;
  const facebook = article.tips.map((tip, i) => {
    const other = article.tips.filter((_, j) => j !== i);
    return {
      variant: i + 1,
      post: [
        tip,
        "",
        `Další praktické body z redakce:`,
        `• ${other[0]}`,
        `• ${other[1]}`,
        "",
        article.question,
        "",
        fbFooter,
      ].join("\n"),
      firstComment,
    };
  });
  return {
    slug: article.slug,
    title: article.title,
    url: article.url,
    generatedAt: new Date().toISOString(),
    seznam: {
      title: seznamTitle,
      intro: seznamIntro,
      body: `${seznamIntro}\n\n${article.tips.map((t) => `• ${t}`).join("\n")}\n\n${seznamCta}`,
      cta: seznamCta,
    },
    facebook,
  };
}

function rewriteTitle(title) {
  const base = title.split(":")[0].trim();
  const rest = title.includes(":") ? title.slice(title.indexOf(":") + 1).trim() : "";
  if (/spánek/i.test(title)) return rest ? `Jak spát tak, abyste ráno opravdu vstali: ${rest}` : `Sedm hodin spánku bez zázračných doplňků`;
  if (/pětašedesát|senior/i.test(title)) return `Síla a rovnováha po 65: malé kroky, které drží samostatnost`;
  if (/výživa|talíř/i.test(title)) return `Středomořský talíř po česku — bez extrémních diet`;
  if (/stres/i.test(title)) return `Stres, spánek a chůze: kdy stačí režim a kdy už k odborníkovi`;
  return rest ? `${base} — prakticky, bez hype` : `${title} — redakční pohled ViaLongeVita`;
}

function rewriteIntro(article) {
  return `V redakci ViaLongeVita jsme k tématu „${article.title}“ sepsali srozumitelný návod pro všední týden — bez strašení a bez zázračných doplňků. Tady jsou tři body, které můžete vyzkoušet hned, a odkaz na celý protokol.`;
}

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function sbBase(env) {
  return (env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL || "").replace(/\/$/, "");
}

function sbHeaders(env, extra = {}) {
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  return {
    apikey: key,
    authorization: `Bearer ${key}`,
    "content-type": "application/json",
    ...extra,
  };
}

function adminPassword(env) {
  return String(env.ADMIN_PASSWORD || env.ADMIN_GATE_PASSWORD || "David");
}

function b64url(buf) {
  const bytes = buf instanceof ArrayBuffer ? new Uint8Array(buf) : buf;
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromB64url(str) {
  const pad = "=".repeat((4 - (str.length % 4)) % 4);
  const b64 = (str + pad).replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function hmacSign(secret, payload) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return b64url(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload)));
}

async function makeSession(env) {
  const exp = Date.now() + SESSION_DAYS * 864e5;
  const payload = `admin.${exp}`;
  const sig = await hmacSign(adminPassword(env) + (env.CRON_SECRET || "vlv"), payload);
  return `${payload}.${sig}`;
}

async function readSession(request, env) {
  const raw = (request.headers.get("cookie") || "")
    .split(";")
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${COOKIE}=`));
  if (!raw) return false;
  const token = decodeURIComponent(raw.slice(COOKIE.length + 1));
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [user, exp, sig] = parts;
  if (user !== "admin") return false;
  if (!exp || Number(exp) < Date.now()) return false;
  const expect = await hmacSign(adminPassword(env) + (env.CRON_SECRET || "vlv"), `${user}.${exp}`);
  return sig === expect;
}

function sessionCookie(token, clear = false) {
  if (clear) return `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
  return `${COOKIE}=${encodeURIComponent(token)}; Path=/; Max-Age=${SESSION_DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`;
}

async function loadState(env) {
  const base = sbBase(env);
  const fallback = defaultState();
  if (!base || !env.SUPABASE_SERVICE_ROLE_KEY) return fallback;
  try {
    const res = await fetch(
      `${base}/rest/v1/magazine_monthly_issues?select=editorial_intro,toc_json,published_at&issue_key=eq.${encodeURIComponent(STATE_KEY)}&limit=1`,
      { headers: sbHeaders(env) }
    );
    if (!res.ok) return fallback;
    const rows = await res.json().catch(() => []);
    const row = Array.isArray(rows) ? rows[0] : null;
    if (!row) return fallback;
    let state = null;
    if (row.toc_json && typeof row.toc_json === "object" && !Array.isArray(row.toc_json) && row.toc_json.packs) {
      state = row.toc_json;
    } else if (row.editorial_intro) {
      try {
        state = JSON.parse(row.editorial_intro);
      } catch {
        state = null;
      }
    }
    if (!state || typeof state !== "object") return fallback;
    return {
      ...fallback,
      ...state,
      packs: { ...fallback.packs, ...(state.packs || {}) },
      logs: Array.isArray(state.logs) ? state.logs.slice(-80) : fallback.logs,
      emailQueue: Array.isArray(state.emailQueue) ? state.emailQueue.slice(-120) : [],
      processed: Array.isArray(state.processed) ? state.processed : fallback.processed,
    };
  } catch {
    return fallback;
  }
}

async function saveState(env, state) {
  const base = sbBase(env);
  if (!base || !env.SUPABASE_SERVICE_ROLE_KEY) return false;
  const payload = {
    ...state,
    updatedAt: new Date().toISOString(),
    logs: (state.logs || []).slice(-80),
    emailQueue: (state.emailQueue || []).slice(-120),
  };
  const res = await fetch(`${base}/rest/v1/magazine_monthly_issues?on_conflict=issue_key`, {
    method: "POST",
    headers: sbHeaders(env, { prefer: "resolution=merge-duplicates,return=minimal" }),
    body: JSON.stringify({
      issue_key: STATE_KEY,
      title: "ViaLongeVita growth state",
      editorial_intro: JSON.stringify({ active: payload.active, updatedAt: payload.updatedAt }),
      toc_json: payload,
      newsletter_subject: "growth-state",
      newsletter_preview: payload.active ? "active" : "stopped",
      newsletter_html: "<p>internal</p>",
      subscriber_count: 0,
      newsletter_ready_at: new Date().toISOString(),
      published_at: "1970-01-01T00:00:00Z",
    }),
  });
  return res.ok;
}

function pushLog(state, message, level = "info") {
  state.logs = [{ at: new Date().toISOString(), level, message }, ...(state.logs || [])].slice(0, 80);
}

async function listKvEditorialArticles(env) {
  if (!env?.ACCESS) return [];
  try {
    const raw = await env.ACCESS.get("articles:list");
    const list = JSON.parse(raw || "[]");
    if (!Array.isArray(list)) return [];
    return list
      .filter((a) => a && a.slug)
      .map((a) => ({
        slug: a.slug,
        title: a.title || a.slug,
        excerpt: a.title || "",
        published_at: a.publishedAt || a.published_at || new Date().toISOString(),
        url: `${ORIGIN}/cs/article/${a.slug}`,
        rubrika: a.rubrika || "",
      }));
  } catch {
    return [];
  }
}

async function listMagazineArticles(env) {
  const base = sbBase(env);
  const staticOnes = SEED_PACKS.map((a) => ({
    slug: a.slug,
    title: a.title,
    excerpt: a.tips[0],
    published_at: "2026-11-01T00:00:00Z",
    url: a.url,
  }));
  const kvOnes = await listKvEditorialArticles(env);
  const bySlug = new Map(staticOnes.map((a) => [a.slug, a]));
  for (const k of kvOnes) bySlug.set(k.slug, k);
  if (!base || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return [...bySlug.values()].sort((a, b) => String(b.published_at || "").localeCompare(String(a.published_at || "")));
  }
  try {
    const res = await fetch(
      `${base}/rest/v1/articles?select=slug,title,excerpt,published_at,rubric_slug,locale&published=eq.true&locale=eq.cs&order=published_at.desc&limit=40`,
      { headers: sbHeaders(env) }
    );
    if (!res.ok) {
      return [...bySlug.values()].sort((a, b) => String(b.published_at || "").localeCompare(String(a.published_at || "")));
    }
    const rows = await res.json().catch(() => []);
    const mapped = (Array.isArray(rows) ? rows : []).map((r) => ({
      slug: r.slug,
      title: r.title,
      excerpt: r.excerpt || "",
      published_at: r.published_at,
      url: `${ORIGIN}/cs/article/${r.slug}`,
    }));
    for (const m of mapped) {
      if (!bySlug.has(m.slug)) bySlug.set(m.slug, m);
    }
    // KV wins over Supabase for same slug (editorial source of truth on Free)
    for (const k of kvOnes) bySlug.set(k.slug, k);
    return [...bySlug.values()].sort((a, b) => String(b.published_at || "").localeCompare(String(a.published_at || "")));
  } catch {
    return [...bySlug.values()].sort((a, b) => String(b.published_at || "").localeCompare(String(a.published_at || "")));
  }
}

function packFromArticle(article) {
  const seed = SEED_PACKS.find((s) => s.slug === article.slug);
  if (seed) return buildPack(seed);
  const tips = [
    String(article.excerpt || "").trim() || "Držte jeden malý návyk každý všední den — ne perfektní plán.",
    "Protokol v magazínu rozepisuje konkrétní kroky bez zázračných doplňků.",
    "Když potíže trvají, patří to k praktickému lékaři — ne k dalšímu tipu z internetu.",
  ];
  return buildPack({
    slug: article.slug,
    title: article.title,
    url: article.url,
    tips,
    question: "Co z článku vyzkoušíte jako první tento týden?",
  });
}

async function processNewArticles(env, state, { force = false } = {}) {
  if (!state.active && !force) {
    pushLog(state, "Automat je ZASTAVENO — zpracování článků přeskočeno.");
    return state;
  }
  const articles = await listMagazineArticles(env);
  let added = 0;
  for (const article of articles) {
    if (!force && state.packs?.[article.slug] && (state.processed || []).includes(article.slug)) continue;
    state.packs = state.packs || {};
    state.packs[article.slug] = packFromArticle(article);
    if (!(state.processed || []).includes(article.slug)) {
      state.processed = [...(state.processed || []), article.slug];
      added += 1;
      if (state.active) await pingIndexNow(env, [article.url], state);
    }
  }
  state.lastRunAt = new Date().toISOString();
  pushLog(state, added ? `Zpracováno ${added} nových článků (Seznam + Facebook + IndexNow).` : "Kontrola hotová — nové články nejsou.");
  return state;
}

async function pingIndexNow(env, urls, state) {
  const list = [...new Set((urls || []).filter(Boolean))];
  if (!list.length) return;
  try {
    const res = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "content-type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host: "vialongevita.com",
        key: INDEXNOW_KEY,
        keyLocation: `${ORIGIN}/${INDEXNOW_KEY}.txt`,
        urlList: list.slice(0, 80),
      }),
    });
    pushLog(state, `IndexNow: ${res.status} pro ${list.length} URL`);
  } catch (err) {
    pushLog(state, `IndexNow selhalo: ${String(err?.message || err)}`, "warn");
  }
}

async function sendWelcomeEmail(env, email, locale, state) {
  const cs = locale !== "en";
  const guide = cs ? `${ORIGIN}/cs/pruvodce` : `${ORIGIN}/en/guide`;
  const sub = cs ? `${ORIGIN}/cs/predplatne` : `${ORIGIN}/en/predplatne`;
  const subject = cs ? "Váš průvodce ViaLongeVita je připravený" : "Your ViaLongeVita guide is ready";
  const text = cs
    ? [
        "Dobrý den,",
        "",
        "děkujeme za zájem o ViaLongeVita.",
        `Průvodce „Pět návyků pro spánek a zdravé roky“ je tady: ${guide}`,
        "",
        "Když chcete jít dál, Předplatné Redakce za 25 Kč měsíčně (nebo 250 Kč ročně) odemyká praktický protokol a osobní deník návyků MediFlow:",
        sub,
        "",
        "S pozdravem",
        "Redakce ViaLongeVita",
        FROM_EMAIL,
      ].join("\n")
    : [
        "Hello,",
        "",
        "Thanks for following ViaLongeVita.",
        `Your guide is here: ${guide}`,
        "",
        "The Desk subscription ($1/month or $10/year) unlocks the step-by-step protocol and MediFlow habit journal:",
        sub,
        "",
        "ViaLongeVita desk",
        FROM_EMAIL,
      ].join("\n");
  const html = `<!doctype html><html lang="${cs ? "cs" : "en"}"><body style="background:#f6f1e7;color:#1c140c;font-family:Georgia,serif;padding:24px"><div style="max-width:560px;margin:auto;background:#fbf7ef;border:1px solid #eadfce;padding:24px"><p style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#8a6a2f">ViaLongeVita</p><h1 style="font-size:1.5rem">${esc(subject)}</h1><p>${cs ? "Průvodce je otevřený hned:" : "Your guide is open now:"} <a href="${guide}">${guide}</a></p><p>${cs ? "Předplatné Redakce 25 Kč / měsíc odemyká protokol a deník MediFlow:" : "Desk subscription unlocks the protocol and MediFlow journal:"} <a href="${sub}">${sub}</a></p><p style="margin-top:1.5rem;font-size:.9rem">${FROM_NAME} · <a href="mailto:${FROM_EMAIL}">${FROM_EMAIL}</a></p></div></body></html>`;

  const entry = {
    at: new Date().toISOString(),
    email,
    locale: cs ? "cs" : "en",
    subject,
    status: "queued",
  };

  if (!state.active) {
    entry.status = "skipped_stopped";
    state.emailQueue = [entry, ...(state.emailQueue || [])];
    pushLog(state, `E-mail pro ${email} neodeslán — automat je ZASTAVENO.`);
    return entry;
  }

  try {
    if (env.EMAIL?.send) {
      await env.EMAIL.send({
        to: email,
        from: { email: FROM_EMAIL, name: FROM_NAME },
        replyTo: FROM_EMAIL,
        subject,
        html,
        text,
      });
      entry.status = "sent";
      pushLog(state, `Uvítací e-mail odeslán na ${email}`);
    } else if (env.RESEND_API_KEY) {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          authorization: `Bearer ${env.RESEND_API_KEY}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          from: `${FROM_NAME} <${FROM_EMAIL}>`,
          to: [email],
          subject,
          html,
          text,
        }),
      });
      entry.status = res.ok ? "sent" : "ready_to_send";
      pushLog(state, res.ok ? `Resend odeslal e-mail na ${email}` : `Resend ${res.status} — e-mail zalogován jako připravený`);
    } else {
      entry.status = "ready_to_send";
      entry.preview = text;
      pushLog(state, `Připraveno k odeslání na ${email} (chybí EMAIL binding / RESEND_API_KEY)`);
    }
  } catch (err) {
    entry.status = "ready_to_send";
    entry.error = String(err?.message || err);
    pushLog(state, `E-mail na ${email} zalogován (chyba odeslání: ${entry.error})`, "warn");
  }
  state.emailQueue = [entry, ...(state.emailQueue || [])];
  return entry;
}

async function listSubscribers(env) {
  const base = sbBase(env);
  if (!base || !env.SUPABASE_SERVICE_ROLE_KEY) return [];
  const res = await fetch(
    `${base}/rest/v1/newsletter_subscribers?select=email,locale,source,created_at&or=(source.eq.vialongevita,source.eq.vialongevita-article,source.eq.vialongevita-inzerce,source.like.vialongevita*)&order=created_at.desc&limit=500`,
    { headers: sbHeaders(env) }
  );
  if (!res.ok) return [];
  const rows = await res.json().catch(() => []);
  return Array.isArray(rows) ? rows : [];
}

function loginPage(error = "") {
  return new Response(
    `<!doctype html><html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Admin — ViaLongeVita</title>
<style>body{margin:0;background:#f6f1e7;color:#1c140c;font:16px/1.5 Georgia,serif}main{max-width:22rem;margin:4rem auto;padding:1.5rem;background:#fbf7ef;border:1px solid #eadfce}label{display:block;margin:.8rem 0 .25rem;font-size:.85rem}input{width:100%;box-sizing:border-box;padding:.55rem .7rem;border:1px solid #cfc0a8;background:#fffdf8}button{margin-top:1rem;width:100%;padding:.7rem;border:0;background:#1c140c;color:#fbf7ef;font-weight:700;cursor:pointer}.err{color:#8a2f2f;font-size:.9rem}</style></head>
<body><main><p style="letter-spacing:.12em;text-transform:uppercase;color:#8a6a2f;font-size:.72rem">ViaLongeVita</p><h1>Administrace</h1>${error ? `<p class="err">${esc(error)}</p>` : ""}
<form method="post" action="/admin/login"><label>Uživatel</label><input name="username" autocomplete="username" required value="admin"><label>Heslo</label><input type="password" name="password" autocomplete="current-password" required><button type="submit">Přihlásit</button></form></main></body></html>`,
    { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" } }
  );
}

function dashboardHtml(state, subscribers) {
  const active = !!state.active;
  const packs = Object.values(state.packs || {}).sort((a, b) => String(b.generatedAt).localeCompare(String(a.generatedAt)));
  const logs = state.logs || [];
  const queue = state.emailQueue || [];
  const cards = packs
    .map((p) => {
      const fb = (p.facebook || [])
        .map(
          (v) => `<div class="copy-block"><div class="row"><strong>Facebook · varianta ${v.variant}</strong><button type="button" data-copy="${esc(v.post)}">Kopírovat text</button></div><pre>${esc(v.post)}</pre><div class="row"><strong>1. komentář</strong><button type="button" data-copy="${esc(v.firstComment)}">Kopírovat text</button></div><pre>${esc(v.firstComment)}</pre></div>`
        )
        .join("");
      const seznamBody = `${p.seznam?.title || ""}\n\n${p.seznam?.body || ""}`;
      return `<article class="card"><h3>${esc(p.title)}</h3><p class="meta"><a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.slug)}</a> · ${esc(p.generatedAt || "")}</p>
<div class="copy-block"><div class="row"><strong>Seznam Médium</strong><button type="button" data-copy="${esc(seznamBody)}">Kopírovat text</button></div><pre>${esc(seznamBody)}</pre></div>${fb}</article>`;
    })
    .join("");

  const subRows = subscribers
    .map((s) => `<tr><td>${esc(s.email)}</td><td>${esc(s.locale || "")}</td><td>${esc(s.source || "")}</td><td>${esc(s.created_at || "")}</td></tr>`)
    .join("");

  return `<!doctype html><html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Admin — ViaLongeVita</title>
<style>
body{margin:0;background:#f6f1e7;color:#1c140c;font:15px/1.5 Georgia,serif}
header{display:flex;flex-wrap:wrap;gap:1rem;justify-content:space-between;align-items:center;padding:1rem 1.25rem;background:#1c140c;color:#fbf7ef}
header a{color:#fbf7ef}
main{max-width:72rem;margin:0 auto;padding:1.25rem}
.switch{padding:1.1rem 1.2rem;border:2px solid ${active ? "#2f6b3a" : "#8a2f2f"};background:${active ? "#e8f2ea" : "#f8e8e8"}}
.switch strong{font-size:1.15rem}
.actions{display:flex;flex-wrap:wrap;gap:.5rem;margin-top:.75rem}
button,.btn{border:1px solid #1c140c;background:#1c140c;color:#fbf7ef;padding:.45rem .75rem;font:700 .75rem/1 sans-serif;letter-spacing:.04em;text-transform:uppercase;cursor:pointer;text-decoration:none}
button.secondary,.btn.secondary{background:#fbf7ef;color:#1c140c}
.card{margin:1rem 0;padding:1rem;background:#fbf7ef;border:1px solid #eadfce}
.row{display:flex;flex-wrap:wrap;gap:.5rem;justify-content:space-between;align-items:center;margin:.4rem 0}
pre{white-space:pre-wrap;background:#fffdf8;border:1px solid #eadfce;padding:.7rem;font:13px/1.45 ui-monospace,Consolas,monospace;max-height:14rem;overflow:auto}
table{width:100%;border-collapse:collapse;font-size:.9rem}
td,th{border-bottom:1px solid #eadfce;padding:.4rem;text-align:left}
.meta{color:#5a4a36;font-size:.85rem}
.ok{color:#2f6b3a}
</style></head>
<body>
<header><div><strong>ViaLongeVita · Admin</strong><div class="meta" style="color:#d9cbb6">Skrytá administrace · noindex</div></div>
<nav><a class="btn secondary" href="/admin/export.csv">Export CSV</a> <a class="btn secondary" href="/admin/logout">Odhlásit</a></nav></header>
<main>
<section class="switch">
<p>Automatický marketing: <strong class="${active ? "ok" : ""}">${active ? "AKTIVNÍ" : "ZASTAVENO"}</strong></p>
<p class="meta">Poslední běh: ${esc(state.lastRunAt || "ještě neběžel")} · aktualizace stavu: ${esc(state.updatedAt || "")}</p>
<div class="actions">
<form method="post" action="/admin/automation">${active ? '<button type="submit" name="active" value="0">Zastavit automat</button>' : '<button type="submit" name="active" value="1">Spustit automat</button>'}</form>
<form method="post" action="/admin/run"><button type="submit" class="secondary">Spustit kontrolu teď</button></form>
</div>
</section>

<section class="card">
<h2>E-mailové kontakty (${subscribers.length})</h2>
<p class="meta">Zdroj: formulář Průvodce do e-mailu · odesílatel ${FROM_EMAIL}</p>
<div style="overflow:auto"><table><thead><tr><th>E-mail</th><th>Jazyk</th><th>Zdroj</th><th>Vytvořeno</th></tr></thead><tbody>${subRows || "<tr><td colspan=4>Zatím žádné kontakty.</td></tr>"}</tbody></table></div>
</section>

<section class="card">
<h2>Fronta / log e-mailů</h2>
${queue.length ? `<table><thead><tr><th>Čas</th><th>E-mail</th><th>Stav</th><th>Předmět</th></tr></thead><tbody>${queue
  .slice(0, 40)
  .map((q) => `<tr><td>${esc(q.at)}</td><td>${esc(q.email)}</td><td>${esc(q.status)}</td><td>${esc(q.subject || "")}</td></tr>`)
  .join("")}</tbody></table>` : "<p class='meta'>Zatím prázdné.</p>"}
</section>

<section>
<h2>Připravené výstupy</h2>
${cards || "<p>Zatím žádné balíčky.</p>"}
</section>

<section class="card">
<h2>Log automatizace</h2>
<ul>${logs.map((l) => `<li><span class="meta">${esc(l.at)}</span> — ${esc(l.message)}</li>`).join("")}</ul>
</section>
</main>
<script>
document.querySelectorAll("[data-copy]").forEach(function(btn){
  btn.addEventListener("click",function(){
    var t=btn.getAttribute("data-copy")||"";
    navigator.clipboard.writeText(t).then(function(){var o=btn.textContent;btn.textContent="Zkopírováno";setTimeout(function(){btn.textContent=o},1200)}).catch(function(){});
  });
});
</script>
</body></html>`;
}

export async function handleGrowthRequest(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, "") || "/";

  if (path === `/${INDEXNOW_KEY}.txt` || path === `/${INDEXNOW_KEY}`) {
    return new Response(INDEXNOW_KEY, {
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=86400" },
    });
  }

  if (path === "/sitemap.xml" || path === "/rss.xml" || path === "/feed.xml" || path === "/feed-cs.xml") {
    return serveFeeds(path, env);
  }

  if (path === "/admin" || path === "/admin/login") {
    if (request.method === "POST" && path === "/admin/login") {
      const form = await request.formData().catch(() => null);
      const user = String(form?.get("username") || "");
      const pass = String(form?.get("password") || "");
      if (user === "admin" && pass === adminPassword(env)) {
        const token = await makeSession(env);
        return new Response(null, {
          status: 303,
          headers: { location: "/admin", "set-cookie": sessionCookie(token) },
        });
      }
      return loginPage("Neplatné jméno nebo heslo.");
    }
    if (!(await readSession(request, env))) return loginPage();
    let state = await loadState(env);
    if (!state.packs || Object.keys(state.packs).length < 4) {
      state = await processNewArticles(env, state, { force: true });
      await saveState(env, state);
    }
    const subscribers = await listSubscribers(env);
    return new Response(dashboardHtml(state, subscribers), {
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" },
    });
  }

  if (path === "/admin/logout") {
    return new Response(null, {
      status: 303,
      headers: { location: "/admin/login", "set-cookie": sessionCookie("", true) },
    });
  }

  if (!(await readSession(request, env)) && path.startsWith("/admin/")) {
    return Response.redirect(`${ORIGIN}/admin/login`, 303);
  }

  if (path === "/admin/export.csv" && request.method === "GET") {
    const subscribers = await listSubscribers(env);
    const csv = ["email,locale,source,created_at", ...subscribers.map((s) => [s.email, s.locale, s.source, s.created_at].map((v) => `"${String(v || "").replace(/"/g, '""')}"`).join(","))].join("\n");
    return new Response(csv, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": 'attachment; filename="vialongevita-leads.csv"',
        "cache-control": "no-store",
      },
    });
  }

  if (path === "/admin/automation" && request.method === "POST") {
    const form = await request.formData();
    const state = await loadState(env);
    state.active = String(form.get("active")) === "1";
    pushLog(state, state.active ? "Automatický marketing: AKTIVNÍ" : "Automatický marketing: ZASTAVENO");
    await saveState(env, state);
    return Response.redirect(`${ORIGIN}/admin`, 303);
  }

  if (path === "/admin/run" && request.method === "POST") {
    let state = await loadState(env);
    state = await processNewArticles(env, state, { force: true });
    await saveState(env, state);
    return Response.redirect(`${ORIGIN}/admin`, 303);
  }

  if (path === "/api/cron/vlv-growth") {
    const secret = env.CRON_SECRET;
    const auth = request.headers.get("authorization") || "";
    const q = url.searchParams.get("secret") || "";
    if (!secret || (auth !== `Bearer ${secret}` && q !== secret)) {
      return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }
    let state = await loadState(env);
    state = await processNewArticles(env, state);
    await saveState(env, state);
    return Response.json({
      ok: true,
      active: state.active,
      lastRunAt: state.lastRunAt,
      packs: Object.keys(state.packs || {}).length,
    });
  }

  return null;
}

async function serveFeeds(path, env) {
  const articles = await listMagazineArticles(env);
  const sorted = [...articles].sort((a, b) => String(b.published_at || "").localeCompare(String(a.published_at || "")));
  if (path === "/sitemap.xml") {
    const staticUrls = [
      `${ORIGIN}/cs`,
      `${ORIGIN}/en`,
      `${ORIGIN}/cs/vialongevita/salon`,
      `${ORIGIN}/cs/vialongevita/trziste`,
      `${ORIGIN}/cs/predplatne`,
      `${ORIGIN}/cs/pruvodce`,
      `${ORIGIN}/cs/search`,
      `${ORIGIN}/cs/terms`,
      `${ORIGIN}/cs/privacy`,
    ];
    const urls = [
      ...staticUrls.map((loc) => ({ loc, lastmod: new Date().toISOString().slice(0, 10) })),
      ...sorted.map((a) => ({
        loc: a.url,
        lastmod: String(a.published_at || "").slice(0, 10) || new Date().toISOString().slice(0, 10),
      })),
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `<url><loc>${esc(u.loc)}</loc><lastmod>${esc(u.lastmod)}</lastmod></url>`)
      .join("\n")}\n</urlset>`;
    return new Response(xml, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=900" } });
  }
  const items = sorted
    .slice(0, 40)
    .map(
      (a) => `<item><title>${esc(a.title)}</title><link>${esc(a.url)}</link><guid>${esc(a.url)}</guid><pubDate>${esc(new Date(a.published_at || Date.now()).toUTCString())}</pubDate><description>${esc(a.excerpt || a.title)}</description></item>`
    )
    .join("");
  const rss = `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>ViaLongeVita</title><link>${ORIGIN}/cs</link><description>Magazín o spánku, pohybu, výživě a zdravém stárnutí.</description><language>cs</language>${items}</channel></rss>`;
  return new Response(rss, { headers: { "content-type": "application/rss+xml; charset=utf-8", "cache-control": "public, max-age=900" } });
}

export async function onMagazineSubscribe(env, { email, locale }) {
  let state = await loadState(env);
  await sendWelcomeEmail(env, email, locale, state);
  await saveState(env, state);
  return state;
}

export async function runGrowthCron(env) {
  let state = await loadState(env);
  state = await processNewArticles(env, state);
  await saveState(env, state);
  return state;
}

export { FROM_EMAIL as VLV_FROM_EMAIL, INDEXNOW_KEY as VLV_INDEXNOW_KEY, STATE_KEY as VLV_GROWTH_STATE_KEY };
