import catalog from "./vlv-go.json";
import { onMagazineSubscribe } from "./vlv-growth.js";

const OFF_TOPIC = /casino|sázk|sazk|porn|crypto|forex|binance|onlyfans|hazard|betting|gambling/i;
const DESKS = new Set(["spanek", "pohyb", "jidlo", "starnuti", "prevence"]);

const PLANS = {
  cs: {
    month: { amount: 2500, currency: "czk", interval: "month", name: "ViaLongeVita Redakce měsíčně", product: "public-month" },
    year: { amount: 25000, currency: "czk", interval: "year", name: "ViaLongeVita Redakce ročně", product: "public-year" },
  },
  en: {
    month: { amount: 100, currency: "usd", interval: "month", name: "ViaLongeVita monthly", product: "public-month" },
    year: { amount: 1000, currency: "usd", interval: "year", name: "ViaLongeVita yearly", product: "public-year" },
  },
};

function page(title, body) {
  return new Response(
    `<!doctype html><html lang="cs"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><body style="margin:0;background:#f6f1e7;color:#1c140c;font:18px/1.5 Georgia,serif"><main style="max-width:36rem;margin:auto;padding:2.5rem 1.25rem">${body}</main>`,
    { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } }
  );
}

export function magazineMiss(locale) {
  const cs = locale !== "en";
  const home = cs ? "/cs" : "/en";
  return new Response(
    `<!doctype html><html lang="${cs ? "cs" : "en"}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ViaLongeVita</title><body style="margin:0;background:#f6f1e7;color:#1c140c;font:18px/1.5 Georgia,serif"><main style="max-width:36rem;margin:auto;padding:2.5rem 1.25rem"><p>ViaLongeVita</p><h1>${cs ? "Tahle strana v čísle není." : "This page is not in the issue."}</h1><p><a href="${home}">${cs ? "Aktuální číslo" : "Current issue"}</a> · <a href="${home}/search">${cs ? "Hledat" : "Search"}</a></p></main>`,
    { status: 404, headers: { "content-type": "text/html; charset=utf-8" } }
  );
}

export function goRedirect(url) {
  const slug = decodeURIComponent(url.pathname.split("/")[2] || "").toLowerCase();
  const locale = (url.searchParams.get("locale") || "cs").toLowerCase().startsWith("en") ? "en" : "cs";
  const destination = catalog.go[`${slug}|${locale}`] || catalog.go[`${slug}|cs`];
  if (!destination) return magazineMiss(locale);
  return Response.redirect(destination, 302);
}

function planFrom(url) {
  const locale = (url.searchParams.get("locale") || "cs").toLowerCase().startsWith("en") ? "en" : "cs";
  const interval = url.searchParams.get("interval") === "year" ? "year" : "month";
  return { locale, interval, plan: PLANS[locale][interval] };
}

function stripeSecret(env) {
  return String(env.VLV_STRIPE_SECRET_KEY || env.STRIPE_SECRET_KEY || env.STRIPE_API_KEY || "").trim();
}

export async function checkout(request, env) {
  const url = new URL(request.url);
  const { locale, interval, plan } = planFrom(url);
  const secret = stripeSecret(env);
  const ownAccount = Boolean(String(env.VLV_STRIPE_SECRET_KEY || "").trim());
  const origin = "https://vialongevita.com";
  const back = `${origin}/${locale}/predplatne`;
  if (!secret) {
    return page(
      "ViaLongeVita",
      `<h1>${locale === "cs" ? "Pokladna teď není připojená." : "Checkout is not connected."}</h1><p>${locale === "cs" ? "Napište na" : "Write to"} <a href="mailto:info@vialongevita.com">info@vialongevita.com</a>.</p><p><a href="${back}">${locale === "cs" ? "Zpět" : "Back"}</a></p>`
    );
  }
  const body = new URLSearchParams();
  body.set("mode", "subscription");
  body.set("locale", locale === "cs" ? "cs" : "en");
  body.set("success_url", `${back}?stav=zaplaceno&session_id={CHECKOUT_SESSION_ID}`);
  body.set("cancel_url", back);
  body.set("line_items[0][quantity]", "1");
  body.set("line_items[0][price_data][currency]", plan.currency);
  body.set("line_items[0][price_data][unit_amount]", String(plan.amount));
  body.set("line_items[0][price_data][recurring][interval]", plan.interval);
  body.set("line_items[0][price_data][product_data][name]", plan.name);
  body.set("metadata[product_id]", plan.product);
  body.set("metadata[kind]", "subscription");
  body.set("metadata[source]", "vialongevita");
  body.set("metadata[locale]", locale);
  body.set("metadata[interval]", interval);
  body.set("metadata[return_path]", `/${locale}/predplatne`);
  // Shared MedScope key: existing webhook grants the reader. Dedicated VLV key: edge webhook does it.
  body.set("metadata[v27_checkout]", ownAccount ? "false" : "true");
  body.set("subscription_data[metadata][product_id]", plan.product);
  body.set("subscription_data[metadata][kind]", "subscription");
  body.set("subscription_data[metadata][source]", "vialongevita");
  body.set("subscription_data[metadata][locale]", locale);
  body.set("subscription_data[metadata][v27_checkout]", ownAccount ? "false" : "true");
  if (ownAccount) body.set("managed_payments[enabled]", "false");
  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      authorization: `Bearer ${secret}`,
      "content-type": "application/x-www-form-urlencoded",
    },
    body,
  });
  const json = await res.json().catch(() => ({}));
  if (res.ok && json.url) return Response.redirect(json.url, 303);
  return page(
    "ViaLongeVita",
    `<h1>${locale === "cs" ? "Platbu se nepodařilo otevřít." : "Payment could not be opened."}</h1><p><a href="${back}">${locale === "cs" ? "Zpět na předplatné" : "Back to subscribe"}</a></p>`
  );
}

async function insertRow(env, table, row) {
  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !key) return { status: 503 };
  return fetch(`${supabaseUrl}/rest/v1/${table}`, {
    method: "POST",
    headers: {
      apikey: key,
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
      prefer: "return=minimal",
    },
    body: JSON.stringify(row),
  });
}

export async function saveSubscriber(request, env) {
  let email = "";
  let locale = "cs";
  try {
    const body = await request.json();
    email = String(body.email || "").trim().toLowerCase();
    locale = String(body.locale || "cs").slice(0, 16);
  } catch {
    return Response.json({ ok: false }, { status: 400 });
  }
  if (!email.includes("@") || email.length > 200) return Response.json({ ok: false }, { status: 400 });
  const res = await insertRow(env, "newsletter_subscribers", {
    email,
    locale,
    segment: "public",
    source: "vialongevita",
  });
  if (res.status === 409 || res.ok) {
    try {
      await onMagazineSubscribe(env, { email, locale });
    } catch {
      // welcome mail must never break subscribe
    }
    return Response.json({ ok: true, already: res.status === 409 });
  }
  return Response.json({ ok: false }, { status: 502 });
}

export async function listShops(env) {
  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !key) return Response.json({ shops: [] });
  const res = await fetch(
    `${supabaseUrl}/rest/v1/magazine_market_shops?select=id,name,desk,blurb,href,kind&kind=eq.eshop&order=created_at.desc&limit=40`,
    { headers: { apikey: key, authorization: `Bearer ${key}` } }
  );
  if (!res.ok) return Response.json({ shops: [] });
  const shops = await res.json().catch(() => []);
  return Response.json({ shops: Array.isArray(shops) ? shops : [] });
}

export async function saveShop(request, env) {
  let body = {};
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Neplatný formulář." }, { status: 400 });
  }
  if (String(body.website || "").trim()) return Response.json({ ok: false, error: "rejected" }, { status: 400 });
  const name = String(body.name || "").replace(/\s+/g, " ").trim();
  const blurb = String(body.blurb || "").replace(/\s+/g, " ").trim();
  const desk = String(body.desk || "");
  const rawHref = String(body.href || "").trim();
  if (name.length < 2 || name.length > 80) {
    return Response.json({ ok: false, error: "Zadejte název obchodu." }, { status: 400 });
  }
  if (blurb.length < 8 || blurb.length > 240) {
    return Response.json({ ok: false, error: "Napište krátce, co obchod prodává." }, { status: 400 });
  }
  if (!DESKS.has(desk)) {
    return Response.json({ ok: false, error: "Vyberte zaměření." }, { status: 400 });
  }
  if (OFF_TOPIC.test(`${name} ${blurb} ${rawHref}`)) {
    return Response.json({ ok: false, error: "Tržiště je jen pro zdraví, životní styl a dlouhověkost." }, { status: 400 });
  }
  let href;
  try {
    const parsed = new URL(rawHref);
    if (parsed.protocol !== "https:" || !parsed.hostname.includes(".")) throw new Error("url");
    href = parsed.toString();
  } catch {
    return Response.json({ ok: false, error: "Adresa e-shopu musí začínat na https://." }, { status: 400 });
  }
  const shop = { id: `eshop-${crypto.randomUUID().slice(0, 8)}`, name, desk, blurb, href, kind: "eshop" };
  const res = await insertRow(env, "magazine_market_shops", shop);
  if (!res.ok && res.status !== 409) {
    return Response.json({ ok: false, error: "Obchod se teď nepodařilo uložit." }, { status: 502 });
  }
  return Response.json({ ok: true, shop });
}

export async function saveLead(request, env) {
  let email = "";
  let locale = "cs";
  try {
    const body = await request.json();
    email = String(body.email || "").trim().toLowerCase();
    locale = String(body.locale || "cs").slice(0, 16);
  } catch {
    return Response.json({ ok: false }, { status: 400 });
  }
  if (!email.includes("@") || email.length > 200) return Response.json({ ok: false }, { status: 400 });
  const res = await insertRow(env, "newsletter_subscribers", {
    email,
    locale,
    segment: "public",
    source: "vialongevita-inzerce",
  });
  if (res.ok || res.status === 409) return Response.json({ ok: true });
  return Response.json({ ok: false }, { status: 502 });
}

function hex(bytes) {
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function verifyStripeSignature(raw, header, secret) {
  const parts = String(header || "").split(",");
  const timestamp = parts.map((p) => p.split("=")).find((p) => p[0] === "t")?.[1];
  const signatures = parts.map((p) => p.split("=")).filter((p) => p[0] === "v1").map((p) => p[1]);
  if (!timestamp || !signatures.length) return false;
  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(age) || age > 300) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${timestamp}.${raw}`));
  const digest = hex(mac);
  return signatures.some((sig) => {
    if (sig.length !== digest.length) return false;
    let diff = 0;
    for (let i = 0; i < sig.length; i += 1) diff |= sig.charCodeAt(i) ^ digest.charCodeAt(i);
    return diff === 0;
  });
}

async function grantPaidReader(env, email, session) {
  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !key) return;
  const headers = { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" };
  const created = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      email,
      email_confirm: true,
      user_metadata: { access_level: "public", source: "vialongevita" },
    }),
  });
  const createdJson = await created.json().catch(() => ({}));
  let userId = createdJson?.id || createdJson?.user?.id || "";
  if (!userId) {
    const lookup = await fetch(
      `${supabaseUrl}/auth/v1/admin/users?page=1&per_page=5&filter=${encodeURIComponent(email)}`,
      { headers }
    );
    const body = await lookup.json().catch(() => ({}));
    userId = (body.users || []).find((row) => String(row.email || "").toLowerCase() === email)?.id || "";
  }
  if (!userId) return;
  await fetch(`${supabaseUrl}/rest/v1/users?on_conflict=id`, {
    method: "POST",
    headers: { ...headers, prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({
      id: userId,
      email,
      role: "user",
      access_level: "public",
      verification_status: "approved",
    }),
  });
  const interval = session?.metadata?.interval === "year" ? "year" : "month";
  const periodEnd = new Date(Date.now() + (interval === "year" ? 366 : 31) * 86400000).toISOString();
  const subscriptionId = typeof session?.subscription === "string" ? session.subscription : "";
  if (!subscriptionId) return;
  await fetch(`${supabaseUrl}/rest/v1/subscriptions`, {
    method: "POST",
    headers: { ...headers, prefer: "return=minimal" },
    body: JSON.stringify({
      user_id: userId,
      stripe_subscription_id: subscriptionId,
      stripe_customer_id: typeof session.customer === "string" ? session.customer : null,
      status: "active",
      current_period_end: periodEnd,
      updated_at: new Date().toISOString(),
    }),
  });
}

/** Dedicated ViaLongeVita Stripe account. Point the webhook at https://vialongevita.com/api/vlv/stripe-webhook */
export async function stripeWebhook(request, env) {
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
  if (event?.type === "checkout.session.completed" && event.data?.object?.metadata?.source === "vialongevita") {
    const session = event.data.object;
    const email = String(session.customer_details?.email || session.customer_email || "").trim().toLowerCase();
    const locale = String(session.metadata?.locale || "cs").slice(0, 16);
    if (email.includes("@") && email.length <= 200) {
      const saved = await insertRow(env, "newsletter_subscribers", {
        email,
        locale,
        segment: "public",
        source: "vialongevita-paid",
      });
      if (saved.ok || saved.status === 409) {
        try {
          await onMagazineSubscribe(env, { email, locale });
        } catch {
          // welcome mail must never reject the webhook
        }
      }
      try {
        await grantPaidReader(env, email, session);
      } catch {
        // Stripe retries; a later invoice event can finish the row
      }
    }
  }
  return Response.json({ received: true });
}
