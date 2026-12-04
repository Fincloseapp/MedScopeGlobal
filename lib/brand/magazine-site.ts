/**
 * ViaLongeVita magazine surface helpers (vialongevita.com).
 * Kept separate from MagAZINE OpenNext branding so PWA/install and
 * subscribe shells stay pinned to the live VLV origin.
 */

export const MAGAZINE_ORIGIN = "https://vialongevita.com";

export type MagazineIssueCopy = {
  subscribeTitle: string;
  subscribeLead: string;
  /** Placeholders: `{month}`, `{year}` (banner-formatted prices). */
  rules: string[];
  termsCta: string;
};

const CS: MagazineIssueCopy = {
  subscribeTitle: "Předplatné Redakce",
  subscribeLead:
    "Začátek každého článku (asi 25 %) je zdarma. Celé čtení otevře předplatné na vašem e-mailu (max. 2 zařízení), nebo jeden článek.",
  rules: [
    "Redakce {month} měsíčně, nebo {year} ročně se dvěma měsíci v ceně.",
    "Platba kartou přes Stripe. Po zaplacení nastavíte heslo k e-mailu z pokladny.",
    "Zrušení kdykoli v e-mailu od Stripe — bez výpovědní lhůty.",
  ],
  termsCta: "Obchodní podmínky",
};

const EN: MagazineIssueCopy = {
  subscribeTitle: "Editorial subscription",
  subscribeLead:
    "About 25 % of each story is free. Full reading opens with a subscription on your e-mail (max 2 devices), or one article.",
  rules: [
    "Editorial is {month} a month, or {year} a year with two months included.",
    "Paid by card via Stripe. After payment you set a password for the checkout e-mail.",
    "Cancel anytime from the Stripe e-mail — no notice period.",
  ],
  termsCta: "Terms of use",
};

export function magazineIssueCopy(locale?: string | null): MagazineIssueCopy {
  const raw = (locale ?? "cs").toLowerCase();
  if (!raw || raw === "cs" || raw.startsWith("cs")) return CS;
  return EN;
}
