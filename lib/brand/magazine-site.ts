/**
 * ViaLongeVita.com — the magazine host.
 * Same Worker as MedScopeGlobal. Longevity stories stay in the shared archive;
 * this host shows only the magazine, its subscription, ads and legal chrome.
 */

import { resolveLocalePath } from "@/lib/i18n/locale-path";

export const MAGAZINE_SITE_HEADER = "x-vlv-site";
export const MAGAZINE_ORIGIN = "https://vialongevita.com";
export const MEDSCOPE_ORIGIN = "https://medscopeglobal.com";
export const MAGAZINE_PUBLIC_HOST = "vialongevita.com";

const HOSTS = new Set(["vialongevita.com", "www.vialongevita.com"]);

const ALLOW_EXACT = new Set([
  "/",
  "/vialongevita",
  "/vialongevita/salon",
  "/vialongevita/protokoly",
  "/vialongevita/trziste",
  "/protokoly",
  "/salon",
  "/trziste",
  "/articles",
  "/articles/archiv",
  "/search",
  "/predplatne",
  "/pricing",
  "/newsletter",
  "/newsletter/dekujeme",
  "/newsletter/posledni",
  "/privacy",
  "/terms",
  "/cookies",
  "/gdpr",
  "/vop",
  "/ochrana-soukromi",
  "/pravo",
  "/kontakt",
  "/o-nas",
  "/znacka",
  "/subscribe",
  "/account",
  "/login",
  "/checkout",
  "/affiliate",
  "/go",
]);

const ALLOW_PREFIX = [
  "/vialongevita/",
  "/medicina/hry",
  "/article/",
  "/articles/",
  "/search",
  "/predplatne",
  "/newsletter/",
  "/checkout",
  "/account",
  "/login",
  "/subscribe",
  "/category/",
  "/firmy/reklama",
  "/firmy/cenik",
  "/inzerce",
  "/go/",
];

export function magazineHostname(host: string | null | undefined): string {
  return String(host ?? "")
    .split(",")[0]
    .trim()
    .split(":")[0]
    .toLowerCase();
}

export function isMagazineHostname(host: string | null | undefined): boolean {
  return HOSTS.has(magazineHostname(host));
}

export function magazineAllowsPath(pathname: string): boolean {
  const { pathname: stripped } = resolveLocalePath(pathname);
  const path =
    stripped.length > 1 && stripped.endsWith("/") ? stripped.slice(0, -1) : stripped;
  if (ALLOW_EXACT.has(path)) return true;
  return ALLOW_PREFIX.some((prefix) => path === prefix || path.startsWith(prefix));
}

/** Apps, admin and the rest of the platform stay on MedScopeGlobal. */
export function magazineShouldLeavePlatform(pathname: string): boolean {
  if (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/auth/") ||
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/.well-known/") ||
    pathname.startsWith("/assets/") ||
    pathname.startsWith("/sitemap") ||
    /\.(txt|xml|ico|webmanifest|json|js|png|jpe?g|webp|svg|gif|woff2?)$/i.test(pathname) ||
    pathname === "/sw-vlv-flow.js" ||
    pathname === "/protokoly-manifest.json"
  ) {
    return false;
  }
  if (
    pathname.startsWith("/app/") ||
    pathname === "/app" ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/feed/")
  ) {
    return true;
  }
  return !magazineAllowsPath(pathname);
}

/** Magazine chrome on the issue, the salon, paper articles, and reading — not the portal home. */
export function magazineChromeForPath(pathname: string, search = ""): boolean {
  const { pathname: stripped } = resolveLocalePath(pathname);
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  if (params.get("z") === "vlv" || params.get("cteni") === "1") return true;
  if (stripped === "/vialongevita" || stripped.startsWith("/vialongevita/")) return true;
  // Article routes must keep magazine header/footer (soft-nav + localhost previews).
  if (stripped.startsWith("/article/") || stripped === "/articles" || stripped.startsWith("/articles/")) {
    return true;
  }
  if (stripped === "/inzerce" || stripped.startsWith("/inzerce/")) return true;
  return false;
}

/** Longevity magazine keeps public stories. Physician desks and faculty tracks stay on the portal. */
export function isPublicMagazineStory(article: {
  audience?: string | null;
  min_access_level?: string | null;
  rubric_slug?: string | null;
  med_track?: string | null;
  slug?: string | null;
}): boolean {
  if (article.audience === "professional") return false;
  const level = String(article.min_access_level ?? "public");
  if (level && level !== "public") return false;
  const track = String(article.med_track ?? "");
  if (track === "priprava" || track === "studium") return false;
  const rubric = String(article.rubric_slug ?? "").toLowerCase();
  if (/lekar|physician|guideline|cme|odborna/.test(rubric)) return false;
  const slug = String(article.slug ?? "").toLowerCase();
  if (slug.startsWith("lekari") || slug.includes("pro-lekare") || slug.includes("guidelines")) return false;
  return true;
}

export function magazineIssueCopy(locale?: string | null) {
  const cs = !locale || locale === "cs" || locale.startsWith("cs");
  if (cs) {
    return {
      heroTitle:
        "Zdraví a dlouhověkost podložená vědou. Praktické protokoly pro lepší spánek, energii a zdravé stárnutí – bez zbytečných doplňků.",
      heroLead:
        "Pět návyků pro spánek a zdravé roky je otevřených hned. E-mail nechte, jen pokud chcete vědět o dalším čísle.",
      newsletterCta: "Chci vědět o dalším čísle",
      newsletterTitle: "Další číslo e-mailem",
      newsletterPrivacy:
        "Průvodce je na stránce hned. E-mail použijeme jen pro zprávu o dalším čísle. Odhlášení je v každém vydání.",
      assurance: "Ověřeno lékařskou redakcí · Zdroje: PubMed, WHO",
      partnerTitle: "Pro partnery",
      partnerMarket: "Tržiště pro firmy",
      partnerAds: "Inzerce",
      kicker: "Časopis",
      searchLabel: "Hledat v magazínu",
      searchPlaceholder: "Spánek, pohyb, jídlo, stárnutí…",
      searchSubmit: "Hledat",
      searchUpdating: "Aktualizuji výsledky…",
      searchEmpty: "Tomuto dotazu neodpovídá žádný článek.",
      searchLoading: "Načítám hledání…",
      contents: "Obsah čísla",
      featured: "Úvodník",
      more: "Další strany",
      desksTitle: "Rubriky",
      newsLink: "Aktuality",
      newsSection: "Aktuality čísla",
      longevityTitle: "Dlouhověkost",
      emptyIssue: "Číslo se právě sází.",
      salonNav: "Kvízy o zdraví",
      salonKicker: "Salon ViaLongeVita",
      salonTitle: "Salon zdravotních kvízů",
      salonLead:
        "Krátké kvízy o spánku, pohybu a rovnováze. Zahrajete si je za pár minut. Není to zkouška na školu a není to ordinace.",
      salonCta: "Otevřít kvíz",
      marketNav: "Zboží a služby",
      marketTitle: "Zboží a služby pro dlouhověkost",
      marketLead:
        "Věci a služby, které pomáhají spánku, pohybu a každodennímu zdraví. Odkaz vede do cizího obchodu. Výlohy jsou označené jako reklama.",
      marketCta: "Otevřít tržiště",
      marketAdd: "Vložit obchod",
      marketName: "Název obchodu",
      marketUrl: "Adresa e-shopu",
      marketDesk: "Zaměření",
      marketNote: "Co prodáváte",
      marketSubmit: "Vložit na tržiště",
      marketSaved: "Obchod je na tržišti.",
      marketFine:
        "Redakce zboží neprodává. Odkaz vede k obchodu třetí strany. Výlohy jsou reklama a mohou být partnerské.",
      subscribeHook: "Neomezené čtení a protokoly.",
      healthTitle: "O tomto čísle",
      healthBody:
        "ViaLongeVita je magazín dlouhověkosti a zdraví pro veřejnost. Vysvětluje spánek, pohyb, jídlo a stárnutí. Nesbírá váš zdravotní stav a nenahrazuje vyšetření.",
      subscribeTitle: "Předplatné Redakce",
      subscribeLead: "Předplatné otevírá protokol a deník. Články tohoto čísla jsou ke čtení hned.",
      rules: [
        "Protokol krok za krokem ke spánku, síle a talíři. Články v čísle zůstávají otevřené.",
        "Osobní deník návyků MediFlow, vedený česky.",
        "Cena je {month} měsíčně nebo {year} ročně. Zrušit jde kdykoli. Úhrada se řídí obchodními podmínkami.",
      ],
      subscribeCta: "Předplatit Redakci",
      termsCta: "Obchodní podmínky",
      adLabel: "Reklama",
      adDisclosure:
        "Inzerce a partnerské odkazy jsou označené. Nejsou součástí redakčního textu a nenahrazují radu lékaře. Jako účastník programu Amazon Associates vydavatel získává z kvalifikovaných nákupů.",
      adCta: "Ceník inzerce",
      legalTitle: "Vydavatel a právo",
      legalMedical:
        "Texty jsou vzdělávací. Nenahrazují vyšetření ani radu lékaře. U článku je, kdo ho připravil, a odkaz na zdroj.",
      operatorNote:
        "Provozuje Al Synaptica Research Institute s.r.o. na vialongevita.com. Portál MedScopeGlobal.com je stejného vydavatele.",
      tiktokNav: "TikTok #vialongevita",
      privacy: "Ochrana soukromí",
      cookies: "Soubory cookies",
      contact: "Kontakt",
      platformCta: "Celý zdravotní portál MedScopeGlobal",
      imprint: "Údaje o provozovateli",
    };
  }
  return {
    heroTitle:
      "Evidence-based health & longevity. Practical protocols for better sleep, energy, and healthspan—without the supplement hype.",
    heroLead:
      "Five habits for sleep and healthspan are open now. Leave an email only if you want to hear when the next issue is out.",
    newsletterCta: "Tell me when the next issue is out",
    newsletterTitle: "Next issue by email",
    newsletterPrivacy:
      "The guide is on the page now. We use the address only to say when the next issue is out. Unsubscribe in every issue.",
    assurance: "Reviewed by the medical desk · Sources: PubMed, WHO",
    partnerTitle: "For partners",
    partnerMarket: "Business marketplace",
    partnerAds: "Advertising",
    kicker: "The magazine",
    searchLabel: "Search the magazine",
    searchPlaceholder: "Sleep, movement, food, aging…",
    searchSubmit: "Search",
    searchUpdating: "Updating results…",
    searchEmpty: "No articles matched that query.",
    searchLoading: "Loading search…",
    contents: "In this issue",
    featured: "Opening essay",
    more: "Further pages",
    desksTitle: "Desks",
    newsLink: "News",
    newsSection: "News in this issue",
    longevityTitle: "Longevity",
    emptyIssue: "This issue is being set.",
    salonNav: "Health quizzes",
    salonKicker: "ViaLongeVita salon",
    salonTitle: "A salon of health quizzes",
    salonLead:
      "Short quizzes on sleep, movement and balance. A few minutes each. Not a school exam and not a clinic.",
    salonCta: "Open a quiz",
    marketNav: "Goods and services",
    marketTitle: "Goods and services for longevity",
    marketLead:
      "Things and services that support sleep, movement and everyday health. The link goes to another shop. Stalls marked as a window are advertising.",
    marketCta: "Open the market",
    marketAdd: "Add a shop",
    marketName: "Shop name",
    marketUrl: "Shop address",
    marketDesk: "Focus",
    marketNote: "What you sell",
    marketSubmit: "Place on the market",
    marketSaved: "The shop is on the market.",
    marketFine:
      "The newsroom does not sell the goods. The link goes to a third-party shop. Windows are advertising and may be affiliate links.",
    subscribeHook: "Unlimited reading and protocols.",
    healthTitle: "About this issue",
    healthBody:
      "ViaLongeVita is a longevity and health magazine for the public. It explains sleep, movement, food and aging. It does not collect your health record and does not replace a clinician.",
    subscribeTitle: "Editorial subscription",
    subscribeLead: "The subscription opens the protocol and the journal. Stories in this issue are free to read.",
    rules: [
      "A step-by-step protocol for sleep, strength and the plate. Stories in the issue stay open.",
      "A personal habit journal in MediFlow.",
      "The price is {month} a month or {year} a year. Cancel any time. Payment follows the publisher’s terms.",
    ],
    subscribeCta: "Subscribe",
    termsCta: "Terms",
    adLabel: "Advertisement",
    adDisclosure:
      "Ads and partner links are labeled. They are not part of the editorial text and do not replace a physician. As an Amazon Associate the publisher earns from qualifying purchases.",
    adCta: "Advertising rates",
    legalTitle: "Publisher and law",
    legalMedical:
      "These texts are educational. They do not replace an examination or a physician’s advice. Each story names who prepared it and links a source.",
    operatorNote:
      "Published by Al Synaptica Research Institute s.r.o. on vialongevita.com. MedScopeGlobal.com is the same publisher’s portal.",
    tiktokNav: "TikTok #vialongevita",
    privacy: "Privacy",
    cookies: "Cookies",
    contact: "Contact",
    platformCta: "The full MedScopeGlobal health portal",
    imprint: "Publisher details",
  };
}

/** Public TikTok hashtag for the magazine brand. */
export const MAGAZINE_TIKTOK_TAG_URL = "https://www.tiktok.com/tag/vialongevita";
export const MAGAZINE_TIKTOK_ACCOUNT_URL = "https://www.tiktok.com/@vialongevita";

/** Homepage Rubriky chips → real magazine topic hubs (not free-text search). */
export const MAGAZINE_DESKS = [
  { slug: "spanek", href: "/verejnost/clanky?topic=spanek", cs: "Spánek", en: "Sleep" },
  { slug: "pohyb", href: "/verejnost/clanky?topic=pohyb", cs: "Pohyb", en: "Movement" },
  { slug: "jidlo", href: "/verejnost/clanky?topic=vyziva", cs: "Jídlo", en: "Food" },
  {
    slug: "starnuti",
    href: "/verejnost/clanky?topic=dlouhovekost",
    cs: "Zdravé stárnutí",
    en: "Healthy aging",
  },
  { slug: "prevence", href: "/verejnost/clanky?topic=prevence", cs: "Prevence", en: "Prevention" },
] as const;

/** Aktuality chip — full wire listing, not an on-page hash. */
export const MAGAZINE_NEWS_HREF = "/aktualni-zpravy";
