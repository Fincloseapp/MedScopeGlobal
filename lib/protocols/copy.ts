import cs from "@/locales/cs.json";
import de from "@/locales/de.json";
import en from "@/locales/en.json";
import sk from "@/locales/sk.json";
import { magazineLang, type MagazineLang } from "@/lib/protocols/locale";

export type ProtocolCopy = typeof cs;

const PACKS: Record<MagazineLang, ProtocolCopy> = { cs, en, de, sk };

export function protocolCopy(locale: string | null | undefined): ProtocolCopy {
  return PACKS[magazineLang(locale)];
}

export function protocolExercise(
  locale: string | null | undefined,
  id: string
): { name: string; cue: string } {
  const exercises = protocolCopy(locale).exercises as Record<string, { name: string; cue: string }>;
  return exercises[id] ?? { name: id, cue: "" };
}
