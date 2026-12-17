/**
 * ViaLongeVita Tržiště (B2B) + lead intake — native pay pages (no MagAZINE RSC).
 * Keeps /cs/inzerce for clinics; this surface is employer / partner licensing.
 */

const FROM_EMAIL = "info@vialongevita.com";
const FROM_NAME = "ViaLongeVita Redakce";
const PRO_SEAT_YEAR_CZK = 1490;

function esc(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function isTrzistePath(pathname) {
  const path = String(pathname || "").replace(/\/$/, "") || "/";
  return (
    path === "/cs/trziste" ||
    path === "/en/trziste" ||
    path === "/cs/partneri" ||
    path === "/en/partners" ||
    path === "/en/partneri" ||
    path === "/en-us/partners"
  );
}

/** B2B annual PRO seat estimator — client only sees totals from this page JS (no plate math). */
function b2bCalcScript(cs) {
  const price = PRO_SEAT_YEAR_CZK;
  return `<script data-vlv-b2b-calc="1">(function(){
  var price=${price};
  var out=document.querySelector('[data-b2b-total]');
  var seats=document.querySelector('[name="seats"]');
  function fmt(n){return (n||0).toLocaleString(${cs ? "'cs-CZ'" : "'en-GB'"});}
  function run(){
    var n=Math.max(1, Math.min(5000, Math.round(Number(seats&&seats.value)||1)));
    if(seats) seats.value=String(n);
    if(out) out.textContent=fmt(n*price)+' Kč';
  }
  if(seats){ seats.addEventListener('input', run); seats.addEventListener('change', run); }
  run();
})();</script>`;
}

export function trzistePage(locale, env, chromeHeader, chromeFooter, status = "idle") {
  const cs = locale !== "en";
  const lang = cs ? "cs" : "en";
  const title = cs ? "Tržiště pro firmy a partnery" : "Market for companies and partners";
  const h1 = cs
    ? "Roční licence ViaLongeVita PRO pro zaměstnance"
    : "Annual ViaLongeVita PRO licence for employees";
  const lead = cs
    ? "Nabídněte týmu magazín, Štíhlý talíř a domácí protokoly jako zdravotní prevenci. Kliniky a lázně řešte zvlášť na stránce Inzerce."
    : "Offer your team the magazine, Slim Plate, and home protocols as health prevention. Clinics and spas use the Advertise page separately.";
  const tax = cs
    ? "Informační poznámka: výdaje na zdravotní prevenci zaměstnanců mohou být daňově uznatelné podle platných předpisů. Od 1. 1. 2027 se v Česku ruší limit volnočasových benefitů — ověřte si aktuální výklad s účetní nebo daňovým poradcem; nejde o daňové poradenství."
    : "Note: employee health-prevention costs may be tax-deductible under current rules. From 1 Jan 2027 Czechia removes the leisure-benefit cap — confirm with your accountant; this is not tax advice.";
  const thanks = cs
    ? "Děkujeme. Poptávka je uložená a odeslaná na info@vialongevita.com."
    : "Thank you. The inquiry is stored and sent to info@vialongevita.com.";
  const form =
    status === "ok"
      ? `<div class="ok">${thanks}</div><p><a href="/${lang}/inzerce">${cs ? "Inzerce pro kliniky" : "Advertise for clinics"}</a></p>`
      : `<form method="post" action="/${lang}/trziste" data-vlv-b2b-form="1">
<label>${cs ? "Firma" : "Company"} *</label>
<input name="company" required maxlength="200" autocomplete="organization"/>
<label>${cs ? "Kontaktní osoba" : "Contact"} *</label>
<input name="contact" required maxlength="120" autocomplete="name"/>
<label>E-mail *</label>
<input type="email" name="email" required maxlength="200" autocomplete="email"/>
<label>${cs ? "Telefon" : "Phone"}</label>
<input name="phone" maxlength="40" autocomplete="tel"/>
<label>${cs ? "Počet zaměstnanců (odhad licence)" : "Employee seats (licence estimate)"} *</label>
<input type="number" name="seats" min="1" max="5000" value="25" required/>
<p style="margin:.35rem 0 1rem;font:.95rem/1.45 Georgia,serif">${cs ? "Orientační roční cena:" : "Indicative annual total:"} <strong data-b2b-total>—</strong>
<span style="display:block;margin-top:.35rem;font:.85rem/1.4 system-ui,sans-serif;color:#5c4d3a">${cs ? `Základ ${PRO_SEAT_YEAR_CZK.toLocaleString("cs-CZ")} Kč / osoba / rok (ViaLongeVita PRO).` : `Base ${PRO_SEAT_YEAR_CZK.toLocaleString("en-GB")} CZK / person / year (ViaLongeVita PRO).`}</span></p>
<label>${cs ? "Poznámka" : "Note"}</label>
<textarea name="note" rows="4" maxlength="4000"></textarea>
<label style="display:flex;gap:.55rem;align-items:flex-start;font:.9rem/1.4 system-ui,sans-serif;margin-top:1rem">
<input type="checkbox" name="gdpr" value="1" required style="width:auto;margin-top:.2rem"/>
<span>${cs ? "Souhlasím se zpracováním dle" : "I agree to processing under"} <a href="/${lang}/privacy">${cs ? "ochrany soukromí" : "privacy"}</a>.</span>
</label>
<button type="submit">${cs ? "Odeslat B2B poptávku" : "Send B2B inquiry"}</button>
</form>${b2bCalcScript(cs)}`;

  return new Response(
    `<!doctype html><html lang="${lang}" data-site="vialongevita" data-vlv-trziste="1"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${esc(title)} | ViaLongeVita</title>
<link rel="canonical" href="https://vialongevita.com/${lang}/trziste"/>
<meta name="description" content="${esc(h1)}"/>
<style>
body{margin:0;background:#f6f1e7;color:#1c140c;font:18px/1.55 Georgia,"Times New Roman",serif}
main{max-width:44rem;margin:auto;padding:2.25rem 1.25rem 3rem}
.vlv-lead{margin:0 0 1.25rem;font:1.05rem/1.55 Georgia,serif;color:#3a2f22}
.vlv-tax{margin:1.25rem 0;padding:1rem 1.05rem;border:1px solid rgba(176,141,62,.35);background:#fffdf8;font:.92rem/1.5 Georgia,serif;color:#3a2f22}
.ok{margin:1rem 0;padding:1rem;border-left:3px solid #6f8f5c;background:#eef5ea}
label{display:block;margin:0 0 .85rem;font:.9rem/1.35 system-ui,sans-serif;color:#5c4d3a}
input,textarea,select{display:block;width:100%;margin-top:.35rem;padding:.7rem .75rem;border:1px solid #d9cbb6;background:#fffdf8;font:1rem/1.35 Georgia,serif;box-sizing:border-box}
button{appearance:none;border:0;background:#1c140c;color:#fbf7ef;padding:.85rem 1.1rem;font:700 .95rem/1.2 system-ui,sans-serif;cursor:pointer;margin-top:.5rem}
.muted{font:.85rem/1.45 system-ui,sans-serif;color:#5c4d3a}
a{color:#8a6a2f}
</style>
<script src="/assets/js/content-guard.js" defer></script>
</head><body>
${typeof chromeHeader === "function" ? chromeHeader(lang, env) : chromeHeader || ""}
<main data-vlv-trziste="1">
<p class="muted">ViaLongeVita · ${cs ? "Tržiště" : "Market"}</p>
<h1>${esc(h1)}</h1>
<p class="vlv-lead">${esc(lead)}</p>
<p class="vlv-tax">${esc(tax)}</p>
<h2>${cs ? "Poptávka roční licence" : "Annual licence inquiry"}</h2>
${form}
<p class="muted"><a href="/${lang}/inzerce">${cs ? "Inzerce pro kliniky a lázně" : "Advertise for clinics and spas"}</a>
· <a href="/${lang}">${cs ? "Magazín" : "Magazine"}</a></p>
</main>
${typeof chromeFooter === "function" ? chromeFooter(lang) : chromeFooter || ""}
</body></html>`,
    {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "public, max-age=120",
        "x-frame-options": "DENY",
        "x-content-type-options": "nosniff",
        "referrer-policy": "strict-origin-when-cross-origin",
        "x-robots-tag": "noai, noimageai",
        "x-vlv-trziste": "1",
      },
    }
  );
}

export async function handleB2bLead(request, env, { chromeHeader, chromeFooter }) {
  const url = new URL(request.url);
  const locale = url.pathname.includes("/en") ? "en" : "cs";
  if (request.method === "GET" || request.method === "HEAD") {
    const res = trzistePage(locale, env, chromeHeader, chromeFooter, "idle");
    if (request.method === "HEAD") return new Response(null, { status: 200, headers: res.headers });
    return res;
  }
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  let company = "";
  let contact = "";
  let email = "";
  let phone = "";
  let seats = "1";
  let note = "";
  let gdpr = false;
  try {
    const form = await request.formData();
    company = String(form.get("company") || "").trim();
    contact = String(form.get("contact") || "").trim();
    email = String(form.get("email") || "").trim().toLowerCase();
    phone = String(form.get("phone") || "").trim();
    seats = String(form.get("seats") || "1").trim();
    note = String(form.get("note") || "").trim();
    gdpr = String(form.get("gdpr") || "") === "1";
  } catch {
    return trzistePage(locale, env, chromeHeader, chromeFooter, "idle");
  }

  const seatN = Math.max(1, Math.min(5000, Math.round(Number(seats) || 1)));
  const total = seatN * PRO_SEAT_YEAR_CZK;
  if (!company || !contact || !email || !gdpr) {
    return trzistePage(locale, env, chromeHeader, chromeFooter, "idle");
  }

  const lead = {
    kind: "b2b-lead",
    locale,
    company,
    contact,
    email,
    phone,
    seats: seatN,
    total_czk: total,
    note,
    at: Date.now(),
  };

  let stored = false;
  if (env.ACCESS) {
    try {
      const id = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
      await env.ACCESS.put(`b2b:${id}`, JSON.stringify({ ...lead, id }), { expirationTtl: 180 * 86400 });
      stored = true;
    } catch {
      stored = false;
    }
  }

  let mailed = false;
  if (env.EMAIL?.send) {
    const subject = `[ViaLongeVita] B2B poptávka — ${company}`;
    const text = `Firma: ${company}\nKontakt: ${contact}\nE-mail: ${email}\nTelefon: ${phone}\nSedadla: ${seatN}\nOrientační roční total: ${total} Kč\nPoznámka: ${note}\nLocale: ${locale}\n`;
    try {
      await env.EMAIL.send({
        to: FROM_EMAIL,
        from: { email: FROM_EMAIL, name: FROM_NAME },
        replyTo: email,
        subject,
        text,
      });
      mailed = true;
    } catch {
      mailed = false;
    }
  }

  if (!stored && !mailed) {
    return trzistePage(locale, env, chromeHeader, chromeFooter, "idle");
  }
  return trzistePage(locale, env, chromeHeader, chromeFooter, "ok");
}

export async function handleB2bLeadApi(request, env) {
  if (request.method !== "POST") {
    return Response.json({ ok: false, error: "method" }, { status: 405 });
  }
  let body = {};
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "json" }, { status: 400 });
  }
  const company = String(body.company || "").trim();
  const contact = String(body.contact || body.contact_person || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const seats = Math.max(1, Math.min(5000, Math.round(Number(body.seats) || 1)));
  if (!company || !contact || !email) {
    return Response.json({ ok: false, error: "missing" }, { status: 400 });
  }
  const lead = {
    kind: "b2b-lead",
    company,
    contact,
    email,
    phone: String(body.phone || ""),
    seats,
    total_czk: seats * PRO_SEAT_YEAR_CZK,
    note: String(body.note || ""),
    locale: String(body.locale || "cs"),
    at: Date.now(),
  };
  if (env.ACCESS) {
    const id = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
    await env.ACCESS.put(`b2b:${id}`, JSON.stringify({ ...lead, id }), { expirationTtl: 180 * 86400 });
  }
  if (env.EMAIL?.send) {
    try {
      await env.EMAIL.send({
        to: FROM_EMAIL,
        from: { email: FROM_EMAIL, name: FROM_NAME },
        replyTo: email,
        subject: `[ViaLongeVita] B2B poptávka — ${company}`,
        text: JSON.stringify(lead, null, 2),
      });
    } catch {
      /* KV store is enough */
    }
  }
  return Response.json({ ok: true });
}
