/**
 * Deliverability and Czech three-step rules for the growth worker.
 * Pure functions — safe to import from Node tests and from the Worker.
 */

export const OUTREACH_DOMAIN = "redakce" + "." + "vialongevita.com";
export const SENDER_EMAIL = "klara.dvorakova@" + OUTREACH_DOMAIN;
export const VLV_FROM = `Klára Dvořáková <${SENDER_EMAIL}>`;
export const VLV_REPLY_TO = SENDER_EMAIL;
export const VLV_MAILBOX = SENDER_EMAIL;
export const VLV_LOGO_URL = "https://vialongevita.com/assets/vialongevita/logo-email.png";
export const VLV_SITE_URL = "https://vialongevita.com";
export const VLV_SIGNATURE = `S přáním klidného dne,

Klára Dvořáková
Koordinátorka redakce · ViaLongeVita
E-mail: ${SENDER_EMAIL}
Oficiální kontakt redakce: info@vialongevita.com
Web: vialongevita.com`;

const PLAIN_EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const RAW_SEGMENT = /\b(firma_hr|klinika_lazne|lazne_wellness|stat_kraj_mesto|pojistovna|zamestnavatel|benefity|lazne|klinika)\b/;
const STREET = /\b(ulice|ul\.|náměstí|namesti|třída|trida)\b/i;
const LEGAL_SUFFIX = /(?:^|[\s,])(?:s\.\s*r\.\s*o\.|a\.\s*s\.)(?=$|[\s,.;:!?])/i;
const BANNED_PHRASE = /které může přijmout krátké představení spolupráce|řeší edukaci a prevenci|večer sahá po tom, co má po ruce|ViaLongeVita k tomu píše|Právě v tom krátkém čase|Právě tady se nejčastěji láme|krátký čas|v zařízení|texty drží/i;
export const MAGAZINE_FIRST_MENTION = "v odborně-edukačním magazínu ViaLongeVita";
const GLUED_SENTENCE = /[.!?][A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽa-záčďéěíňóřšťúůýž]/;
const SPA_OR_LONGEVITY = /lázn|lazn|\bspa\b|wellness|longevity|dlouhověk|dlouhovek|zdrav[eé]\s+stárnut/i;

export const INQUIRY_TEMPLATES = {
  klinika_lazne: `Dobrý den,

v odborně-edukačním magazínu ViaLongeVita připravujeme pro rok 2027 přehledné pacientské protokoly zaměřené na výživu, spánek a pohyb, které vycházejí výhradně z doporučení WHO a českého NZIP — bez extrémních diet a bez reklamy na doplňky stravy.

Pacienti dnes často hledají informace na internetu a narážejí na protichůdné rady. Naším cílem je nabídnout jim srozumitelné podklady pro domácí režim a zároveň v roce 2027 propojit čtenáře v regionu s ověřenými ambulancemi primární prevence.

Ráda bych Vám zaslala krátkou ukázku těchto materiálů i informaci k možnosti zařazení Vaší ambulance do regionálního přehledu. Mohu podklady poslat na tuto adresu, nebo se mám obrátit na jiný kontakt ve Vašem týmu?`,
  lazne_wellness: `Dobrý den,

v odborně-edukačním magazínu ViaLongeVita připravujeme pro rok 2027 sérii témat zaměřených na primární prevenci, regeneraci a zdravé stárnutí, postavenou výhradně na recenzovaných studiích (PubMed) a doporučeních WHO a českého NZIP.

Pro naši rubriku Prevence a zdravé stárnutí nyní oslovujeme prověřená lázeňská a klinická pracoviště s nabídkou exkluzivního odborného partnerství pro 1. čtvrtletí roku 2027. Ráda bych Vám zaslala stručné představení formátu i skladby našich čtenářů.

Mohu podklady poslat na tuto adresu, nebo se mám obrátit na kolegu, který má u Vás na starosti odbornou komunikaci a marketing?`,
  firma_hr: `Dobrý den,

v odborně-edukačním magazínu ViaLongeVita jsme na základě doporučení WHO a českého NZIP vytvořili přehledný digitální program Štíhlý talíř a krátké pohybové i spánkové protokoly, které fungují bez vážení jídla i při běžném pracovním tempu.

V souvislosti s novými pravidly zaměstnaneckých benefitů a péče o prevenci v roce 2027 nyní pro několik firem otevíráme možnost vyzkoušet tento program formou bezplatného 14denního pilotu pro užší tým vedení — bez jakýchkoliv závazků.

Ráda bych Vám zaslala stručný jednostránkový přehled, jak program v praxi funguje. Mohu podklady poslat přímo Vám, nebo se mám obrátit na jiného kolegu ve Vašem týmu?`,
  instituce: `Dobrý den,

v odborně-edukačním magazínu ViaLongeVita zpracováváme oficiální doporučení WHO a českého NZIP do podoby srozumitelných praktických programů pro veřejnost — se zaměřením na primární prevenci, pohyb, spánkovou hygienu a prevenci pádů u seniorů 65+.

Rádi bychom Vám představili možnosti, jak naši platformu využít pro podporu osvětových a preventivních aktivit Vaší instituce v roce 2027. Na koho se prosím mohu obrátit, abych zaslala stručné shrnutí na správné oddělení?`,
};

export function sanitizeEmail(email) {
  const cleaned = String(email || "")
    .replace(/https?:\/\//gi, "")
    .replace(/[\s/]/g, "");
  if (!PLAIN_EMAIL.test(cleaned)) throw new Error("Neplatná e-mailová adresa.");
  if (/https?:/i.test(cleaned) || cleaned.includes("/") || /\s/.test(cleaned)) {
    throw new Error("E-mailová adresa nesmí obsahovat https:// ani mezeru.");
  }
  return cleaned;
}

export function assertPlainEmail(raw) {
  return sanitizeEmail(raw);
}

/** Accept either a bare mailbox or `Jméno <mailbox>`. Strip https:// before storing. */
export function parseFromHeader(raw) {
  const header = String(raw || "").trim();
  const wrapped = header.match(/^(.*)<([^>]+)>$/);
  if (!wrapped) {
    const email = sanitizeEmail(header);
    return { name: "", email, header: email };
  }
  const name = wrapped[1].trim().replace(/^"|"$/g, "");
  const email = sanitizeEmail(wrapped[2]);
  return { name, email, header: name ? `${name} <${email}>` : email };
}

export function assertReplyTo(raw) {
  return parseFromHeader(raw).header;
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

export const PIPELINE_STATES = [
  ["ke_schvaleni", "Ke schválení"],
  ["ve_fronte", "Ve frontě"],
  ["odeslano", "Odesláno"],
  ["odpovedeli", "Odpověděli"],
  ["vyjednavani", "Vyjednávání"],
  ["uzavreny_kontrakt", "Uzavřený kontrakt"],
  ["uzavreno", "Uzavřeno"],
];

export function pipelineLabel(code) {
  return PIPELINE_STATES.find((row) => row[0] === code)?.[1] || "Ke schválení";
}

export function isWeekday(now) {
  return ["Mon", "Tue", "Wed", "Thu", "Fri"].includes(pragueParts(now).weekday);
}

function pragueMinutes(now) {
  const p = pragueParts(now);
  return Number(p.hour) * 60 + Number(p.minute);
}

/** Approve-and-send: Mon–Fri 08:00–16:30 Europe/Prague. */
export function inImmediateSendWindow(now) {
  if (!isWeekday(now)) return false;
  const mins = pragueMinutes(now);
  return mins >= 8 * 60 && mins <= 16 * 60 + 30;
}

/** Queued mail leaves Mon–Fri after 08:30, through 16:30 Europe/Prague. */
export function inQueuedSendWindow(now) {
  if (!isWeekday(now)) return false;
  const mins = pragueMinutes(now);
  return mins >= 8 * 60 + 30 && mins <= 16 * 60 + 30;
}

const WEEKDAY_PHRASE = {
  Mon: "V pondělí",
  Tue: "V úterý",
  Wed: "Ve středu",
  Thu: "Ve čtvrtek",
  Fri: "V pátek",
};

/** Next automatic send of already approved mail, in plain Czech. */
export function nextAutoSendPhrase(now) {
  const mins = pragueMinutes(now);
  if (isWeekday(now) && mins >= 8 * 60 + 30 && mins <= 16 * 60 + 30) return "Dnes do 16:30";
  if (isWeekday(now) && mins < 8 * 60 + 30) return "Dnes v 8:30";
  let cursor = new Date(now.getTime());
  for (let i = 1; i <= 7; i += 1) {
    cursor = new Date(cursor.getTime() + 24 * 60 * 60 * 1000);
    const next = pragueParts(cursor);
    if (!["Mon", "Tue", "Wed", "Thu", "Fri"].includes(next.weekday)) continue;
    if (i === 1) return "Zítra v 8:30";
    return `${WEEKDAY_PHRASE[next.weekday]} v 8:30`;
  }
  return "V pondělí v 8:30";
}

export function radarSendSentence(now, organizations) {
  const names = (organizations || []).map((name) => spokenOrg(name)).filter(Boolean);
  const when = nextAutoSendPhrase(now);
  if (!names.length) {
    const tail = when.replace(/^V /, "v ").replace(/^Dnes/, "dnes").replace(/^Zítra/, "zítra");
    return `Ve frontě není žádný schválený e-mail. Nejbližší automatické odeslání je ${tail}.`;
  }
  const count = names.length;
  const noun = count === 1 ? "schválený e-mail" : count < 5 ? "schválené e-maily" : "schválených e-mailů";
  const verb = count === 1 ? "odejde" : "odejdou";
  return `${when} automaticky ${verb} ${count} ${noun} (${names.join(", ")}).`;
}

export function czechCount(count, one, few, many) {
  const value = Math.abs(Number(count) || 0);
  if (value === 1) return `1 ${one}`;
  if (value > 1 && value < 5) return `${value} ${few}`;
  return `${value} ${many}`;
}

/** Follow-up drafts are prepared Mon–Fri from 08:15 Europe/Prague. */
export function inFollowupCronWindow(now) {
  if (!isWeekday(now)) return false;
  return pragueMinutes(now) >= 8 * 60 + 15;
}

/** Kept for older tests: queued send window. */
export function inSendWindow(now) {
  return inQueuedSendWindow(now);
}

export function businessDaysBetween(fromIso, now) {
  const start = new Date(fromIso);
  if (Number.isNaN(start.getTime())) return 0;
  let count = 0;
  const cursor = new Date(start.getTime());
  cursor.setUTCHours(12, 0, 0, 0);
  const end = new Date(now.getTime());
  end.setUTCHours(12, 0, 0, 0);
  while (cursor < end) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    const weekday = pragueParts(cursor).weekday;
    if (["Mon", "Tue", "Wed", "Thu", "Fri"].includes(weekday)) count += 1;
  }
  return count;
}

export function calendarDaysBetween(fromIso, now) {
  const start = Date.parse(fromIso);
  if (!Number.isFinite(start)) return 0;
  return Math.floor((now.getTime() - start) / 86400000);
}

export function derivePipeline(lead, drafts, replies) {
  if (lead?.pipeline && PIPELINE_STATES.some((row) => row[0] === lead.pipeline)) return lead.pipeline;
  if (lead?.status === "closed" || lead?.closed_reason) return "uzavreno";
  if (Number(lead?.contract_value_czk) > 0) return "uzavreny_kontrakt";
  if (lead?.positive_reply_at || lead?.status === "positive") return "vyjednavani";
  if ((replies || []).length || lead?.status === "replied") return "odpovedeli";
  if ((drafts || []).some((row) => row.status === "sent")) return "odeslano";
  if ((drafts || []).some((row) => row.status === "approved")) return "ve_fronte";
  return "ke_schvaleni";
}

/**
 * Week 1 = 6/day, week 2 = 12, week 3 = 18, week 4+ = 25.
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
  if (week <= 1) cap = 6;
  else if (week === 2) cap = 12;
  else if (week === 3) cap = 18;
  const limit = Number(dailyLimit);
  const hard = Number.isFinite(limit) && limit > 0 ? limit : 25;
  return Math.max(0, Math.min(cap, hard));
}

export function randomSendGapMs() {
  return 15000 + Math.floor(Math.random() * 30000);
}

export const FIRST_CONTACT_QUESTION =
  "Mohu se zeptat, zda vám tyto materiály můžeme poslat na tuto adresu, nebo na koho ve vašem týmu se máme obrátit?";

export function spokenOrg(name) {
  return String(name || "")
    .replace(/,?\s*(?:spol\.\s*)?s\.\s*r\.\s*o\.?\s*$/i, "")
    .replace(/,?\s*a\.\s*s\.?\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim() || "vaše organizace";
}

export function segmentKind(segment) {
  const key = String(segment || "").trim();
  if (key === "lazne" || key === "lazne_wellness") return "lazne";
  if (key === "klinika_lazne" || key === "klinika") return "klinika";
  if (key === "pojistovna") return "pojistovna";
  if (key === "stat_kraj_mesto" || key === "instituce") return "urad";
  return "firma";
}

export function inquiryTemplateKey(lead) {
  const key = String(lead?.segment || "").trim();
  const blob = `${lead?.organization || ""} ${lead?.role_target || ""} ${lead?.legal_form || ""}`;
  if (key === "lazne" || key === "lazne_wellness" || key === "wellness") return "lazne_wellness";
  if ((key === "klinika_lazne" || key === "klinika") && SPA_OR_LONGEVITY.test(blob)) return "lazne_wellness";
  if (key === "klinika_lazne" || key === "klinika") return "klinika_lazne";
  if (key === "pojistovna" || key === "stat_kraj_mesto" || key === "instituce") return "instituce";
  return "firma_hr";
}

export function inquiryLetter(lead) {
  return INQUIRY_TEMPLATES[inquiryTemplateKey(lead)];
}

function normalizeLetter(text) {
  return String(text || "").replace(/\r\n/g, "\n").trim();
}

function letterWithoutSignature(text) {
  return normalizeLetter(String(text || "").replace(VLV_SIGNATURE, ""));
}

function matchesFixedTemplate(text) {
  const letter = letterWithoutSignature(text);
  return Object.values(INQUIRY_TEMPLATES).some((template) => letter === normalizeLetter(template));
}

export function inquiryWordCount(text) {
  return String(text || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

function assertSharedCopy(body, { checkGlue = true } = {}) {
  if (/\b\d{3}\s?\d{2}\b/.test(body)) {
    throw new Error("Dopis nesmí obsahovat poštovní směrovací číslo.");
  }
  if (STREET.test(body)) {
    throw new Error("Dopis nesmí obsahovat ulici z ARES.");
  }
  if (RAW_SEGMENT.test(body)) {
    throw new Error("Dopis nesmí obsahovat surový štítek segmentu bez diakritiky.");
  }
  if (/Zařadili jsme vás do užšího výběru|První dopis neobsahuje ceny/i.test(body)) {
    throw new Error("Dopis nesmí obsahovat zakázanou katalogovou frázi.");
  }
  if (/\b(MUDr|Mgr|Ing|Ph\.D|CSc|DrSc)\b/.test(body)) {
    throw new Error("Dopis nesmí obsahovat akademický titul.");
  }
  if (LEGAL_SUFFIX.test(body)) {
    throw new Error("Dopis nesmí vkládat s.r.o. ani a.s. do běžné věty.");
  }
  if (/Třešňová|Orlová|MedScopeGlobal|IČO|Al Synaptica|rejstřík/i.test(body)) {
    throw new Error("Dopis nesmí obsahovat údaje vydavatele, IČO ani zápis v rejstříku.");
  }
  if (BANNED_PHRASE.test(body)) {
    throw new Error("Dopis nesmí obsahovat zakázanou šablonovou frázi.");
  }
  if (checkGlue && GLUED_SENTENCE.test(body.replace(VLV_SIGNATURE, ""))) {
    throw new Error("Dopis nesmí obsahovat slepené věty.");
  }
}

export function assertInquiryCopy(text) {
  const body = String(text || "");
  if (/<\s*img\b|<html|tracking|pixel/i.test(body)) {
    throw new Error("První dopis je jen prostý text, bez obrázků a sledování.");
  }
  if (/https?:\/\//i.test(body) || /http:\/\//i.test(body)) {
    throw new Error("První dopis nesmí obsahovat odkaz http:// ani https://.");
  }
  if (/Třešňová|Orlová|MedScopeGlobal|IČO|Al Synaptica/i.test(body)) {
    throw new Error("První dopis nesmí obsahovat adresu vydavatele, IČO ani MedScopeGlobal.");
  }
  if (/krátký čas|v zařízení|texty drží/i.test(body)) {
    throw new Error("První dopis nesmí obsahovat zakázanou šablonovou frázi.");
  }
  const opening = body
    .replace(VLV_SIGNATURE, "")
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean)[1] || body;
  if (/s\.\s*r\.\s*o\./i.test(opening)) {
    throw new Error("První odstavec nesmí obsahovat s.r.o.");
  }
  if (/Kč|CZK|1\s*490/i.test(body)) {
    throw new Error("První dopis nesmí obsahovat cenu ani cenovou kotvu.");
  }
  if (/kupte|sleva|objedn|limitovaná nabídka|poslední šance|ceník/i.test(body)) {
    throw new Error("První dopis nesmí tlačit na platbu ani na prodej.");
  }
  if (/Dobrý den,\s*píšu z redakce|Jmenuji se Klára Dvořáková/i.test(body)) {
    throw new Error("První dopis nesmí začínat představením redakce ani jménem.");
  }
  assertSharedCopy(body);
  if (body.length > 120 && !body.includes(VLV_SIGNATURE)) {
    throw new Error("První dopis musí končit podpisem koordinátorky redakce.");
  }
  if (body.length > 120 && !matchesFixedTemplate(body)) {
    throw new Error("První dopis musí použít pevnou šablonu beze změny vět.");
  }
  if (body.length > 120) {
    const letter = letterWithoutSignature(body);
    const firstMagazine = letter.indexOf("ViaLongeVita");
    const prefix = "v odborně-edukačním magazínu ";
    if (firstMagazine < 0 || letter.slice(firstMagazine - prefix.length, firstMagazine + "ViaLongeVita".length) !== MAGAZINE_FIRST_MENTION) {
      throw new Error("První zmínka magazínu musí být „v odborně-edukačním magazínu ViaLongeVita“.");
    }
  }
  return body;
}

export function assertPresendInquiry(text) {
  return assertInquiryCopy(text);
}

export function assertFollowupCopy(text, html) {
  const body = String(text || "");
  const markup = String(html || "");
  assertSharedCopy(body);
  assertSharedCopy(markup, { checkGlue: false });
  if (!markup.includes(`src="${VLV_LOGO_URL}"`)) {
    throw new Error("Druhý a třetí dopis musí mít logo nad podpisem.");
  }
  if (!markup.includes(`href="${VLV_SITE_URL}"`)) {
    throw new Error("Druhý a třetí dopis musí mít klikací odkaz na web.");
  }
  if (/src="https:\/\/vialongevita\.com\/?"/.test(markup)) {
    throw new Error("Logo musí ukazovat na soubor, ne na holou úvodní stránku.");
  }
  return body;
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function htmlLetter(paragraphs) {
  const blocks = paragraphs
    .map((part) => `<p>${escapeHtml(part).replace(/\n/g, "<br>")}</p>`)
    .join("");
  return `<div style="font:16px/1.5 Georgia,serif;color:#1b1b1b">${blocks}<p><img src="${VLV_LOGO_URL}" alt="ViaLongeVita" width="180" style="display:block;border:0"></p><p>S přáním klidného dne,<br>Klára Dvořáková<br>Koordinátorka redakce · ViaLongeVita<br>E-mail: ${SENDER_EMAIL}<br>Oficiální kontakt redakce: info@vialongevita.com<br>Web: <a href="${VLV_SITE_URL}">https://vialongevita.com</a></p></div>`;
}

export function assertNudgeCopy(text) {
  const body = String(text || "");
  if (/https?:\/\//i.test(body)) throw new Error("Připomínka nesmí obsahovat odkaz http:// ani https://.");
  if (/Třešňová|Orlová|MedScopeGlobal|IČO|Al Synaptica/i.test(body)) {
    throw new Error("Připomínka nesmí obsahovat údaje vydavatele.");
  }
  if (/Kč|CZK|ceník/i.test(body)) throw new Error("Připomínka nesmí obsahovat cenu.");
  if (!body.includes(VLV_SIGNATURE)) throw new Error("Připomínka musí končit podpisem koordinátorky redakce.");
  assertSharedCopy(body);
  return body;
}

export function followupDraft(lead, n) {
  const org = spokenOrg(lead.organization);
  const subject = n > 1
    ? `Ještě jednou ke spolupráci ViaLongeVita — ${org}`
    : `Krátká připomínka ke spolupráci ViaLongeVita — ${org}`;
  const paragraphs = n > 1
    ? [
        "Dobrý den,",
        "ozývám se naposledy k předchozí zprávě. Pokud teď spolupráce není vhodná, stačí krátce napsat a dál už nebudu psát.",
      ]
    : [
        "Dobrý den,",
        "ozývám se krátce k předchozí zprávě o vzdělávací spolupráci. Pokud teď není vhodný čas, stačí napsat, na koho se mám obrátit.",
      ];
  const body_text = assertNudgeCopy(`${paragraphs.join("\n\n")}\n\n${VLV_SIGNATURE}\n`);
  return { step: n > 1 ? 5 : 4, subject, body_text, body_html: null };
}

export function replyDraft(lead, inboundText) {
  const org = spokenOrg(lead.organization);
  const excerpt = String(inboundText || "").replace(/\s+/g, " ").trim().slice(0, 280);
  const paragraphs = [
    "Dobrý den,",
    "děkujeme za odpověď. Ozveme se s dalším krokem podle toho, co bude pro vás praktické.",
    excerpt ? `K vaší zprávě: ${excerpt}` : "Vaši zprávu máme v redakci.",
  ];
  const body_text = `${paragraphs.join("\n\n")}\n\n${VLV_SIGNATURE}\n`;
  const body_html = htmlLetter(paragraphs);
  assertFollowupCopy(body_text, body_html);
  return { step: 2, subject: `Odpověď redakce ViaLongeVita — ${org}`, body_text, body_html };
}

export function inquiryDraft(lead) {
  const org = spokenOrg(lead.organization);
  const subject = `Vzdělávací spolupráce ViaLongeVita — ${org}`;
  const body = assertInquiryCopy(`${inquiryLetter(lead)}

${VLV_SIGNATURE}
`);
  return { step: 1, subject, body_text: body, body_html: null };
}

function valueOffer(lead) {
  const kind = segmentKind(lead.segment);
  if (kind === "klinika" || kind === "lazne") {
    return "pacientské protokoly podle WHO a NZIP, které šetří čas při výkladu režimu";
  }
  if (kind === "pojistovna" || kind === "urad") {
    return "materiály ke zdravotní gramotnosti a prevenci pádů u seniorů od 65 let pro rok 2027";
  }
  return "bezplatný 14denní pilot Štíhlý talíř pro malý tým vedení";
}

export function valueDraft(lead) {
  const org = spokenOrg(lead.organization);
  const offer = valueOffer(lead);
  const subject = `Podklady ke spolupráci ViaLongeVita — ${org}`;
  const paragraphs = [
    "Dobrý den,",
    `děkujeme za odpověď. Pro ${org} nejdřív nabízíme užitek: ${offer}.`,
    "Podrobnosti doplníme až podle toho, co bude pro vaše oddělení praktické.",
  ];
  const body_text = `${paragraphs.join("\n\n")}\n\n${VLV_SIGNATURE}\n`;
  const body_html = htmlLetter(paragraphs);
  assertFollowupCopy(body_text, body_html);
  return { step: 2, subject, body_text, body_html };
}

export function offerDraft(lead, tiers) {
  const org = spokenOrg(lead.organization);
  const list = Array.isArray(tiers) && tiers.length
    ? tiers
    : [
        { name: "Základní spolupráce", anchor: "orientační kotva 49 000 Kč / čtvrtletí" },
        { name: "Exkluzivní garant rubriky / Firemní licence PRO — doporučená", anchor: "orientační kotva 120 000 Kč / čtvrtletí" },
        { name: "Generální partner ekosystému", anchor: "orientační kotva 280 000 Kč / čtvrtletí" },
      ];
  const lines = list.map((tier) => `${tier.name}: ${tier.anchor}`).join("\n");
  const subject = `Kotvy spolupráce ViaLongeVita — ${org}`;
  const paragraphs = [
    "Dobrý den,",
    `pro ${org} posíláme tři cenové kotvy spolupráce:`,
    lines,
    "V každém čtvrtletí platí jeden partner na jednu rubriku.",
  ];
  const body_text = `${paragraphs.join("\n\n")}\n\n${VLV_SIGNATURE}\n`;
  const body_html = htmlLetter(paragraphs);
  assertFollowupCopy(body_text, body_html);
  return { step: 3, subject, body_text, body_html };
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

export const BURNORWISH_SITE = "burnorwish.com";
export const SOCIAL_KIND_LABELS = {
  tiktok: "TikTok, 30 s",
  linkedin: "LinkedIn, B2B",
  newsletter: "Newsletter",
  video: "Video Factory script",
  reels: "Instagram Reels",
  shorts: "YouTube Shorts",
  pinterest: "Pinterest",
  x: "X",
};

const BURNORWISH_PAIN = [
  { slug: "pain-secret", title: "Burn the Pain or Past — a secret", theme: "a secret you still carry" },
  { slug: "pain-breakup", title: "Burn the Pain or Past — breakup", theme: "a breakup that still owns the night" },
  { slug: "pain-anxiety", title: "Burn the Pain or Past — 3 a.m. anxiety", theme: "3 a.m. anxiety" },
];

const BURNORWISH_WISH = [
  { slug: "wish-change", title: "Plant Your Wish — a new start", theme: "a new start" },
  { slug: "wish-love", title: "Plant Your Wish — love", theme: "love" },
  { slug: "wish-abundance", title: "Plant Your Wish — abundance", theme: "abundance" },
];

function painCopy(theme, channel) {
  return `${channel}

Hook 0–2s: Stop carrying ${theme}.

Space A: Burn the Pain or Past. A 60-second sensory burn — breath, hold, fire canvas, then ash.
Zero-trace: words are overwritten on-device. Nothing private is stored.
Every paid ritual plants one real tree via Tree-Nation.

Open ${BURNORWISH_SITE} and choose Space A.`;
}

function wishCopy(theme, channel) {
  return `${channel}

Hook: Your RAS needs a sensory lock before a wish for ${theme} can stick.

Space B: Plant Your Wish. Say it in the present tense.
21-day neuro-sensory practice — seed visual, hold, then roots.
Every paid ritual plants one real tree via Tree-Nation.

Open ${BURNORWISH_SITE} and choose Space B.`;
}

export function burnorwishSeedDrafts() {
  return [
    { group: "pain", kind: "video", article_slug: BURNORWISH_PAIN[0].slug, article_title: BURNORWISH_PAIN[0].title, body_text: painCopy(BURNORWISH_PAIN[0].theme, "Video Factory script, 60 seconds. Space A sensory burn.") },
    { group: "pain", kind: "tiktok", article_slug: BURNORWISH_PAIN[1].slug, article_title: BURNORWISH_PAIN[1].title, body_text: painCopy(BURNORWISH_PAIN[1].theme, "TikTok, 30 seconds. Pain, breakup, 3 a.m. loop.") },
    { group: "pain", kind: "reels", article_slug: BURNORWISH_PAIN[2].slug, article_title: BURNORWISH_PAIN[2].title, body_text: painCopy(BURNORWISH_PAIN[2].theme, "Instagram Reels. Guilt, secret, 3 a.m. anxiety.") },
    { group: "wish", kind: "shorts", article_slug: BURNORWISH_WISH[0].slug, article_title: BURNORWISH_WISH[0].title, body_text: wishCopy(BURNORWISH_WISH[0].theme, "YouTube Shorts. Wish for change or a new start.") },
    { group: "wish", kind: "pinterest", article_slug: BURNORWISH_WISH[1].slug, article_title: BURNORWISH_WISH[1].title, body_text: wishCopy(BURNORWISH_WISH[1].theme, "Pinterest pin. Wish for love or calm.") },
    { group: "wish", kind: "x", article_slug: BURNORWISH_WISH[2].slug, article_title: BURNORWISH_WISH[2].title, body_text: wishCopy(BURNORWISH_WISH[2].theme, "X post. Wish for abundance.") },
  ];
}

export function burnorwishGroupForSlug(slug) {
  const text = String(slug || "");
  let hash = 0;
  for (const ch of text) hash = (hash + ch.charCodeAt(0)) % 2;
  return hash === 0 ? "pain" : "wish";
}

export function burnorwishDraftsForArticle(article) {
  const title = String(article?.title || "Burn or Wish").trim();
  const slug = String(article?.slug || "burnorwish").trim();
  const group = burnorwishGroupForSlug(slug);
  const channels = [
    ["video", "Video Factory script, 60 seconds."],
    ["tiktok", "TikTok, 30 seconds."],
    ["reels", "Instagram Reels."],
    ["shorts", "YouTube Shorts."],
    ["pinterest", "Pinterest pin."],
    ["x", "X post."],
  ];
  return channels.map(([kind, channel], index) => {
    const usePain = group === "pain" ? index % 2 === 0 : index % 2 === 1;
    return {
      kind,
      group: usePain ? "pain" : "wish",
      article_slug: slug,
      article_title: title,
      body_text: usePain
        ? painCopy(title, `${channel} Theme: pain, secret, breakup, guilt, or 3 a.m. anxiety.`)
        : wishCopy(title, `${channel} Theme: wish for change, love, calm, abundance, or a new start.`),
    };
  });
}

export function socialDraftsForProject(projectId, article) {
  if (String(projectId) === "burnorwish") return burnorwishDraftsForArticle(article);
  return socialDraftsForArticle(article);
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
