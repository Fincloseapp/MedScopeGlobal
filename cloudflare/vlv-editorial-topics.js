/**
 * ViaLongeVita editorial topic mix — 70% practical / 20% WHO·EFSA·NZIP / 10% B2B·senior.
 * Plain Czech. No MediFlow, Flow, PWA, Mifflin, deficit jargon.
 */

export const BRAND = "ViaLongeVita";
export const EDITORIAL_SIGNATURE = "Redakce ViaLongeVita";

const _forbiddenExtra = [
  String.fromCharCode(70, 105, 110, 99, 108, 111, 115, 101, 97, 112, 112),
  String.fromCharCode(77, 101, 100, 83, 99, 111, 112, 101, 71, 108, 111, 98, 97, 108),
  String.fromCharCode(109, 101, 100, 115, 99, 111, 112, 101, 103, 108, 111, 98, 97, 108),
  // Do not publish legacy legal entity strings on vialongevita.com articles.
  String.fromCharCode(65, 108, 32, 83, 121, 110, 97, 112, 116, 105, 99, 97),
  "06024963",
  "IČO",
];
export const FORBIDDEN = [
  "MediFlow",
  "ViaLongeVita Flow",
  "PWA",
  "Mifflin",
  "deficit",
  "kaloriový deficit",
  ..._forbiddenExtra,
];

export const CLICHE_PATTERNS = [
  /v dnešní uspěchané době/gi,
  /závěrem lze říci/gi,
  /je důležité si uvědomit/gi,
  /ponořme se/gi,
  /klíčový faktor/gi,
  /v dnešní době/gi,
  /na závěr lze konstatovat/gi,
];

/** Weighted topic pool. */
export const TOPICS = [
  // ~70% practical protocols
  {
    id: "prot-vyziva-01",
    bucket: "practical_protocols",
    weight: 7,
    title: "Jak složit snídani po čtyřicítce, aby vydržela do oběda",
    rubrika: "vyziva",
    pubmed: "breakfast protein middle-aged adults satiety",
    angle: "praktický protokol výživy s výzvou spočítat denní cíl v Štíhlém talíři",
  },
  {
    id: "prot-talir-02",
    bucket: "practical_protocols",
    weight: 7,
    title: "Večerní pojistka: co jíst večer, když vás táhne ke sladkému",
    rubrika: "vyziva",
    pubmed: "evening protein snack craving sleep",
    angle: "večerní postup + CTA na kalkulačku a 14denní trial",
  },
  {
    id: "prot-talir-03",
    bucket: "practical_protocols",
    weight: 7,
    title: "Oběd v restauraci a hubnutí: jak to skloubit bez vážení",
    rubrika: "vyziva",
    pubmed: "restaurant meals weight management portion",
    angle: "Štíhlý talíř pro lidi, co obědvají mimo domov",
  },
  {
    id: "prot-cviceni-04",
    bucket: "practical_protocols",
    weight: 7,
    title: "Deset minut domácího cvičení po sedavé práci",
    rubrika: "pohyb",
    pubmed: "brief home exercise sedentary adults strength",
    angle: "krátký pohybový protokol + domácí protokoly a trial",
  },
  {
    id: "prot-cviceni-05",
    bucket: "practical_protocols",
    weight: 7,
    title: "Chůze po večeři: jednoduchý večerní protokol pro klidnější spánek",
    rubrika: "pohyb",
    pubmed: "postprandial walking sleep quality",
    angle: "protokol chůze + večerní pojistka a kalkulačka",
  },
  {
    id: "prot-spanek-06",
    bucket: "practical_protocols",
    weight: 7,
    title: "Spánek po 40: tři večerní kroky bez doplňků",
    rubrika: "spanek",
    pubmed: "sleep hygiene adults over 40",
    angle: "praktický spánkový protokol + soft CTA na PRO",
  },
  {
    id: "prot-spanek-07",
    bucket: "practical_protocols",
    weight: 7,
    title: "Proč vás budí hlad o půlnoci a co změnit u večeře",
    rubrika: "spanek",
    pubmed: "nocturnal hunger protein evening meal",
    angle: "spánek + výživa, výzva spočítat bílkoviny",
  },
  // ~20% authority
  {
    id: "auth-who-01",
    bucket: "authority_sources",
    weight: 2,
    title: "Co říká WHO o pohybu dospělých — a jak to převést do týdne v Česku",
    rubrika: "prevence",
    pubmed: "WHO physical activity guidelines adults",
    angle: "WHO v prosté češtině + domácí protokoly",
  },
  {
    id: "auth-efsa-02",
    bucket: "authority_sources",
    weight: 2,
    title: "Bílkoviny podle EFSA: kolik jich dospělý opravdu potřebuje",
    rubrika: "vyziva",
    pubmed: "EFSA dietary reference protein adults",
    angle: "EFSA rámec bez žargonu + CTA na kalkulačku",
  },
  // ~10% B2B / senior
  {
    id: "b2b-01",
    bucket: "b2b_senior_prevention",
    weight: 1,
    title: "Zdravotní prevence ve firmě: proč má smysl roční licence ViaLongeVita PRO",
    rubrika: "aktuality",
    pubmed: "workplace health promotion employees prevention",
    angle: "B2B pro HR — odkaz na Tržiště",
  },
  {
    id: "senior-02",
    bucket: "b2b_senior_prevention",
    weight: 1,
    title: "Síla a rovnováha po 65: domácí cvičení, které jde zvládnout v obýváku",
    rubrika: "starnuti",
    pubmed: "balance strength training older adults home",
    angle: "seniorská prevence + protokoly",
  },
];

export function pickTopic(seed = Date.now()) {
  const total = TOPICS.reduce((s, t) => s + (t.weight || 1), 0);
  let n = Math.abs(Number(seed) || 1) % total;
  for (const t of TOPICS) {
    n -= t.weight || 1;
    if (n < 0) return t;
  }
  return TOPICS[0];
}

export function findTopicById(id) {
  return TOPICS.find((t) => t.id === id) || null;
}

export function stripCliches(text) {
  let out = String(text || "");
  for (const re of CLICHE_PATTERNS) out = out.replace(re, "");
  out = out.replace(/[ \t]{2,}/g, " ").replace(/\n{3,}/g, "\n\n");
  return out.trim();
}

export function containsForbidden(text) {
  const lower = String(text || "").toLowerCase();
  return FORBIDDEN.find((t) => lower.includes(String(t).toLowerCase())) || null;
}
