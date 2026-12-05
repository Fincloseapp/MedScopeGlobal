import Link from "next/link";
import { MAGAZINE } from "@/lib/brand/magazine";
import { magazineIssueCopy } from "@/lib/brand/magazine-site";
import { editorialAnnualCharge, editorialMonthlyBannerPrice } from "@/lib/editorial/pricing";
import { localizePublicHref } from "@/lib/i18n/nav-copy";

/**
 * Magazine subscribe CTAs must hit vialongevita-pay `/api/vlv/checkout`.
 * V27CheckoutButton → `/api/v27/checkout` goes through OpenNext (Error 1102 on
 * Workers Free) and grants MedScope access metadata, not ViaLongeVita KV.
 */
function vlvCheckoutHref(locale: "cs" | "en", interval: "month" | "year", returnPath?: string) {
  const next = returnPath && returnPath.startsWith("/") ? returnPath : `/${locale}/predplatne`;
  const params = new URLSearchParams({
    locale,
    interval,
    next,
  });
  return `/api/vlv/checkout?${params.toString()}`;
}

function annualBannerPrice(locale?: string | null, region?: string | null): string {
  return editorialAnnualCharge(locale, region).formatted;
}

export function MagazinePublicSubscribe({
  locale,
  region,
  returnPath,
}: {
  locale: string;
  region?: string | null;
  returnPath?: string;
}) {
  const copy = magazineIssueCopy(locale);
  const month = editorialMonthlyBannerPrice(locale, region);
  const year = annualBannerPrice(locale, region);
  const href = (path: string) => localizePublicHref(path, locale);
  const rules = copy.rules.map((line: string) => line.replace("{month}", month).replace("{year}", year));
  const cs = !locale || locale === "cs" || locale.startsWith("cs");
  const magLocale = cs ? "cs" : "en";

  return (
    <div className="vlv-issue">
      <header className="vlv-mast">
        <p className="vlv-kicker">{MAGAZINE.name}</p>
        <h1 className="vlv-brand">{copy.subscribeTitle}</h1>
        <p className="vlv-salon-lead">{copy.subscribeLead}</p>
      </header>
      <section className="vlv-sub">
        <p className="vlv-price">
          <strong>{month}</strong>
          <span>{cs ? "měsíčně" : "a month"}</span>
        </p>
        <p className="vlv-price-year">
          {cs ? "nebo" : "or"} {year} {cs ? "ročně" : "a year"}
        </p>
        <ul>
          {rules.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
        <div className="vlv-sub-actions">
          <a
            className="inline-flex h-10 w-full items-center justify-center bg-[#005B96] px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-[#004a7a]"
            href={vlvCheckoutHref(magLocale, "year", returnPath)}
          >
            {year} / {cs ? "rok" : "year"}
          </a>
          <a
            className="inline-flex h-10 w-full items-center justify-center border border-[#1c140c] bg-transparent px-4 py-2 text-sm font-medium text-[#1c140c] hover:bg-[#1c140c]/5"
            href={vlvCheckoutHref(magLocale, "month", returnPath)}
          >
            {month} / {cs ? "měsíc" : "month"}
          </a>
        </div>
        <p className="vlv-fine">
          <Link href={href("/terms")}>{copy.termsCta}</Link>
        </p>
      </section>
    </div>
  );
}
