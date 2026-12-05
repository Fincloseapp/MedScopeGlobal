import { magazineLang, type MagazineLang } from "@/lib/protocols/locale";

export type AvatarCopy = {
  kicker: string;
  title: string;
  lead: string;
  gender: string;
  female: string;
  male: string;
  skin: string;
  hair: string;
  outfit: string;
  save: string;
  edit: string;
  skins: Record<string, string>;
  hairs: Record<string, string>;
  outfits: Record<string, string>;
  moveHint: string;
  /** Continuous walk — never A→B slide framing. */
  walkHint: string;
  /** Continuous bike pedaling — never A→B slide framing. */
  bikeHint: string;
};

const CS: AvatarCopy = {
  kicker: "Váš kouč",
  title: "Jak vypadáte ve Flow",
  lead: "Vyberte postavu a barvy — cviky se hned ukážou na vaší figurce, ať je pohyb jasný.",
  gender: "Postava",
  female: "Žena",
  male: "Muž",
  skin: "Pleť",
  hair: "Vlasy",
  outfit: "Oblečení",
  save: "Uložit a cvičit",
  edit: "Upravit vzhled",
  skins: { porcelain: "Světlá", warm: "Teplá", tan: "Opálená", deep: "Tmavá" },
  hairs: { blonde: "Blond", brown: "Hnědá", black: "Černá", auburn: "Zrzavá", silver: "Šedá" },
  outfits: { cream: "Krémová", sage: "Šalvěj", terracotta: "Terakota", slate: "Břidlice" },
  moveHint: "A → B: plynulá animace techniky — sledujte postavení nohou a trupu.",
  walkHint: "Plynulá chůze na místě — střídavé nohy a paže, ne skluz.",
  bikeHint: "Plynulé šlapání v sedě — kruhové nohy, ruce na řídítkách.",
};

const EN: AvatarCopy = {
  kicker: "Your coach",
  title: "Your Flow look",
  lead: "Pick a figure and colours — each move plays on your person so the exercise is obvious.",
  gender: "Figure",
  female: "Woman",
  male: "Man",
  skin: "Skin",
  hair: "Hair",
  outfit: "Outfit",
  save: "Save and train",
  edit: "Edit look",
  skins: { porcelain: "Fair", warm: "Warm", tan: "Tan", deep: "Deep" },
  hairs: { blonde: "Blonde", brown: "Brown", black: "Black", auburn: "Auburn", silver: "Silver" },
  outfits: { cream: "Cream", sage: "Sage", terracotta: "Terracotta", slate: "Slate" },
  moveHint: "A → B: smooth technique loop — watch foot plant and torso line.",
  walkHint: "Continuous in-place walk — alternating legs and arms, not a slide.",
  bikeHint: "Continuous seated pedaling — circular feet, hands on the bars.",
};

const DE: AvatarCopy = {
  ...EN,
  kicker: "Ihr Coach",
  title: "Ihr Flow-Look",
  lead: "Figur und Farben wählen — jede Übung läuft auf Ihrer Figur, damit die Bewegung klar ist.",
  gender: "Figur",
  female: "Frau",
  male: "Mann",
  skin: "Haut",
  hair: "Haare",
  outfit: "Outfit",
  save: "Speichern und trainieren",
  edit: "Look ändern",
  skins: { porcelain: "Hell", warm: "Warm", tan: "Gebräunt", deep: "Dunkel" },
  hairs: { blonde: "Blond", brown: "Braun", black: "Schwarz", auburn: "Rotbraun", silver: "Grau" },
  outfits: { cream: "Creme", sage: "Salbei", terracotta: "Terrakotta", slate: "Schiefer" },
  moveHint: "A → B: flüssige Technikschleife — Füße und Rumpf im Blick behalten.",
  walkHint: "Durchgehendes Gehen auf der Stelle — wechselnde Beine und Arme, kein Gleiten.",
  bikeHint: "Durchgehendes Treten im Sitzen — kreisende Füße, Hände am Lenker.",
};

const SK: AvatarCopy = {
  ...CS,
  kicker: "Váš kouč",
  title: "Ako vyzeráte vo Flow",
  lead: "Vyberte postavu a farby — cviky sa hneď ukážu na vašej figurke, aby bol pohyb jasný.",
  gender: "Postava",
  female: "Žena",
  male: "Muž",
  skin: "Pleť",
  hair: "Vlasy",
  outfit: "Oblečenie",
  save: "Uložiť a cvičiť",
  edit: "Upraviť vzhľad",
  skins: { porcelain: "Svetlá", warm: "Teplá", tan: "Opálená", deep: "Tmavá" },
  hairs: { blonde: "Blond", brown: "Hnedá", black: "Čierna", auburn: "Hrdzavá", silver: "Sivá" },
  outfits: { cream: "Krémová", sage: "Šalvia", terracotta: "Terakota", slate: "Bridlica" },
  moveHint: "A → B: plynulá animácia techniky — sledujte postavenie nôh a trupu.",
  walkHint: "Plynulá chôdza na mieste — striedavé nohy a ruky, nie šmyk.",
  bikeHint: "Plynulé šliapanie v sede — kruhové nohy, ruky na riadidlách.",
};

const PACKS: Record<MagazineLang, AvatarCopy> = { cs: CS, en: EN, de: DE, sk: SK };

export function avatarCopy(locale?: string | null): AvatarCopy {
  return PACKS[magazineLang(locale)];
}
