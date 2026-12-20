/**
 * Public ARES REST helpers. No API key.
 * Detail: GET  /ekonomicke-subjekty/{ico}
 * Search: POST /ekonomicke-subjekty/vyhledat
 */

export const ARES_BASE = "https://ares.gov.cz/ekonomicke-subjekty-v-be/rest";

const LEGAL_FORMS = {
  "101": "Fyzická osoba podnikající",
  "112": "Společnost s ručením omezeným",
  "121": "Akciová společnost",
  "205": "Družstvo",
  "301": "Státní podnik",
  "325": "Organizační složka státu",
  "331": "Příspěvková organizace",
  "421": "Zahraniční osoba",
  "706": "Spolek",
  "801": "Obec nebo městská část",
  "804": "Kraj",
};

export function normalizeIco(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length > 8) return "";
  return digits.padStart(8, "0");
}

export function looksLikeEmail(raw) {
  return /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(String(raw || "").trim());
}

export function legalFormLabel(code) {
  const key = String(code || "").trim();
  return LEGAL_FORMS[key] || (key ? `právní forma ${key}` : "");
}

export function seatText(sidlo) {
  if (!sidlo) return "";
  if (typeof sidlo === "string") return sidlo;
  return String(sidlo.textovaAdresa || [sidlo.nazevUlice, sidlo.nazevObce].filter(Boolean).join(", ") || "");
}

export function suggestSegment(subject) {
  const name = String(subject?.obchodniJmeno || subject?.name || "").toLowerCase();
  const form = String(subject?.pravniForma || subject?.legalFormCode || "");
  const nace = []
    .concat(subject?.czNace || [])
    .concat(subject?.czNace2008 || [])
    .map((row) => String(row));
  const primary = nace[0] || "";
  const blob = name;
  if (
    /pojišťovn|pojistovn|\bvzp\b|zdravotní pojišť/.test(blob) ||
    primary.startsWith("651")
  ) {
    return "pojistovna";
  }
  if (/lázn|lazn|\bspa\b|wellness|longevity|dlouhověk|dlouhovek/.test(blob)) {
    return "lazne_wellness";
  }
  if (
    /klinik|nemocnic|poliklinik|medical|synlab|\beuc\b/.test(blob) ||
    primary.startsWith("86")
  ) {
    return "klinika_lazne";
  }
  if (
    ["325", "331", "801", "804"].includes(form) ||
    /ministerst|kraj|statutární město|magistrát|\bobec\b|úřad|urad|\bměsto\b/.test(blob) ||
    primary.startsWith("84")
  ) {
    return "stat_kraj_mesto";
  }
  return "firma_hr";
}

export function mapAresSubject(row) {
  const ico = normalizeIco(row?.ico);
  const name = String(row?.obchodniJmeno || "").trim();
  const legalFormCode = String(row?.pravniForma || row?.pravniFormaRos || "").trim();
  const mapped = {
    ico,
    obchodniJmeno: name,
    sidlo: seatText(row?.sidlo),
    pravniForma: legalFormLabel(legalFormCode),
    pravniFormaKod: legalFormCode,
    dic: String(row?.dic || ""),
    czNace: row?.czNace || row?.czNace2008 || [],
    segment: "",
  };
  mapped.segment = suggestSegment({ ...row, ...mapped, pravniForma: legalFormCode });
  return mapped;
}

async function aresFetch(url, init) {
  const res = await fetch(url, {
    ...init,
    headers: {
      accept: "application/json",
      ...(init?.headers || {}),
    },
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { popis: text.slice(0, 180) };
  }
  return { res, data };
}

export async function lookupAresByIco(icoRaw) {
  const ico = normalizeIco(icoRaw);
  if (!/^\d{8}$/.test(ico)) {
    return { ok: false, error: "IČO musí mít 8 číslic." };
  }
  const { res, data } = await aresFetch(`${ARES_BASE}/ekonomicke-subjekty/${ico}`);
  if (res.status === 404) return { ok: false, error: "ARES toto IČO nenašel." };
  if (!res.ok) return { ok: false, error: String(data?.popis || `ARES ${res.status}`) };
  return { ok: true, matches: [mapAresSubject(data)] };
}

export async function searchAresByName(nameRaw) {
  const obchodniJmeno = String(nameRaw || "").trim();
  if (obchodniJmeno.length < 2) return { ok: false, error: "Zadejte název firmy, IČO nebo e-mail." };
  const { res, data } = await aresFetch(`${ARES_BASE}/ekonomicke-subjekty/vyhledat`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ obchodniJmeno, start: 0, pocet: 8 }),
  });
  if (!res.ok) {
    const popis = String(data?.popis || `ARES ${res.status}`);
    if (/příliš mnoho|prilis mnoho|1000/i.test(popis)) {
      return { ok: false, error: "Název je příliš obecný. Zpřesněte hledání." };
    }
    return { ok: false, error: popis };
  }
  const matches = (data?.ekonomickeSubjekty || []).map(mapAresSubject);
  if (!matches.length) return { ok: false, error: "ARES nenašel žádnou firmu pod tímto názvem." };
  return { ok: true, matches, total: Number(data?.pocetCelkem || matches.length) };
}

export async function lookupAresQuery(queryRaw) {
  const query = String(queryRaw || "").trim();
  if (!query) return { ok: false, error: "Zadejte IČO, název firmy nebo e-mail." };
  if (looksLikeEmail(query)) {
    const domain = query.split("@")[1] || "";
    return {
      ok: true,
      queryType: "email",
      email: query.toLowerCase(),
      matches: [
        {
          ico: "",
          obchodniJmeno: domain.replace(/^www\./, ""),
          sidlo: "",
          pravniForma: "",
          pravniFormaKod: "",
          dic: "",
          czNace: [],
          segment: suggestSegment({ obchodniJmeno: domain }),
        },
      ],
    };
  }
  const ico = normalizeIco(query);
  if (/^\d{8}$/.test(ico) && /^\d[\d\s]*$/.test(query.replace(/\s/g, ""))) {
    const found = await lookupAresByIco(ico);
    return { ...found, queryType: "ico" };
  }
  const found = await searchAresByName(query);
  return { ...found, queryType: "name" };
}
