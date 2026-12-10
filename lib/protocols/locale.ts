import { detectLocaleFromAcceptLanguage } from "@/lib/i18n/detect-locale";

export type MagazineLang = "cs" | "en" | "de" | "sk";

export function magazineLang(locale: string | null | undefined): MagazineLang {
  const base = (locale ?? "cs").toLowerCase().split("-")[0];
  if (base === "cs" || base === "de" || base === "sk") return base;
  return "en";
}

/**
 * Magazine host only. The reader's Accept-Language chooses the edition.
 * Czech, German and Slovak stay themselves. Every other language is English.
 * With no language header, Czechia falls back to Czech and the rest to English.
 */
export function magazineLocaleForEntry(
  acceptLanguage: string | null | undefined,
  countryCode?: string | null
): MagazineLang {
  const country = (countryCode ?? "").trim().toUpperCase();
  const header = acceptLanguage?.trim() ?? "";
  if (!header) return country === "CZ" ? "cs" : "en";

  const detected = detectLocaleFromAcceptLanguage(header);
  const base = detected.toLowerCase().split("-")[0];
  if (base === "cs" || base === "de" || base === "sk") return base;
  return "en";
}
