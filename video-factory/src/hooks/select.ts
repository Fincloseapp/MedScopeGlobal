import type { BrandConfig, HookCard } from "../types";
import { BURNORWISH_EN } from "./bank-burnorwish";
import { VIALONGEVITA_EN } from "./bank-vialongevita";

const BANKS: Record<string, Record<string, HookCard[]>> = {
  burnorwish: { en: BURNORWISH_EN },
  vialongevita: { en: VIALONGEVITA_EN },
};

export function offlineBank(brandId: string, lang: string): HookCard[] {
  const bank = BANKS[brandId];
  if (!bank) return [];
  return bank[lang] ?? bank.en ?? [];
}

export function genericHooks(brand: BrandConfig): HookCard[] {
  const lines = [
    `What ${brand.name} will not fit in a caption.`,
    `The part of ${brand.domain} people scroll past.`,
    `A short visit to ${brand.domain} beats a long argument.`,
    `${brand.name} keeps the method off the thumbnail.`,
    `Open ${brand.domain} when the hook is not enough.`,
    `This is the door. ${brand.domain} is the room.`,
    `Save the curiosity. Spend it on ${brand.domain}.`,
    `The end card is the assignment.`,
  ];
  return lines.map((hook, index) => ({
    hook,
    tension: `${brand.name} is built for the reader who stays past the first line.`,
    payoff: brand.endCard,
    typed: hook,
    highlights: [brand.name.split(" ")[0] ?? brand.name],
    caption: `${hook} ${brand.domain}`,
    firstComment: `What would you open first on ${brand.domain}?`,
    hashtags: [`#${brand.id}`, "#protocol", index % 2 === 0 ? "#readmore" : "#longform"],
    mode: index % 2 === 0 ? "confession" : "wish",
  }));
}

export function resolveOfflineHooks(brand: BrandConfig, lang: string): { hooks: HookCard[]; source: string } {
  const embedded = brand.hooks.filter((hook) => !hook.lang || hook.lang === lang);
  if (embedded.length >= 30) return { hooks: embedded, source: "brand-json" };
  const bank = offlineBank(brand.id, lang);
  if (bank.length > 0) {
    const usedLang = BANKS[brand.id]?.[lang] ? lang : "en";
    return { hooks: bank, source: usedLang === lang ? `offline:${lang}` : `offline:${usedLang}-fallback` };
  }
  if (embedded.length > 0) return { hooks: embedded, source: "brand-json" };
  return { hooks: genericHooks(brand), source: "generic" };
}

export function pickHooks(hooks: HookCard[], count: number, rng: () => number): HookCard[] {
  const pool = [...hooks];
  for (let index = pool.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(rng() * (index + 1));
    const current = pool[index];
    const other = pool[swap];
    if (current && other) {
      pool[index] = other;
      pool[swap] = current;
    }
  }
  const picked: HookCard[] = [];
  for (let index = 0; index < count; index += 1) {
    const card = pool[index % pool.length];
    if (card) picked.push(card);
  }
  return picked;
}
