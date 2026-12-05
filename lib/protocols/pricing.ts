/**
 * Geo-currency for ViaLongeVita movement protocols.
 * CZ → CZK, EU (including DE and SK) → EUR, everyone else → USD.
 */

export type ProtocolTierId = "pass24" | "pass7" | "protocol30" | "proAnnual";
export type ProtocolCurrency = "czk" | "eur" | "usd";

export type ProtocolPrice = {
  tier: ProtocolTierId;
  currency: ProtocolCurrency;
  /** Stripe minor units (haléře, cents). */
  unitAmount: number;
  formatted: string;
};

const EUR_COUNTRIES = new Set([
  "AT", "BE", "BG", "HR", "CY", "EE", "FI", "FR", "DE", "GR", "IE", "IT",
  "LV", "LT", "LU", "MT", "NL", "PT", "RO", "SK", "SI", "ES",
]);

const AMOUNTS: Record<ProtocolCurrency, Record<ProtocolTierId, number>> = {
  czk: { pass24: 2900, pass7: 6900, protocol30: 24900, proAnnual: 99000 },
  eur: { pass24: 190, pass7: 390, protocol30: 1290, proAnnual: 4900 },
  usd: { pass24: 199, pass7: 490, protocol30: 1490, proAnnual: 5900 },
};

const TIER_MS: Record<ProtocolTierId, number> = {
  pass24: 24 * 60 * 60 * 1000,
  pass7: 7 * 24 * 60 * 60 * 1000,
  protocol30: 30 * 24 * 60 * 60 * 1000,
  proAnnual: 365 * 24 * 60 * 60 * 1000,
};

export const PROTOCOL_TIERS: ProtocolTierId[] = ["pass24", "pass7", "protocol30", "proAnnual"];

export function isProtocolTier(value: string | null | undefined): value is ProtocolTierId {
  return value === "pass24" || value === "pass7" || value === "protocol30" || value === "proAnnual";
}

export function protocolTierDurationMs(tier: ProtocolTierId): number {
  return TIER_MS[tier];
}

export function protocolCurrencyFor(input: {
  locale?: string | null;
  country?: string | null;
}): ProtocolCurrency {
  const country = (input.country ?? "").trim().toUpperCase();
  const base = (input.locale ?? "").toLowerCase().split("-")[0];
  if (country === "CZ") return "czk";
  if (EUR_COUNTRIES.has(country)) return "eur";
  if (base === "de" || base === "sk") return "eur";
  if (base === "cs") return "czk";
  return "usd";
}

export function formatProtocolAmount(currency: ProtocolCurrency, unitAmount: number): string {
  if (currency === "czk") return `${Math.round(unitAmount / 100)} Kč`;
  const major = (unitAmount / 100).toFixed(2);
  if (currency === "eur") return `€${major}`;
  return `$${major}`;
}

export function protocolPrice(tier: ProtocolTierId, currency: ProtocolCurrency): ProtocolPrice {
  const unitAmount = AMOUNTS[currency][tier];
  return {
    tier,
    currency,
    unitAmount,
    formatted: formatProtocolAmount(currency, unitAmount),
  };
}

export function protocolPriceList(input: {
  locale?: string | null;
  country?: string | null;
}): ProtocolPrice[] {
  const currency = protocolCurrencyFor(input);
  return PROTOCOL_TIERS.map((tier) => protocolPrice(tier, currency));
}
