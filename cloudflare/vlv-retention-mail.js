/**
 * ViaLongeVita PRO retention tips (day 0 / 3 / 7 / 11 + Monday).
 * Sends via Cloudflare Email binding, then Resend (RESEND_API_KEY).
 * Dedupe keys live in ACCESS KV — the same tip never sends twice.
 */
const ORIGIN = "https://vialongevita.com";
const FROM_NAME = "Redakce ViaLongeVita";
const FROM_EMAIL = "info@vialongevita.com";
const FROM_CANDIDATES = ["info@vialongevita.com", "info@medscopeglobal.com"];
const HOME = "https://vialongevita.com";

const RETENTION_KINDS = {
  day0: "retention:day0",
  day3: "retention:day3",
  day7: "retention:day7",
  day11: "retention:day11",
  monday: "retention:monday",
};

function normEmail(email) {
  return String(email || "")
    .trim()
    .toLowerCase();
}

function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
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

function tipsOptOutKey(email) {
  return `tipsoptout:${normEmail(email)}`;
}

function tipSecrets(env) {
  // Prefer dedicated protocol HMAC, then webhook secrets (synced locally for audits).
  // Never use the Stripe API key for tip unsubscribe signatures.
  return [
    ...new Set(
      [
        env?.PROTOCOL_PASS_SECRET,
        env?.VLV_STRIPE_WEBHOOK_SECRET,
        env?.STRIPE_WEBHOOK_SECRET,
      ]
        .map((v) => String(v || "").trim())
        .filter(Boolean),
    ),
  ];
}

function tipSecret(env) {
  return tipSecrets(env)[0] || "";
}

async function hmacHex(secret, message) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function tipsUnsubUrl(env, email, locale = "cs") {
  const to = normEmail(email);
  const secret = tipSecret(env);
  const loc = locale === "en" ? "en" : "cs";
  if (!secret || !validEmail(to)) {
    return `${ORIGIN}/${loc}/ucet`;
  }
  const s = await hmacHex(secret, `tips-optout:${to}`);
  return `${ORIGIN}/${loc}/tipy-odhlasit?e=${encodeURIComponent(to)}&s=${s}`;
}

export async function isTipsOptedOut(env, email) {
  if (!env?.ACCESS) return false;
  const to = normEmail(email);
  if (await env.ACCESS.get(tipsOptOutKey(to))) return true;
  const acct = await env.ACCESS.get(`acct:${to}`);
  if (!acct) return false;
  try {
    return !!JSON.parse(acct).tipsOptOut;
  } catch {
    return false;
  }
}

export async function setTipsOptOut(env, email) {
  const to = normEmail(email);
  if (!env?.ACCESS || !validEmail(to)) return false;
  await env.ACCESS.put(tipsOptOutKey(to), "1");
  const raw = await env.ACCESS.get(`acct:${to}`);
  if (raw) {
    try {
      const account = JSON.parse(raw);
      account.tipsOptOut = true;
      account.updatedAt = Date.now();
      await env.ACCESS.put(`acct:${to}`, JSON.stringify(account));
    } catch {
      /* ignore */
    }
  }
  return true;
}

function buildTipMail(kind, unsubUrl) {
  // Required pricing line on every retention mail (tripwire → year/month).
  const PRICING_HTML =
    "Cena: <strong>49&nbsp;Kč</strong> za 14 dní, poté <strong>1&nbsp;490&nbsp;Kč/rok</strong> nebo <strong>249&nbsp;Kč/měsíc</strong>. Zrušení jedním klikem v Účtu.";
  const PRICING_TEXT =
    "Cena: 49 Kč za 14 dní, poté 1 490 Kč/rok nebo 249 Kč/měsíc. Zrušení jedním klikem v Účtu.";
  const button = (label, href) =>
    `<p style="margin:0 0 1.1rem"><a href="${href}" style="display:inline-block;background:#1c140c;color:#fbf7ef;text-decoration:none;padding:.9rem 1.15rem;font:700 .95rem/1.2 system-ui,sans-serif">${escHtml(label)}</a></p>`;
  const wrap = (subject, headline, paragraphs, ctaLabel) => {
    const withPricing = [...paragraphs, PRICING_HTML];
    const leadHtml = withPricing.map((p) => `<p style="margin:0 0 1rem;font-size:1.02rem;line-height:1.55">${p}</p>`).join("");
    const text = [
      "Dobrý den,",
      "",
      headline,
      "",
      ...paragraphs.map((p) => p.replace(/<[^>]+>/g, "")),
      "",
      PRICING_TEXT,
      "",
      `${ctaLabel}: ${HOME}`,
      "",
      `Odhlásit tipy: ${unsubUrl}`,
      "",
      "Redakce ViaLongeVita",
      FROM_EMAIL,
    ].join("\n");
    const html = `<!doctype html><html lang="cs"><body style="margin:0;background:#f6f1e7;color:#1c140c;font-family:Georgia,'Times New Roman',serif">
<div style="max-width:36rem;margin:0 auto;padding:28px 18px">
  <div style="background:#fbf7ef;border:1px solid #d9cbb6;padding:1.6rem 1.45rem">
    <p style="margin:0 0 .85rem;font:700 11px/1.4 system-ui,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#8a6a2f">Redakce ViaLongeVita</p>
    <h1 style="margin:0 0 .75rem;font-size:1.45rem;line-height:1.25;font-weight:400">${escHtml(headline)}</h1>
    ${leadHtml}
    ${button(ctaLabel, HOME)}
    <p style="margin:1.2rem 0 0;font-size:.82rem;color:#5c4d3a">${FROM_NAME} · <a href="mailto:${FROM_EMAIL}" style="color:#5c4d3a">${FROM_EMAIL}</a><br>
    <a href="${unsubUrl}" style="color:#5c4d3a">Odhlásit tipy e-mailem</a></p>
  </div>
</div></body></html>`;
    return { subject, text, html };
  };

  if (kind === "day0") {
    return wrap(
      "Váš plán Štíhlý talíř je aktivní (začněte dnešní večeří za 10 sekund)",
      "Děkujeme — 14 dní ViaLongeVita PRO je aktivních",
      [
        "Děkujeme, že jste aktivovali 14 dní ViaLongeVita PRO. Metoda Štíhlý talíř je teď připravená ve vašem účtu.",
        "<strong>Váš jediný úkol na dnešek (zabere 10 sekund):</strong> Klikněte na fotku své dnešní večeře. Aplikace vám okamžitě ukáže tzv. Večerní pojistku — přesný tip, co doplnit, abyste večer neměli chuť na sladké a tělo přes noc chránilo svaly. Žádné vážení na gramy. Stačí 3 kliknutí podle fotky.",
      ],
      "Otevřít můj Chytrý talíř",
    );
  }
  if (kind === "day3") {
    return wrap(
      "Proč odpoledne přichází únava a chuť na sladké (a jak to dnes vypnout)",
      "Pravidlo ranní kotvy",
      [
        "Odpolední únava a chuť na sladké často přicházejí proto, že ráno chybí dostatek bílkovin. <strong>Pravidlo ranní kotvy</strong> v aplikaci drží ranní bílkoviny tak, aby hladina cukru v krvi zůstala klidnější až do odpoledne.",
        "84&nbsp;% čtenářů uvádí, že večerní chutě polevují už v prvních 10 dnech — když ranní kotvu drží.",
      ],
      "Zkontrolovat dnešní snídani v Talíři",
    );
  }
  if (kind === "day7") {
    return wrap(
      "První týden za vámi: 10 minut doma, které zrychlí výsledek",
      "Jste v polovině 14denní zkoušky",
      [
        "První týden ViaLongeVita PRO máte za sebou. Vedle Talíře máte i <strong>Domácí cvičení a protokoly</strong> — jednoduchá 10minutová sezení podle dat WHO a NZIP, která zvládnete doma.",
        "Deset minut dnes stačí, aby síla a stabilita držely tempo s jídelníčkem.",
      ],
      "Otevřít 10minutový protokol pro sílu a stabilitu",
    );
  }
  if (kind === "day11") {
    return wrap(
      "Připomínka: Za 3 dny končí vaše 14denní zkouška ViaLongeVita PRO",
      "Za 3 dny pokračuje roční plán — nic nemusíte dělat",
      [
        "Vaše 14denní zkouška za 49&nbsp;Kč za 3 dny přirozeně pokračuje na roční plán <strong>1&nbsp;490&nbsp;Kč/rok</strong> (asi 124&nbsp;Kč měsíčně — o 50&nbsp;% méně než 249&nbsp;Kč/měsíc). Uložená data zůstávají.",
        "Kdykoli můžete zrušit jedním klikem v Účtu. Pokud chcete pokračovat, nemusíte nic dělat.",
      ],
      "Přejít do mého Talíře",
    );
  }
  // monday
  return wrap(
    "Pondělní protokol ViaLongeVita: Jak zvládnout oběd v restauraci bez výčitek",
    "Tři body na dnešní oběd",
    [
      "<strong>1.</strong> Běžné české jídlo zaznamenáte z fotky za 5 sekund.",
      "<strong>2.</strong> Sledujte Cukr pod kontrolou a zbývající bílkoviny.",
      "<strong>3.</strong> Večer použijte Večerní pojistku pro klidný noční metabolismus.",
    ],
    "Naplánovat dnešní den v aplikaci",
  );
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

async function sendViaResend(env, to, subject, text, html) {
  const key = String(env.RESEND_API_KEY || "").trim();
  if (!key) return { ok: false, error: "resend_missing" };
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: `${FROM_NAME} <${FROM_EMAIL}>`,
      to: [to],
      subject,
      text,
      html,
    }),
  });
  if (!res.ok) return { ok: false, error: `resend_${res.status}` };
  return { ok: true, via: "resend" };
}

/**
 * @param {"day0"|"day3"|"day7"|"day11"|"monday"} kind
 * @param {{ force?: boolean, weekKey?: string }} [opts]
 */
export async function sendRetentionEmail(env, email, kind, opts = {}) {
  const to = normEmail(email);
  if (!validEmail(to) || to.endsWith("@example.com")) return { ok: false, error: "bad_email" };
  if (!(kind in RETENTION_KINDS)) return { ok: false, error: "bad_kind" };
  if (await isTipsOptedOut(env, to)) return { ok: true, via: "opted_out" };

  let dedupeKind = RETENTION_KINDS[kind];
  if (kind === "monday") {
    // One Monday tip per ISO week.
    const weekKey = opts.weekKey || mondayWeekKey(new Date());
    dedupeKind = `retention:monday:${weekKey}`;
  }

  if (env.ACCESS && !opts.force) {
    const prior = await env.ACCESS.get(mailSentKey(dedupeKind, to));
    if (prior && !String(prior).startsWith("queued:")) {
      return { ok: true, via: "deduped" };
    }
  }

  const unsubUrl = await tipsUnsubUrl(env, to, "cs");
  const mail = buildTipMail(kind, unsubUrl);

  const cf = await sendViaCfEmail(env, to, mail.subject, mail.text, mail.html);
  if (cf.ok) {
    if (env.ACCESS) await env.ACCESS.put(mailSentKey(dedupeKind, to), cf.via, { expirationTtl: 400 * 86400 });
    return cf;
  }

  const resend = await sendViaResend(env, to, mail.subject, mail.text, mail.html);
  if (resend.ok) {
    if (env.ACCESS) await env.ACCESS.put(mailSentKey(dedupeKind, to), resend.via, { expirationTtl: 400 * 86400 });
    return resend;
  }

  if (env.ACCESS) {
    await env.ACCESS.put(mailSentKey(dedupeKind, to), `queued:${Date.now()}`, { expirationTtl: 15 * 60 });
  }
  return {
    ok: false,
    error: [cf.error, resend.error].filter(Boolean).join(" | ") || "send_failed",
  };
}

function mondayWeekKey(d) {
  const dt = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((dt - yearStart) / 86400000 + 1) / 7);
  return `${dt.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

export function retentionAnchorSec(account, subObj) {
  const trialStart = Number(subObj?.trial_start || 0);
  if (Number.isFinite(trialStart) && trialStart > 0) return trialStart;
  const created = Number(subObj?.created || 0);
  if (Number.isFinite(created) && created > 0) return created;
  const fromAcct = Number(account?.retentionAnchor || 0);
  if (Number.isFinite(fromAcct) && fromAcct > 0) return fromAcct;
  const createdAt = Number(account?.createdAt || 0);
  if (createdAt > 1e12) return Math.floor(createdAt / 1000);
  if (createdAt > 0) return Math.floor(createdAt);
  return Math.floor(Date.now() / 1000);
}

function daysSince(anchorSec, nowSec = Math.floor(Date.now() / 1000)) {
  return Math.floor((nowSec - anchorSec) / 86400);
}

async function listAccounts(env) {
  if (!env?.ACCESS?.list) return [];
  const out = [];
  let cursor;
  do {
    const page = await env.ACCESS.list({ prefix: "acct:", cursor, limit: 1000 });
    for (const key of page.keys || []) {
      const raw = await env.ACCESS.get(key.name);
      if (!raw) continue;
      try {
        const account = JSON.parse(raw);
        if (account?.email) out.push(account);
      } catch {
        /* skip */
      }
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  return out;
}

function isTrialingOrActive(account) {
  const s = String(account?.subStatus || "");
  return s === "trialing" || s === "active";
}

function isActivePro(account) {
  return String(account?.subStatus || "") === "active";
}

/** Daily 07:00 UTC — day 3 / 7 / 11 tips for trialing + active. */
export async function runRetentionDayCron(env) {
  const accounts = await listAccounts(env);
  const summary = { scanned: accounts.length, day3: 0, day7: 0, day11: 0, skipped: 0, failed: 0 };
  const now = Math.floor(Date.now() / 1000);
  for (const account of accounts) {
    if (!isTrialingOrActive(account)) {
      summary.skipped += 1;
      continue;
    }
    if (await isTipsOptedOut(env, account.email)) {
      summary.skipped += 1;
      continue;
    }
    const anchor = retentionAnchorSec(account, null);
    const day = daysSince(anchor, now);
    let kind = null;
    if (day === 3) kind = "day3";
    else if (day === 7) kind = "day7";
    else if (day === 11) kind = "day11";
    else {
      summary.skipped += 1;
      continue;
    }
    const result = await sendRetentionEmail(env, account.email, kind);
    if (result.ok && result.via !== "deduped" && result.via !== "opted_out") summary[kind] += 1;
    else if (!result.ok) summary.failed += 1;
    else summary.skipped += 1;
  }
  return { ok: true, ...summary };
}

/** Monday 06:30 UTC — weekly tip for active PRO. */
export async function runRetentionMondayCron(env) {
  const accounts = await listAccounts(env);
  const weekKey = mondayWeekKey(new Date());
  const summary = { scanned: accounts.length, sent: 0, skipped: 0, failed: 0, weekKey };
  for (const account of accounts) {
    if (!isActivePro(account)) {
      summary.skipped += 1;
      continue;
    }
    if (await isTipsOptedOut(env, account.email)) {
      summary.skipped += 1;
      continue;
    }
    const result = await sendRetentionEmail(env, account.email, "monday", { weekKey });
    if (result.ok && result.via !== "deduped" && result.via !== "opted_out") summary.sent += 1;
    else if (!result.ok) summary.failed += 1;
    else summary.skipped += 1;
  }
  return { ok: true, ...summary };
}

export async function tipsUnsubscribePage(request, env) {
  const url = new URL(request.url);
  const locale = url.pathname.includes("/en/") || url.pathname.startsWith("/en") ? "en" : "cs";
  const cs = locale !== "en";
  const email = normEmail(url.searchParams.get("e"));
  const sig = String(url.searchParams.get("s") || "");
  const secrets = tipSecrets(env);
  let ok = false;
  if (validEmail(email) && secrets.length && sig) {
    for (const secret of secrets) {
      const expect = await hmacHex(secret, `tips-optout:${email}`);
      if (expect === sig) {
        await setTipsOptOut(env, email);
        ok = true;
        break;
      }
    }
  }
  const title = cs ? "Odhlášení tipů" : "Unsubscribe tips";
  const body = ok
    ? cs
      ? `<h1>Tipy jsou odhlášené</h1><p>E-mail <strong>${escHtml(email)}</strong> už nebude dostávat tipy ViaLongeVita PRO. Magazín a účet zůstávají.</p><p><a href="/${locale}">Zpět do magazínu</a></p>`
      : `<h1>Tips unsubscribed</h1><p><strong>${escHtml(email)}</strong> will no longer get ViaLongeVita PRO tips. Magazine and account stay.</p><p><a href="/${locale}">Back to the magazine</a></p>`
    : cs
      ? `<h1>Odkaz neplatí</h1><p>Odkaz na odhlášení tipů je neplatný nebo vypršel. Napište na <a href="mailto:${FROM_EMAIL}">${FROM_EMAIL}</a>.</p>`
      : `<h1>Link invalid</h1><p>This unsubscribe link is invalid or expired. Write to <a href="mailto:${FROM_EMAIL}">${FROM_EMAIL}</a>.</p>`;
  return new Response(
    `<!doctype html><html lang="${cs ? "cs" : "en"}"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${title}</title></head><body style="margin:0;background:#f6f1e7;color:#1c140c;font-family:Georgia,serif"><div style="max-width:36rem;margin:2rem auto;padding:1.5rem;background:#fbf7ef;border:1px solid #d9cbb6">${body}</div></body></html>`,
    { status: ok ? 200 : 400, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } },
  );
}
