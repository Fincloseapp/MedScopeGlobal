import { chromePack, type ChromePack } from "@/lib/i18n/chrome-pack";
import { localizeListedCzkIn } from "@/lib/i18n/payment-currency";

export type MediaKitCopy = {
  letterEyebrow: string;
  letterTitle: string;
  letterBody: string[];
  audienceTitle: string;
  audienceLead: string;
  audienceItems: { label: string; body: string }[];
  digitalTitle: string;
  digitalBody: string;
  formatsTitle: string;
  formatsLead: string;
  formatCol: string;
  placeCol: string;
  priceCol: string;
  noteCol: string;
  formats: { name: string; place: string; note: string }[];
  packagesTitle: string;
  packagesLead: string;
  cleanTitle: string;
  cleanBody: string;
  contactTitle: string;
  contactBody: string;
  contactEmail: string;
  contactForm: string;
  rateCard: string;
  perIssue: string;
};

const EMAIL = "info@vialongevita.com";

const COPY: Record<ChromePack, MediaKitCopy> = {
  cs: {
    letterEyebrow: "Dopis partnerům",
    letterTitle: "Digitální magazín o healthspanu — ne tištěný náklad",
    letterBody: [
      "ViaLongeVita je samostatný magazín o healthspanu na vialongevita.com — spánek, pohyb, jídlo, prevence a zdravé stárnutí. Čtenáři sem chodí pro klidné texty bez zázračných slibů.",
      "Prodáváme jen formáty, které číslo opravdu nese: native banner, označený sponzorovaný článek, mention v týdenním briefu a partnerství jedné rubriky. Protokoly a čtenářské tržiště zůstávají oddělené od invazivní reklamy.",
      "Nedokládáme vymyšlené uniques ani cizí media kit. Ceny níže jsou listové sazby; objednávka jde přes formulář nebo e-mail info@vialongevita.com.",
    ],
    audienceTitle: "Koho texty potkávají",
    audienceLead:
      "Neprodáváme demografickou tabulku z jiného webu. Popisujeme rubriky, které ViaLongeVita skutečně píše.",
    audienceItems: [
      { label: "Prevence a 40+", body: "Čtenáři, kteří hledají klidné návyky, ne biohacking." },
      { label: "Spánek a pohyb", body: "Rubriky, které se v čísle i na homepage magazínu opakují." },
      { label: "Jídlo a stárnutí", body: "Označené partnerství jen tam, kde téma sedí k healthspanu." },
    ],
    digitalTitle: "Jen digitál",
    digitalBody:
      "ViaLongeVita nemá tištěné vydání ani pultový prodej. Kampaně běží na webu magazínu, v článku, u rubrik a v newsletteru.",
    formatsTitle: "Inzertní formáty",
    formatsLead:
      "Tabulka je sazebník startovacích formátů ViaLongeVita. Širší bannery a balíčky jsou na ceníku. Jiné rozměry po dohodě.",
    formatCol: "Formát",
    placeCol: "Umístění",
    priceCol: "Listová cena",
    noteCol: "Poznámka",
    formats: [
      { name: "Native banner", place: "Číslo a článek", note: "Měsíční rotace, označené" },
      { name: "Sponzorovaný článek", place: "Magazín ViaLongeVita", note: "Jednorázově, vždy s označením partnera" },
      { name: "Mention v newsletteru", place: "Týdenní brief", note: "Za vydání" },
      { name: "Partner rubriky", place: "Spánek · Pohyb · Jídlo · Stárnutí · Prevence · Aktuality", note: "Jeden partner na rubriku / měsíc" },
    ],
    packagesTitle: "Kombinované balíčky",
    packagesLead: "Starter, Healthspan a Rubrika jsou na ceníku. Delší spolupráci a desk partnerství řešíme individuálně.",
    cleanTitle: "Co se tu neprodává",
    cleanBody:
      "ViaLongeVita neprodává skryté doporučení v protokolech ani „zázračné“ doplňky. Inzerce je vždy označená a patří jen do magazínových ploch.",
    contactTitle: "Objednávka",
    contactBody: "Napište termín, formát, případně rubriku a odkaz na značku. Odpovíme sazbou a volným termínem.",
    contactEmail: EMAIL,
    contactForm: "Odeslat poptávku",
    rateCard: "Otevřít kompletní ceník",
    perIssue: "/ vydání",
  },
  de: {
    letterEyebrow: "Brief an Partner",
    letterTitle: "Digitales Healthspan-Magazin — keine Druckauflage",
    letterBody: [
      "ViaLongeVita erscheint auf vialongevita.com. Leser kommen für klare Texte zu Schlaf, Bewegung, Ernährung und Prävention — ohne Wunderversprechen.",
      "Wir verkaufen nur Formate, die die Ausgabe wirklich trägt: Native Banner, gekennzeichneter Partnertext, Newsletter-Mention und Rubrik-Partner. Protokolle bleiben ohne invasive Werbung.",
      "Wir erfinden hier keine Uniques und kopieren kein fremdes Media-Kit. Die Preise unten sind Listensätze; die Bestellung läuft über das Formular.",
    ],
    audienceTitle: "Wen die Texte treffen",
    audienceLead:
      "Wir verkaufen keine Demografietabelle von einer anderen Site. Wir beschreiben Themen, die das Magazin wirklich schreibt.",
    audienceItems: [
      { label: "Prävention und 40+", body: "Leser, die ruhige Gewohnheiten suchen, kein Biohacking." },
      { label: "Schlaf und Bewegung", body: "Rubriken, die Startseite und Magazin wiederholen." },
      { label: "Ernährung und Altern", body: "Gekennzeichnete Partnerschaft nur, wo das Thema zu Healthspan passt." },
    ],
    digitalTitle: "Nur digital",
    digitalBody:
      "ViaLongeVita hat keine Printausgabe, keinen Kioskverkauf und kein Klub-Monatsheft. Kampagnen laufen auf der Site, im Artikel und im Newsletter.",
    formatsTitle: "Werbeformate",
    formatsLead:
      "Die Tabelle ist der Einstiegstarif. Breitere Banner und Pakete stehen in der Preisliste. Andere Maße nach Absprache.",
    formatCol: "Format",
    placeCol: "Platzierung",
    priceCol: "Listenpreis",
    noteCol: "Hinweis",
    formats: [
      { name: "Native Banner", place: "Startseite und Artikel", note: "Monatliche Rotation, gekennzeichnet" },
      { name: "Gesponserter Artikel", place: "Magazin Öffentlichkeit", note: "Einmalig, immer als Partnertext" },
      { name: "Newsletter-Mention", place: "Wochenbrief", note: "Pro Ausgabe" },
      { name: "Rubrik-Partner", place: "Schlaf · Bewegung · Essen · Altern · Prävention · News", note: "Ein Partner je Rubrik / Monat" },
    ],
    packagesTitle: "Kombinationspakete",
    packagesLead: "Starter, Clinical und Congress stehen in der Preisliste. Enterprise und API individuell.",
    cleanTitle: "Was hier nicht verkauft wird",
    cleanBody:
      "Arztzone, protokoly und apps bleiben ohne AdSense und Affiliate. Werbung gehört ins Magazin ViaLongeVita, klar gekennzeichnet.",
    contactTitle: "Bestellung",
    contactBody: "Schreiben Sie Termin, Format und Markenlink. Wir antworten mit Satz und freiem Slot.",
    contactEmail: EMAIL,
    contactForm: "Anfrage senden",
    rateCard: "Vollständige Preisliste öffnen",
    perIssue: "/ Ausgabe",
  },
  fr: {
    letterEyebrow: "Lettre aux partenaires",
    letterTitle: "Magazine numérique healthspan — pas de tirage papier",
    letterBody: [
      "ViaLongeVita paraît sur vialongevita.com. Les lecteurs viennent pour des textes clairs sur le sommeil, le mouvement, l’alimentation et la prévention — sans promesse miracle.",
      "Nous ne vendons que des formats que le site porte vraiment : bannière native, article partenaire signalé, mention newsletter et hub cosmétique. Les zones médecin et étudiant restent sans publicité.",
      "Nous n’inventons pas d’uniques ici et nous ne reprenons pas le kit d’un autre titre. Les prix ci-dessous sont des tarifs listés ; la commande passe par le formulaire.",
    ],
    audienceTitle: "Qui croise ces textes",
    audienceLead:
      "Nous ne vendons pas le tableau démographique d’un autre site. Nous décrivons les sujets que le magazine écrit vraiment.",
    audienceItems: [
      { label: "Prévention et 40+", body: "Des lecteurs qui cherchent des habitudes calmes, pas du biohacking." },
      { label: "Sommeil et mouvement", body: "Des rubriques que l’accueil et le magazine répètent." },
      { label: "Nutrition et cosmétique", body: "Partenariat signalé seulement si le sujet tient — pas au cabinet." },
    ],
    digitalTitle: "Numérique seulement",
    digitalBody:
      "ViaLongeVita n’a pas d’édition papier, ni de vente en kiosque, ni de mensuel club. Les campagnes passent par le site, l’article et la newsletter.",
    formatsTitle: "Formats publicitaires",
    formatsLead:
      "Le tableau est le tarif d’entrée. Bannières plus larges et packs sont sur la grille. Autres formats sur demande.",
    formatCol: "Format",
    placeCol: "Emplacement",
    priceCol: "Prix liste",
    noteCol: "Note",
    formats: [
      { name: "Bannière native", place: "Accueil et article", note: "Rotation mensuelle, signalée" },
      { name: "Article sponsorisé", place: "Magazine grand public", note: "Une fois, toujours signalé" },
      { name: "Mention newsletter", place: "Brief hebdomadaire", note: "Par numéro" },
      { name: "Partenaire de rubrique", place: "Sommeil · Mouvement · Alimentation · Vieillissement · Prévention · Actus", note: "Un partenaire par rubrique / mois" },
    ],
    packagesTitle: "Packs combinés",
    packagesLead: "Starter, Clinical et Congress sont sur la grille. Enterprise et API au cas par cas.",
    cleanTitle: "Ce qui ne se vend pas ici",
    cleanBody:
      "La zone médecin, protokoly et l’apps restent sans AdSense ni affiliation. La publicité reste dans le magazine ViaLongeVita, clairement signalée.",
    contactTitle: "Commande",
    contactBody: "Indiquez la date, le format et le lien de la marque. Nous répondons avec le tarif et un créneau.",
    contactEmail: EMAIL,
    contactForm: "Envoyer une demande",
    rateCard: "Ouvrir la grille complète",
    perIssue: "/ numéro",
  },
  en: {
    letterEyebrow: "Note to partners",
    letterTitle: "A digital healthspan magazine — not a print run",
    letterBody: [
      "ViaLongeVita is a standalone healthspan magazine on vialongevita.com — sleep, movement, food, prevention and healthy ageing. Readers come for calm writing without miracle claims.",
      "We only sell formats the issue actually carries: native banner, labelled sponsored article, newsletter mention and one desk partnership per rubric. Protocols and the reader market stay free of invasive ads.",
      "We do not invent unique users or reprint another title’s kit. Prices below are list rates; orders go through the form or info@vialongevita.com.",
    ],
    audienceTitle: "Who the pieces meet",
    audienceLead:
      "We are not selling another site’s demographic table. We describe the desks ViaLongeVita actually writes.",
    audienceItems: [
      { label: "Prevention and 40+", body: "Readers looking for calm habits, not biohacking." },
      { label: "Sleep and movement", body: "Desks the issue and magazine home keep repeating." },
      { label: "Food and ageing", body: "Labelled partnership only where the topic fits healthspan." },
    ],
    digitalTitle: "Digital only",
    digitalBody:
      "ViaLongeVita has no print edition or newsstand sale. Campaigns run on the magazine site, in articles, on desks and in the newsletter.",
    formatsTitle: "Ad formats",
    formatsLead:
      "The table is the ViaLongeVita starter rate card. Wider banners and packs sit on the full list. Other sizes on request.",
    formatCol: "Format",
    placeCol: "Placement",
    priceCol: "List price",
    noteCol: "Note",
    formats: [
      { name: "Native banner", place: "Issue and article", note: "Monthly rotation, labelled" },
      { name: "Sponsored article", place: "ViaLongeVita magazine", note: "Once, always labelled as a partner piece" },
      { name: "Newsletter mention", place: "Weekly brief", note: "Per issue" },
      { name: "Desk partnership", place: "Sleep · Movement · Food · Ageing · Prevention · News", note: "One partner per desk / month" },
    ],
    packagesTitle: "Combined packages",
    packagesLead: "Starter, Healthspan and Desk packs are on the rate card. Longer desk partnerships are quoted case by case.",
    cleanTitle: "What is not for sale here",
    cleanBody:
      "ViaLongeVita does not sell hidden recommendations inside protocols or miracle supplements. Advertising is always labelled and stays on magazine surfaces.",
    contactTitle: "Book a campaign",
    contactBody: "Send a date, format, optional desk and brand link. We reply with the rate and an open slot.",
    contactEmail: EMAIL,
    contactForm: "Send a request",
    rateCard: "Open the full rate card",
    perIssue: "/ issue",
  },
  it: {
    letterEyebrow: "Nota ai partner",
    letterTitle: "Magazine digitale healthspan — non una tiratura cartacea",
    letterBody: [
      "ViaLongeVita esce su vialongevita.com. I lettori arrivano per testi chiari su sonno, movimento, cibo e prevenzione — senza promesse miracolose.",
      "Vendiamo solo formati che il sito gestisce davvero: banner nativo, articolo partner segnalato, menzione newsletter e hub cosmetico. Le zone medici e studenti restano senza ads.",
      "Qui non inventiamo unici e non ricopiamo il kit di un altro titolo. I prezzi sotto sono listino; l’ordine passa dal modulo.",
    ],
    audienceTitle: "Chi incontra i testi",
    audienceLead:
      "Non vendiamo la tabella demografica di un altro sito. Descriviamo i temi che il magazine scrive davvero.",
    audienceItems: [
      { label: "Prevenzione e over 40", body: "Lettori che cercano abitudini calme, non biohacking." },
      { label: "Sonno e movimento", body: "Rubriche che home e magazine ripetono." },
      { label: "Nutrizione e cosmesi", body: "Partnership segnalata solo dove il tema regge — non in ambulatorio." },
    ],
    digitalTitle: "Solo digitale",
    digitalBody:
      "ViaLongeVita non ha edizione cartacea, edicola o mensile club. Le campagne passano dal sito, dall’articolo e dalla newsletter.",
    formatsTitle: "Formati pubblicitari",
    formatsLead:
      "La tabella è il listino d’ingresso. Banner più ampi e pacchetti sono sul listino. Altri formati su richiesta.",
    formatCol: "Formato",
    placeCol: "Posizione",
    priceCol: "Prezzo listino",
    noteCol: "Nota",
    formats: [
      { name: "Banner nativo", place: "Home e articolo", note: "Rotazione mensile, segnalato" },
      { name: "Articolo sponsorizzato", place: "Magazine pubblico", note: "Una volta, sempre segnalato" },
      { name: "Menzione newsletter", place: "Brief settimanale", note: "Per numero" },
      { name: "Partner di rubrica", place: "Sonno · Movimento · Cibo · Invecchiamento · Prevenzione · News", note: "Un partner per rubrica / mese" },
    ],
    packagesTitle: "Pacchetti combinati",
    packagesLead: "Starter, Clinical e Congress sono sul listino. Enterprise e API su preventivo.",
    cleanTitle: "Cosa non si vende qui",
    cleanBody:
      "La zona medici, protokoly e l’apps restano senza AdSense né affiliate. La pubblicità sta sul magazine ViaLongeVita, segnalata.",
    contactTitle: "Prenota una campagna",
    contactBody: "Invia data, formato e link del brand. Rispondiamo con tariffa e slot libero.",
    contactEmail: EMAIL,
    contactForm: "Invia richiesta",
    rateCard: "Apri il listino completo",
    perIssue: "/ numero",
  },
  es: {
    letterEyebrow: "Nota a los socios",
    letterTitle: "Revista digital de healthspan — sin tirada impresa",
    letterBody: [
      "ViaLongeVita se publica en vialongevita.com. Los lectores vienen por textos claros sobre sueño, movimiento, comida y prevención — sin promesas milagro.",
      "Solo vendemos formatos que el sitio realmente sirve: banner nativo, artículo socio señalado, mención en newsletter y hub cosmético. Las zonas médica y estudiantil siguen sin anuncios.",
      "Aquí no inventamos uniques ni copiamos el kit de otro título. Los precios de abajo son de lista; el pedido va por el formulario.",
    ],
    audienceTitle: "A quién llegan los textos",
    audienceLead:
      "No vendemos la tabla demográfica de otro sitio. Describimos los temas que la revista escribe de verdad.",
    audienceItems: [
      { label: "Prevención y +40", body: "Lectores que buscan hábitos calmos, no biohacking." },
      { label: "Sueño y movimiento", body: "Rúbricas que la portada y la revista repiten." },
      { label: "Nutrición y cosmética", body: "Alianza señalada solo si el tema encaja — no en consulta." },
    ],
    digitalTitle: "Solo digital",
    digitalBody:
      "ViaLongeVita no tiene edición impresa, quiosco ni mensual de club. Las campañas van en el sitio, el artículo y el boletín.",
    formatsTitle: "Formatos publicitarios",
    formatsLead:
      "La tabla es la tarifa de entrada. Banners más amplios y packs están en la lista. Otros tamaños bajo pedido.",
    formatCol: "Formato",
    placeCol: "Ubicación",
    priceCol: "Precio de lista",
    noteCol: "Nota",
    formats: [
      { name: "Banner nativo", place: "Portada y artículo", note: "Rotación mensual, señalado" },
      { name: "Artículo patrocinado", place: "Revista pública", note: "Una vez, siempre señalado" },
      { name: "Mención newsletter", place: "Brief semanal", note: "Por número" },
      { name: "Hub cosmético", place: "/vialongevita", note: "Presencia mensual, señalada" },
    ],
    packagesTitle: "Paquetes combinados",
    packagesLead: "Starter, Clinical y Congress están en la lista. Enterprise y API bajo presupuesto.",
    cleanTitle: "Lo que no se vende aquí",
    cleanBody:
      "La zona médica, protokoly y la apps siguen sin AdSense ni afiliados. La publicidad está en ViaLongeVita, claramente señalada.",
    contactTitle: "Reservar una campaña",
    contactBody: "Envíe fecha, formato y enlace de la marca. Respondemos con tarifa y hueco libre.",
    contactEmail: EMAIL,
    contactForm: "Enviar solicitud",
    rateCard: "Abrir la lista completa",
    perIssue: "/ número",
  },
  "pt-BR": {
    letterEyebrow: "Nota aos parceiros",
    letterTitle: "Revista digital de healthspan — sem tiragem impressa",
    letterBody: [
      "ViaLongeVita sai em vialongevita.com. Os leitores vêm por textos claros sobre sono, movimento, comida e prevenção — sem promessa milagre.",
      "Vendemos só formatos que o site realmente serve: banner nativo, artigo parceiro sinalizado, menção na newsletter e hub de cosmética. As zonas médica e estudantil ficam sem anúncios.",
      "Não inventamos uniques aqui e não copiamos o kit de outro título. Os preços abaixo são de lista; o pedido passa pelo formulário.",
    ],
    audienceTitle: "Quem os textos encontram",
    audienceLead:
      "Não vendemos a tabela demográfica de outro site. Descrevemos os temas que a revista escreve de fato.",
    audienceItems: [
      { label: "Prevenção e 40+", body: "Leitores que buscam hábitos calmos, não biohacking." },
      { label: "Sono e movimento", body: "Rubricas que a capa e a revista repetem." },
      { label: "Nutrição e cosmética", body: "Parceria sinalizada só onde o tema cabe — não no consultório." },
    ],
    digitalTitle: "Só digital",
    digitalBody:
      "ViaLongeVita não tem edição impressa, banca nem mensal de clube. As campanhas correm no site, no artigo e na newsletter.",
    formatsTitle: "Formatos publicitários",
    formatsLead:
      "A tabela é a tarifa de entrada. Banners mais largos e pacotes estão na lista. Outros tamanhos sob consulta.",
    formatCol: "Formato",
    placeCol: "Posição",
    priceCol: "Preço de lista",
    noteCol: "Nota",
    formats: [
      { name: "Banner nativo", place: "Home e artigo", note: "Rotação mensal, sinalizado" },
      { name: "Artigo patrocinado", place: "Revista pública", note: "Uma vez, sempre sinalizado" },
      { name: "Menção na newsletter", place: "Brief semanal", note: "Por edição" },
      { name: "Hub de cosmética", place: "/vialongevita", note: "Presença mensal, sinalizada" },
    ],
    packagesTitle: "Pacotes combinados",
    packagesLead: "Starter, Clinical e Congress estão na lista. Enterprise e API sob orçamento.",
    cleanTitle: "O que não se vende aqui",
    cleanBody:
      "A zona médica, protokoly e a apps ficam sem AdSense nem afiliados. A publicidade fica na ViaLongeVita, claramente sinalizada.",
    contactTitle: "Reservar uma campanha",
    contactBody: "Envie data, formato e link da marca. Respondemos com tarifa e horário livre.",
    contactEmail: EMAIL,
    contactForm: "Enviar pedido",
    rateCard: "Abrir a lista completa",
    perIssue: "/ edição",
  },
};

export function getMediaKitCopy(locale?: string | null): MediaKitCopy {
  return localizeListedCzkIn(COPY[chromePack(locale)], locale);
}
