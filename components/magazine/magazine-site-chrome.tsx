import type { ReactNode } from "react";
import Link from "next/link";
import { MAGAZINE } from "@/lib/brand/magazine";
import {
  MAGAZINE_ORIGIN,
  MAGAZINE_TIKTOK_ACCOUNT_URL,
  MAGAZINE_TIKTOK_TAG_URL,
  magazineIssueCopy,
} from "@/lib/brand/magazine-site";
import { formatLegalEntityLine, getLegalEntity } from "@/lib/config/legal-entity";
import { localizePublicHref } from "@/lib/i18n/nav-copy";
import { protocolCopy } from "@/lib/protocols/copy";

/**
 * Hard <a> for magazine apex/home — Next soft-nav from ASSETS protokoly shells
 * hits OpenNext SSR and blanks with CF 1101 on Workers Free.
 */
function MagLink({
  href,
  className,
  children,
  ...rest
}: {
  href: string;
  className?: string;
  children: ReactNode;
  "aria-label"?: string;
}) {
  const pathOnly = href.split("?")[0] || "";
  // Static shells cannot answer Next RSC fetches. Soft <Link> from a shell
  // throws during hydration and the page stays blank / buttons do nothing.
  // Article soft-nav also drops magazine chrome / sticky header on Workers Free.
  const hard =
    pathOnly === "/" ||
    /\/vialongevita(\/(protokoly|salon|trziste))?\/?$/.test(pathOnly) ||
    /\/article\//.test(pathOnly) ||
    /\/search$/.test(pathOnly);
  if (hard) {
    return (
      <a href={href} className={className} {...rest}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={className} {...rest}>
      {children}
    </Link>
  );
}

export function MagazineWordmark({ locale }: { locale: string }) {
  const home = localizePublicHref("/vialongevita", locale);
  return (
    <MagLink href={home} className="vlv-wordmark" aria-label={MAGAZINE.name}>
      {/* eslint-disable-next-line @next/next/no-img-element -- magazine chrome mark must match live PWA lockup */}
      <img
        src={MAGAZINE.brandLockup}
        alt=""
        width={372}
        height={70}
        style={{ height: "2.6rem", width: "auto", display: "block" }}
      />
      <span className="sr-only">{MAGAZINE.name}</span>
    </MagLink>
  );
}

export function MagazineSubscribeLockup({ locale }: { locale: string }) {
  const copy = magazineIssueCopy(locale);
  const subscribe = localizePublicHref("/predplatne?z=vlv#public", locale);
  return (
    <div className="vlv-join-band">
      <MagazineWordmark locale={locale} />
      <div>
        <p>{copy.subscribeHook}</p>
        <Link href={subscribe} className="vlv-join-cta">
          {copy.subscribeCta}
        </Link>
      </div>
    </div>
  );
}

export function MagazineSiteHeader({ locale }: { locale: string }) {
  const copy = magazineIssueCopy(locale);
  const href = (path: string) => localizePublicHref(path, locale);
  return (
    <header className="vlv-site-header">
      <div className="vlv-brandbar">
        <MagazineWordmark locale={locale} />
      </div>
      <nav aria-label={MAGAZINE.name}>
        <MagLink href={href("/vialongevita")}>{copy.kicker}</MagLink>
        <Link href={href("/vialongevita/protokoly")}>{protocolCopy(locale).nav}</Link>
        <Link href={href("/vialongevita/trziste")}>{copy.marketNav}</Link>
        <Link href={href("/vialongevita/salon")}>{copy.salonNav}</Link>
        <Link href={href("/search?z=vlv")}>{copy.searchSubmit}</Link>
      </nav>
    </header>
  );
}

export function MagazineSiteFooter({ locale }: { locale: string }) {
  const copy = magazineIssueCopy(locale);
  const href = (path: string) => localizePublicHref(path, locale);
  const entity = getLegalEntity();
  return (
    <footer className="vlv-site-footer">
      <p className="vlv-footer-brand">{MAGAZINE.name}</p>
      <p className="vlv-domain">{MAGAZINE_ORIGIN.replace("https://", "")}</p>
      <nav aria-label={copy.legalTitle}>
        <MagLink href={href("/vialongevita")}>{copy.kicker}</MagLink>
        <Link href={href("/privacy")}>{copy.privacy}</Link>
        <Link href={href("/terms")}>{copy.termsCta}</Link>
        <Link href={href("/cookies")}>{copy.cookies}</Link>
        <Link href={href("/kontakt")}>{copy.contact}</Link>
        <Link href={href("/o-nas")}>{copy.imprint}</Link>
      </nav>
      <nav className="vlv-social-nav" aria-label="TikTok">
        <a href={MAGAZINE_TIKTOK_TAG_URL} target="_blank" rel="noopener noreferrer">
          {copy.tiktokNav}
        </a>
        <a href={MAGAZINE_TIKTOK_ACCOUNT_URL} target="_blank" rel="noopener noreferrer">
          @vialongevita
        </a>
      </nav>
      <nav className="vlv-partner-nav" aria-label={copy.partnerTitle}>
        <p>{copy.partnerTitle}</p>
        <Link href={href("/partneri")}>{copy.partnerMarket}</Link>
        <Link href={href("/inzerce")}>{copy.partnerAds}</Link>
      </nav>
      <p className="vlv-fine">{copy.operatorNote}</p>
      <p className="vlv-fine vlv-platform-whisper">{copy.platformCta}</p>
      <p className="vlv-fine">{formatLegalEntityLine(entity)}</p>
    </footer>
  );
}
