/**
 * Deliverability and Czech two-step rules for the growth worker.
 * Pure functions — safe to import from Node tests and from the Worker.
 */

export const VLV_FROM = "Klára Dvořáková <info@vialongevita.com>";
export const VLV_REPLY_TO = "info@vialongevita.com";
export const VLV_MAILBOX = "info@vialongevita.com";
export const VLV_SIGNATURE = `Klára Dvořáková
Koordinátorka redakce · ViaLongeVita.com
info@vialongevita.com`;

const PLAIN_EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

export function assertPlainEmail(raw) {
  const email = String(raw || "").trim();
  if (/https?:/i.test(email) || email.includes("/") || /\s/.test(email)) {
    throw new Error("E-mailová adresa nesmí obsahovat https:// ani mezeru.");
  }
  if (!PLAIN_EMAIL.test(email)) throw new Error("Neplatná e-mailová adresa.");
  return email;
}

/** Accept either a bare mailbox or `Jméno <mailbox>`. Reject any https:// inside. */
export function parseFromHeader(raw) {
  const header = String(raw || "").trim();
  if (/https?:/i.test(header)) {
    throw new Error("Odesílatel nesmí obsahovat https://.");
  }
  const wrapped = header.match(/^(.*)<([^>]+)>$/);
  if (!wrapped) {
    return { name: "", email: assertPlainEmail(header), header };
  }
  const name = wrapped[1].trim().replace(/^"|"$/g, "");
  const email = assertPlainEmail(wrapped[2]);
  return { name, email, header: name ? `${name} <${email}>` : email };
}

export function assertReplyTo(raw) {
  return assertPlainEmail(raw);
}

export function pragueParts(now) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Prague",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hourCycle: "h23",
  });
  const bag = { weekday: "", hour: "0", minute: "0", year: "", month: "", day: "" };
  for (const part of fmt.formatToParts(now)) {
    if (part.type in bag) bag[part.type] = part.value;
  }
  return bag;
}

export function pragueDate(now) {
  const p = pragueParts(now);
  return `${p.year}-${p.month}-${p.day}`;
}

/** Mon–Thu 08:45–11:15 Europe/Prague, inclusive. */
export function inSendWindow(now) {
  const p = pragueParts(now);
  if (!["Mon", "Tue", "Wed", "Thu"].includes(p.weekday)) return false;
  const mins = Number(p.hour) * 60 + Number(p.minute);
  return mins >= 8 * 60 + 45 && mins <= 11 * 60 + 15;
}

/**
 * Week 1 = 5/day, week 2 = 10, week 3 = 15, week 4+ = 25.
 * Also capped by the project's daily_limit. Future start date sends nothing.
 */
export function warmupCap(warmupStartDate, now, dailyLimit) {
  const start = String(warmupStartDate || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return 0;
  const today = pragueDate(now);
  if (today < start) return 0;
  const startMs = Date.parse(`${start}T00:00:00Z`);
  const todayMs = Date.parse(`${today}T00:00:00Z`);
  const days = Math.floor((todayMs - startMs) / 86400000);
  const week = Math.floor(Math.max(0, days) / 7) + 1;
  let cap = 25;
  if (week <= 1) cap = 5;
  else if (week === 2) cap = 10;
  else if (week === 3) cap = 15;
  const limit = Number(dailyLimit);
  const hard = Number.isFinite(limit) && limit > 0 ? limit : 25;
  return Math.max(0, Math.min(cap, hard));
}

export const FIRST_CONTACT_QUESTION =
  "Mohu Vás požádat o nasměrování na správnou osobu nebo oddělení, které může přijmout krátké představení spolupráce?";

export function segmentFocus(segment) {
  const key = String(segment || "").trim();
  if (key === "klinika_lazne" || key === "klinika" || key === "lazne") {
    return "edukační přehled a podpora prevence pro pacienty a klienty v roce 2027";
  }
  if (key === "pojistovna" || key === "stat_kraj_mesto" || key === "instituce") {
    return "podpora zdravotní gramotnosti a prevence pro obyvatele v roce 2027";
  }
  return "podpora zdraví a prevence únavy zaměstnanců v roce 2027";
}

export function inquiryWordCount(text) {
  return String(text || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export function assertInquiryCopy(text) {
  const body = String(text || "");
  if (/<\s*img\b|tracking|pixel/i.test(body)) {
    throw new Error("První dopis je jen prostý text, bez sledování.");
  }
  if (/Kč|CZK|1\s*490/i.test(body)) {
    throw new Error("První dopis nesmí obsahovat cenu ani cenovou kotvu.");
  }
  if (/kupte|sleva|objedn|limitovaná nabídka|poslední šance|ceník/i.test(body)) {
    throw new Error("První dopis nesmí tlačit na platbu ani na prodej.");
  }
  if (/\b\d{3}\s?\d{2}\b/.test(body)) {
    throw new Error("První dopis nesmí obsahovat poštovní směrovací číslo.");
  }
  if (/\b(MUDr|Mgr|Ing|Ph\.D|CSc|DrSc)\b/.test(body)) {
    throw new Error("První dopis nesmí obsahovat akademický titul.");
  }
  if (body.length > 120 && !body.includes(FIRST_CONTACT_QUESTION)) {
    throw new Error("První dopis musí zdvořile požádat o nasměrování na správnou osobu nebo oddělení.");
  }
  if (body.length > 120 && !body.includes(VLV_SIGNATURE)) {
    throw new Error("První dopis musí končit podpisem koordinátorky redakce.");
  }
  if (body.length > 120) {
    const words = inquiryWordCount(body);
    if (words < 80 || words > 100) {
      throw new Error("První dopis musí mít 80 až 100 slov.");
    }
  }
  return body;
}

export function inquiryDraft(lead) {
  const org = String(lead.organization || "vaše organizace").trim();
  const focus = segmentFocus(lead.segment);
  const subject = `Vzdělávací spolupráce ViaLongeVita.com — ${org}`;
  const body = assertInquiryCopy(`Dobrý den,

jmenuji se Klára Dvořáková a píši z ViaLongeVita.com. Jde o vzdělávací platformu, která vychází z údajů WHO, EFSA a českého NZIP. Obracím se na ${org} kvůli tématu: ${focus}.

Rádi bychom představili, jak lze ověřené informace o prevenci předávat srozumitelně a bez nátlaku. Tato zpráva je pouze úvodní a neobsahuje obchodní nabídku.

${FIRST_CONTACT_QUESTION}

S pozdravem
${VLV_SIGNATURE}
`);
  return { step: 1, subject, body_text: body };
}

export function offerDraft(lead, tiers) {
  const org = String(lead.organization || "vaše organizace").trim();
  const list = Array.isArray(tiers) ? tiers : [];
  const lines = list
    .map((tier) => `- ${tier.name}: ${tier.anchor}`)
    .join("\n");
  const subject = `Nabídka spolupráce ViaLongeVita — ${org}`;
  const body = `Dobrý den,

děkujeme za kladnou odpověď. Teprve teď posíláme plnou nabídku spolupráce s redakcí ViaLongeVita pro ${org}.

Tři stupně partnerství (orientační kotvy, před odesláním je lze v kokpitu upravit):
${lines || "- kotvy doplní redakce před odesláním"}

Exkluzivita rubrik se váže na 1. čtvrtletí 2027. Rozsah a termín potvrdíme až po vašem souhlasu s konkrétním stupněm.

Stránka pro partnery: vialongevita.com/cs/inzerce

${VLV_SIGNATURE}
`;
  return { step: 2, subject, body_text: body };
}

export function socialDraftsForArticle(article) {
  const title = String(article.title || "Nový text redakce").trim();
  const slug = String(article.slug || "").trim();
  const link = slug ? `vialongevita.com/cs/article/${slug}` : "vialongevita.com/cs";
  const tiktok = `Scénář TikTok, 30 sekund. Téma: ${title}

0–3 s: „Je čtvrtek večer a lednice je otevřená podruhé.“
3–12 s: Jedna věta z článku, bez slibu zázraku. Ukázat talíř, ne graf.
12–22 s: Co čtenář udělá dnes večer — bílkovina k večeři, kratší obrazovka, krátká chůze.
22–30 s: „Celý text je na vialongevita.com. ViaLongeVita PRO: 14 dní za 49 Kč.“
Odkaz v titulku: ${link}`;
  const linkedin = `B2B příspěvek pro LinkedIn

${title}

Pro personalisty, pojišťovny a kliniky: čtenáři ViaLongeVita řeší večerní chutě, spánek a prevenci po čtyřicítce. Článek je vzdělávací, bez bannerové slepoty.

Pokud chcete ověřit fakta pro sektorový přehled 2027, odpovězte na tento příspěvek. Ceník partnerství posíláme až po kladné odpovědi.

${link}`;
  const newsletter = `Newsletter redakce

${title}

Dobrý den,
v novém textu začínáme u konkrétního večera — lednice, únava po směně — a teprve potom u studie.

Přečíst: ${link}

ViaLongeVita PRO otevírá praktický plán na 14 dní za 49 Kč, poté 1 490 Kč za rok nebo 249 Kč za měsíc.

Redakce ViaLongeVita`;
  return [
    { kind: "tiktok", body_text: tiktok },
    { kind: "linkedin", body_text: linkedin },
    { kind: "newsletter", body_text: newsletter },
  ];
}

export function parseTiers(json) {
  try {
    const data = JSON.parse(String(json || "[]"));
    if (!Array.isArray(data)) return [];
    return data
      .filter((row) => row && row.name && row.anchor)
      .map((row) => ({ id: String(row.id || ""), name: String(row.name), anchor: String(row.anchor) }));
  } catch {
    return [];
  }
}
