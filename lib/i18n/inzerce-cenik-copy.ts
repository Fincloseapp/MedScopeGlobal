import { primaryArticleLocale } from "@/lib/i18n/article-locale";
import { chromePack, type ChromePack } from "@/lib/i18n/chrome-pack";
import { normalizeLocale } from "@/lib/i18n/config";
import { inzerceCenikEdition } from "@/lib/i18n/inzerce-cenik-editions";

export type InzerceCenikCopy = {
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  title: string;
  lead: string;
  cta: string;
  starterTitle: string;
  starterLead: string;
  native: string;
  sponsored: string;
  mention: string;
  perMonth: string;
  banners: string;
  newsletter: string;
  packages: string;
  from: string;
  form: string;
  catalog: Record<string, string>;
};

const PACK: Record<ChromePack, InzerceCenikCopy> = {
  cs: {
    metaTitle: "Ceník inzerce",
    metaDescription: "Ceny bannerů, newsletteru a kombinovaných balíčků.",
    eyebrow: "Ceník",
    title: "Ceník reklamy",
    lead: "Orientační ceny za 30 dní. Finální cena se potvrdí ve formuláři s automatickým naceněním.",
    cta: "Spočítat a odeslat",
    starterTitle: "ViaLongeVita — startovací sazby",
    starterLead: "Orientační sazby pro čtenáře dlouhověkosti. Níže je širší sazebník.",
    native: "Native banner",
    sponsored: "Sponzorovaný článek",
    mention: "Mention v newsletteru",
    perMonth: "/ měsíc",
    banners: "Bannery",
    newsletter: "Newsletter",
    packages: "Kombinované balíčky",
    from: "od",
    form: "Přejít na formulář →",
    catalog: {
      homepage_top: "Homepage — top banner",
      homepage_mid: "Homepage — mid banner",
      homepage_bottom: "Homepage — bottom banner",
      article_inline: "Články — inline",
      diagnosis_sidebar: "Diagnózy — sidebar",
      header: "Newsletter — hlavička",
      mid: "Newsletter — střed",
      footer: "Newsletter — patička",
      starter: "Starter (banner 30 dní + newsletter)",
      clinical: "Healthspan (rubrika + článek + newsletter)",
      congress: "Číslo (homepage mid + mention v briefu)",
    },
  },
  de: {
    metaTitle: "Anzeigenpreise",
    metaDescription: "Preise für Banner, Newsletter und Pakete.",
    eyebrow: "Preise",
    title: "Anzeigenpreisliste",
    lead: "Richtpreise für 30 Tage. Der Endpreis steht im Formular mit automatischer Kalkulation.",
    cta: "Berechnen und senden",
    starterTitle: "ViaLongeVita — Einstiegssätze",
    starterLead: "Richtsätze für Longevity-Leser. Darunter der breitere Tarif.",
    native: "Native Banner",
    sponsored: "Gesponserter Artikel",
    mention: "Erwähnung im Newsletter",
    perMonth: "/ Monat",
    banners: "Banner",
    newsletter: "Newsletter",
    packages: "Kombinationspakete",
    from: "ab",
    form: "Zum Formular →",
    catalog: {
      homepage_top: "Startseite — Banner oben",
      homepage_mid: "Startseite — Banner Mitte",
      homepage_bottom: "Startseite — Banner unten",
      article_inline: "Artikel — inline",
      diagnosis_sidebar: "Diagnosen — Sidebar",
      header: "Newsletter — Kopf",
      mid: "Newsletter — Mitte",
      footer: "Newsletter — Fuß",
      starter: "Starter (Banner 30 Tage + Newsletter)",
      clinical: "Clinical (Diagnose + Artikel + Newsletter)",
      congress: "Congress (Kongress + Startseite Mitte)",
    },
  },
  fr: {
    metaTitle: "Tarifs publicitaires",
    metaDescription: "Prix des bannières, de la newsletter et des packs.",
    eyebrow: "Tarifs",
    title: "Grille publicitaire",
    lead: "Prix indicatifs pour 30 jours. Le prix final se confirme dans le formulaire avec devis automatique.",
    cta: "Calculer et envoyer",
    starterTitle: "ViaLongeVita — tarifs de démarrage",
    starterLead: "Tarifs indicatifs pour les lecteurs longévité. Ci-dessous la grille élargie.",
    native: "Bannière native",
    sponsored: "Article sponsorisé",
    mention: "Mention dans la newsletter",
    perMonth: "/ mois",
    banners: "Bannières",
    newsletter: "Newsletter",
    packages: "Packs combinés",
    from: "à partir de",
    form: "Aller au formulaire →",
    catalog: {
      homepage_top: "Accueil — bannière haut",
      homepage_mid: "Accueil — bannière milieu",
      homepage_bottom: "Accueil — bannière bas",
      article_inline: "Articles — inline",
      diagnosis_sidebar: "Diagnostics — barre latérale",
      header: "Newsletter — en-tête",
      mid: "Newsletter — milieu",
      footer: "Newsletter — pied",
      starter: "Starter (bannière 30 jours + newsletter)",
      clinical: "Clinical (diagnostic + article + newsletter)",
      congress: "Congress (congrès + accueil milieu)",
    },
  },
  en: {
    metaTitle: "Ad pricing",
    metaDescription: "Prices for banners, newsletter and combined packs.",
    eyebrow: "Pricing",
    title: "Advertising rate card",
    lead: "Guide prices for 30 days. The final price is confirmed in the form with automatic quoting.",
    cta: "Calculate and send",
    starterTitle: "ViaLongeVita — starter rates",
    starterLead: "Guide rates for longevity readers. The wider card is below.",
    native: "Native banner",
    sponsored: "Sponsored article",
    mention: "Newsletter mention",
    perMonth: "/ month",
    banners: "Banners",
    newsletter: "Newsletter",
    packages: "Combined packs",
    from: "from",
    form: "Go to the form →",
    catalog: {
      homepage_top: "Homepage — top banner",
      homepage_mid: "Homepage — mid banner",
      homepage_bottom: "Homepage — bottom banner",
      article_inline: "Articles — inline",
      diagnosis_sidebar: "Diagnoses — sidebar",
      header: "Newsletter — header",
      mid: "Newsletter — middle",
      footer: "Newsletter — footer",
      starter: "Starter (banner 30 days + newsletter)",
      clinical: "Clinical (diagnosis + article + newsletter)",
      congress: "Congress (congress + homepage mid)",
    },
  },
  it: {
    metaTitle: "Listino pubblicità",
    metaDescription: "Prezzi di banner, newsletter e pacchetti.",
    eyebrow: "Listino",
    title: "Listino pubblicitario",
    lead: "Prezzi orientativi per 30 giorni. Il prezzo finale si conferma nel modulo con preventivo automatico.",
    cta: "Calcola e invia",
    starterTitle: "ViaLongeVita — tariffe di partenza",
    starterLead: "Tariffe orientative per i lettori di longevità. Sotto il listino più ampio.",
    native: "Banner nativo",
    sponsored: "Articolo sponsorizzato",
    mention: "Menzione in newsletter",
    perMonth: "/ mese",
    banners: "Banner",
    newsletter: "Newsletter",
    packages: "Pacchetti combinati",
    from: "da",
    form: "Vai al modulo →",
    catalog: {
      homepage_top: "Home — banner alto",
      homepage_mid: "Home — banner centrale",
      homepage_bottom: "Home — banner basso",
      article_inline: "Articoli — inline",
      diagnosis_sidebar: "Diagnosi — barra laterale",
      header: "Newsletter — intestazione",
      mid: "Newsletter — centro",
      footer: "Newsletter — pie",
      starter: "Starter (banner 30 giorni + newsletter)",
      clinical: "Clinical (diagnosi + articolo + newsletter)",
      congress: "Congress (congresso + home centrale)",
    },
  },
  es: {
    metaTitle: "Tarifas publicitarias",
    metaDescription: "Precios de banners, boletín y packs.",
    eyebrow: "Tarifas",
    title: "Tarifa publicitaria",
    lead: "Precios orientativos a 30 días. El precio final se confirma en el formulario con presupuesto automático.",
    cta: "Calcular y enviar",
    starterTitle: "ViaLongeVita — tarifas de arranque",
    starterLead: "Tarifas orientativas para lectores de longevidad. Abajo la tarifa amplia.",
    native: "Banner nativo",
    sponsored: "Artículo patrocinado",
    mention: "Mención en el boletín",
    perMonth: "/ mes",
    banners: "Banners",
    newsletter: "Boletín",
    packages: "Packs combinados",
    from: "desde",
    form: "Ir al formulario →",
    catalog: {
      homepage_top: "Inicio — banner superior",
      homepage_mid: "Inicio — banner medio",
      homepage_bottom: "Inicio — banner inferior",
      article_inline: "Artículos — inline",
      diagnosis_sidebar: "Diagnósticos — barra lateral",
      header: "Boletín — cabecera",
      mid: "Boletín — medio",
      footer: "Boletín — pie",
      starter: "Starter (banner 30 días + boletín)",
      clinical: "Clinical (diagnóstico + artículo + boletín)",
      congress: "Congress (congreso + inicio medio)",
    },
  },
  "pt-BR": {
    metaTitle: "Preçário de publicidade",
    metaDescription: "Preços de banners, newsletter e packs.",
    eyebrow: "Preçário",
    title: "Tabela de publicidade",
    lead: "Preços indicativos a 30 dias. O preço final confirma-se no formulário com orçamento automático.",
    cta: "Calcular e enviar",
    starterTitle: "ViaLongeVita — tarifas iniciais",
    starterLead: "Tarifas indicativas para leitores de longevidade. Abaixo a tabela alargada.",
    native: "Banner nativo",
    sponsored: "Artigo patrocinado",
    mention: "Menção na newsletter",
    perMonth: "/ mês",
    banners: "Banners",
    newsletter: "Newsletter",
    packages: "Packs combinados",
    from: "desde",
    form: "Ir ao formulário →",
    catalog: {
      homepage_top: "Início — banner topo",
      homepage_mid: "Início — banner meio",
      homepage_bottom: "Início — banner fundo",
      article_inline: "Artigos — inline",
      diagnosis_sidebar: "Diagnósticos — barra lateral",
      header: "Newsletter — cabeçalho",
      mid: "Newsletter — meio",
      footer: "Newsletter — rodapé",
      starter: "Starter (banner 30 dias + newsletter)",
      clinical: "Clinical (diagnóstico + artigo + newsletter)",
      congress: "Congress (congresso + início meio)",
    },
  },
};

export function getInzerceCenikCopy(locale?: string | null): InzerceCenikCopy {
  const base = PACK[chromePack(locale)];
  const primary = primaryArticleLocale(normalizeLocale(locale ?? "cs"));
  const edition = primary === "cs" ? undefined : inzerceCenikEdition(primary);
  if (!edition) return base;
  const catalog = { ...base.catalog };
  if (edition.catalog) {
    for (const [key, value] of Object.entries(edition.catalog)) {
      if (value) catalog[key] = value;
    }
  }
  return { ...base, ...edition, catalog };
}
