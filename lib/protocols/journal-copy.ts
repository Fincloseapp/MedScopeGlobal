import { magazineLang, type MagazineLang } from "@/lib/protocols/locale";
import type { MedalTier } from "@/lib/protocols/journal";

export type JournalCopy = {
  kicker: string;
  title: string;
  lead: string;
  day: string;
  week: string;
  month: string;
  download: string;
  share: string;
  shared: string;
  save: string;
  saved: string;
  check: string;
  empty: string;
  done: string;
  partial: string;
  missed: string;
  count: string;
  exercises: string;
  diary: string;
  boardTitle: string;
  boardLead: string;
  boardName: string;
  boardSave: string;
  boardEmpty: string;
  boardLocal: string;
  boardYou: string;
  days: string;
  note: string;
  streak: string;
  ctaPlan: string;
  ctaShare: string;
  appKicker: string;
  appTitle: string;
  appLead: string;
  appCta: string;
  appHint: string;
  appIos: string;
  appAndroid: string;
  appInstalled: string;
  appSite: string;
  medal: Record<MedalTier, string>;
};

const CS: JournalCopy = {
  kicker: "Jeden deník",
  title: "ViaLongeVita Flow",
  lead: "Pohyb, medaile a přehled na jednom místě. Hotový cvik stačí zaškrtnout — Flow si to zapamatuje samo.",
  note: "Medaile je za uložené cviky. Den bez záznamu nevadí. Vše běží v ViaLongeVita Flow na vialongevita.com.",
  streak: "{n} dní po sobě",
  ctaPlan: "K plánu",
  ctaShare: "Poslat",
  appKicker: "Aplikace",
  appTitle: "Stáhnout ViaLongeVita",
  appLead: "Flow na ploše telefonu — jeden deník, stejný plán, bez dalšího párování.",
  appCta: "Stáhnout aplikaci ViaLongeVita",
  appHint: "V Chromu nebo Edge: Nainstalovat aplikaci / Přidat na plochu. Deník běží na vialongevita.com.",
  appIos: "Na iPhonu/iPadu: Sdílet → Přidat na plochu. Otevře se ViaLongeVita Flow.",
  appAndroid: "V Chromu: menu ⋮ → Nainstalovat aplikaci / Přidat na plochu.",
  appInstalled: "ViaLongeVita Flow je na ploše. Otevřete ji jako aplikaci.",
  appSite: "vialongevita.com",
  day: "Den",
  week: "Týden",
  month: "Měsíc",
  download: "Stáhnout",
  share: "Poslat",
  shared: "Text je zkopírovaný. Můžete ho poslat.",
  save: "Uložit den",
  saved: "Uloženo",
  check: "Hotovo",
  empty: "Zaškrtněte cvik v plánu. Flow se doplní samo.",
  done: "Hotovo",
  partial: "Část hotová",
  missed: "Bez záznamu",
  count: "{done} z {total}",
  exercises: "Cviky",
  diary: "Uložené dny",
  boardTitle: "Žebříček",
  boardLead: "Jen přezdívka a počet dní. Váha ani zdravotní údaje sem nepatří.",
  boardName: "Přezdívka",
  boardSave: "Uložit přezdívku",
  boardEmpty: "Zatím tu nikdo další není.",
  boardLocal: "Vaše dny jsou v tomto prohlížeči.",
  boardYou: "Vy",
  days: "dní",
  medal: {
    none: "Zatím bez medaile",
    bronze: "Bronzová medaile",
    silver: "Stříbrná medaile",
    gold: "Zlatá medaile",
    diamond: "Diamantový pohár",
  },
};

const EN: JournalCopy = {
  ...CS,
  kicker: "One journal",
  title: "ViaLongeVita Flow",
  lead: "Movement, medals and the overview in one place. Tick a finished exercise — Flow remembers it for you.",
  note: "The medal follows saved exercises. A day with no entry is fine. Everything lives in ViaLongeVita Flow at vialongevita.com.",
  streak: "{n} days in a row",
  ctaPlan: "To the plan",
  ctaShare: "Send",
  appKicker: "App",
  appTitle: "Download ViaLongeVita",
  appLead: "Flow on your home screen — one journal, the same plan, no extra pairing.",
  appCta: "Download the ViaLongeVita app",
  appHint: "In Chrome or Edge: Install app / Add to Home screen. The journal lives at vialongevita.com.",
  appIos: "On iPhone/iPad: Share → Add to Home Screen. That opens ViaLongeVita Flow.",
  appAndroid: "In Chrome: menu ⋮ → Install app / Add to Home screen.",
  appInstalled: "ViaLongeVita Flow is on your home screen. Open it like an app.",
  appSite: "vialongevita.com",
  day: "Day",
  week: "Week",
  month: "Month",
  download: "Download",
  share: "Send",
  shared: "The text is copied. You can send it.",
  save: "Save the day",
  saved: "Saved",
  check: "Done",
  empty: "Tick an exercise in the plan. Flow fills itself in.",
  done: "Done",
  partial: "Partly done",
  missed: "No entry",
  count: "{done} of {total}",
  exercises: "Exercises",
  diary: "Saved days",
  boardTitle: "Leaderboard",
  boardLead: "A nickname and the number of days. Weight and health details stay out.",
  boardName: "Nickname",
  boardSave: "Save nickname",
  boardEmpty: "No one else is here yet.",
  boardLocal: "Your days are in this browser.",
  boardYou: "You",
  days: "days",
  medal: {
    none: "No medal yet",
    bronze: "Bronze medal",
    silver: "Silver medal",
    gold: "Gold medal",
    diamond: "Diamond cup",
  },
};

const DE: JournalCopy = {
  ...EN,
  kicker: "Ein Tagebuch",
  title: "ViaLongeVita Flow",
  lead: "Bewegung, Medaillen und Übersicht an einem Ort. Erledigte Übung abhaken — Flow merkt sie sich.",
  note: "Die Medaille gilt für gespeicherte Übungen. Ein Tag ohne Eintrag ist in Ordnung. Alles läuft in ViaLongeVita Flow auf vialongevita.com.",
  streak: "{n} Tage nacheinander",
  ctaPlan: "Zum Plan",
  ctaShare: "Senden",
  appKicker: "App",
  appTitle: "ViaLongeVita herunterladen",
  appLead: "Flow auf dem Homescreen — ein Tagebuch, derselbe Plan, kein Extra-Paar.",
  appCta: "ViaLongeVita-App herunterladen",
  appHint: "In Chrome oder Edge lässt sich die App auf dem Homescreen speichern. Das Offline-Tagebuch liegt auf vialongevita.com.",
  appIos: "Am iPhone/iPad: Teilen → Zum Home-Bildschirm. Das öffnet ViaLongeVita Flow.",
  appAndroid: "In Chrome: Menü ⋮ → App installieren / Zum Startbildschirm.",
  appInstalled: "ViaLongeVita Flow ist auf dem Homescreen. Öffnen Sie sie wie eine App.",
  appSite: "vialongevita.com",
  day: "Tag",
  week: "Woche",
  month: "Monat",
  download: "Laden",
  share: "Senden",
  shared: "Der Text ist kopiert.",
  save: "Tag speichern",
  saved: "Gespeichert",
  check: "Fertig",
  empty: "Kreuzen Sie eine Übung im Plan an. Flow füllt sich von selbst.",
  done: "Fertig",
  partial: "Zum Teil fertig",
  missed: "Kein Eintrag",
  count: "{done} von {total}",
  boardTitle: "Rangliste",
  boardLead: "Nur Spitzname und Anzahl der Tage. Gewicht und Gesundheitsdaten bleiben draußen.",
  boardName: "Spitzname",
  boardSave: "Spitzname speichern",
  boardYou: "Sie",
  days: "Tage",
  boardEmpty: "Noch niemand sonst.",
  boardLocal: "Ihre Tage sind in diesem Browser.",
  medal: {
    none: "Noch keine Medaille",
    bronze: "Bronzemedaille",
    silver: "Silbermedaille",
    gold: "Goldmedaille",
    diamond: "Diamantpokal",
  },
};

const SK: JournalCopy = {
  ...CS,
  kicker: "Jeden denník",
  title: "ViaLongeVita Flow",
  lead: "Pohyb, medaily a prehľad na jednom mieste. Hotový cvik stačí zaškrtnúť — Flow si to zapamätá samo.",
  note: "Medaila je za uložené cviky. Deň bez záznamu nevadí. Všetko beží vo ViaLongeVita Flow na vialongevita.com.",
  streak: "{n} dní po sebe",
  ctaPlan: "K plánu",
  ctaShare: "Poslať",
  appKicker: "Aplikácia",
  appTitle: "Stiahnuť ViaLongeVita",
  appLead: "Flow na ploche telefónu — jeden denník, rovnaký plán, bez ďalšieho párovania.",
  appCta: "Stiahnuť aplikáciu ViaLongeVita",
  appHint: "V Chromu alebo Edge sa aplikácia pridá na plochu. Offline denník beží na vialongevita.com.",
  appIos: "Na iPhone/iPade: Zdieľať → Pridať na plochu. Otvorí sa ViaLongeVita Flow.",
  appAndroid: "V Chromu: menu ⋮ → Nainštalovať aplikáciu / Pridať na plochu.",
  appInstalled: "ViaLongeVita Flow je na ploche. Otvorte ju ako aplikáciu.",
  appSite: "vialongevita.com",
  day: "Deň",
  week: "Týždeň",
  month: "Mesiac",
  download: "Stiahnuť",
  share: "Poslať",
  shared: "Text je skopírovaný.",
  save: "Uložiť deň",
  saved: "Uložené",
  check: "Hotovo",
  empty: "Zaškrtnite cvik v pláne. Flow sa doplní samo.",
  done: "Hotovo",
  partial: "Časť hotová",
  missed: "Bez záznamu",
  boardTitle: "Rebríček",
  boardLead: "Len prezývka a počet dní. Hmotnosť ani zdravotné údaje sem nepatria.",
  boardName: "Prezývka",
  boardSave: "Uložiť prezývku",
  boardYou: "Vy",
  days: "dní",
  boardEmpty: "Zatiaľ tu nikto ďalší nie je.",
  boardLocal: "Vaše dni sú v tomto prehliadači.",
  medal: {
    none: "Zatiaľ bez medaily",
    bronze: "Bronzová medaila",
    silver: "Strieborná medaila",
    gold: "Zlatá medaila",
    diamond: "Diamantový pohár",
  },
};

const PACKS: Record<MagazineLang, JournalCopy> = { cs: CS, en: EN, de: DE, sk: SK };

export function journalCopy(locale?: string | null): JournalCopy {
  return PACKS[magazineLang(locale)];
}
