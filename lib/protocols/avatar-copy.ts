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
  title: "Váš protokolový kouč",
  lead: "Vyberte pohlaví plánu. U cviků uvidíte jasné fotosekvence 1–4, ne kreslené figurky.",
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
  moveHint: "Kroky 1–4: sledujte postavení nohou, kolen a trupu na velkých panelech.",
  walkHint: "Kroky 1–4 chůze: střídavé nohy a paže, od paty ke špičce.",
  bikeHint: "Kolo: plynulé šlapání v sedě, ruce na řídítkách.",
};

const EN: AvatarCopy = {
  kicker: "Your coach",
  title: "Your protocol coach",
  lead: "Choose the plan gender. Exercises use clear photo sequences (1–4), not stick figures.",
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
  moveHint: "Steps 1–4: watch feet, knees, and torso on the large panels.",
  walkHint: "Steps 1–4 walking: alternating legs and arms, heel to toe.",
  bikeHint: "Bike: smooth seated pedaling, hands on the bars.",
};

const DE: AvatarCopy = {
  ...EN,
  kicker: "Ihr Coach",
  title: "Ihr Protokoll-Coach",
  lead: "Wählen Sie das Plan-Geschlecht. Übungen nutzen klare Foto-Sequenzen (1–4), keine Strichfiguren.",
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
  moveHint: "Schritte 1–4: Füße, Knie und Rumpf auf den großen Panels beachten.",
  walkHint: "Schritte 1–4 Gehen: wechselnde Beine und Arme, von der Ferse zur Zehe.",
  bikeHint: "Rad: ruhiges Treten im Sitzen, Hände am Lenker.",
};

const SK: AvatarCopy = {
  ...CS,
  kicker: "Váš kouč",
  title: "Váš protokolový kouč",
  lead: "Vyberte pohlavie plánu. Pri cvikoch uvidíte jasné fotosekvencie 1–4, nie kreslené figurky.",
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
  moveHint: "Kroky 1–4: sledujte postavenie nôh, kolien a trupu na veľkých paneloch.",
  walkHint: "Kroky 1–4 chôdze: striedavé nohy a ruky, od päty k špičke.",
  bikeHint: "Bicykel: plynulé šliapanie v sede, ruky na riadidlách.",
};

const PACKS: Record<MagazineLang, AvatarCopy> = { cs: CS, en: EN, de: DE, sk: SK };

export function avatarCopy(locale?: string | null): AvatarCopy {
  return PACKS[magazineLang(locale)];
}
