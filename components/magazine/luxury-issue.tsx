import Image from "next/image";
import Link from "next/link";
import { NewsMagazineCard } from "@/components/articles/news-article-card";
import { NewsletterCapture } from "@/components/monetization/newsletter-capture";
import type { DisplayArticle } from "@/lib/articles/prepare-for-display";
import { editionCoverAlt, isoWeekSeed, pickEditionCover } from "@/lib/brand/edition-covers";
import { MAGAZINE } from "@/lib/brand/magazine";
import {
  isPublicMagazineStory,
  MAGAZINE_DESKS,
  magazineIssueCopy,
} from "@/lib/brand/magazine-site";
import { formatLegalEntityLine, getLegalEntity } from "@/lib/config/legal-entity";
import {
  editorialAnnualBannerPrice,
  editorialMonthlyBannerPrice,
} from "@/lib/editorial/pricing";
import { localizePublicHref } from "@/lib/i18n/nav-copy";
import { isLongevityArticle, isNovinkyArticle } from "@/lib/v271/news-desks";
import type { MagazineMonthlyIssueRow, MagazineMonthlyIssueTocItem } from "@/types/database";
import { VlvTikTokEmbed } from "@/components/magazine/vlv-tiktok-embed";

function storyHref(slug: string, locale: string) {
  return localizePublicHref(`/article/${slug}?cteni=1`, locale);
}

function monthlyTocItems(issue: MagazineMonthlyIssueRow | null | undefined): MagazineMonthlyIssueTocItem[] {
  const toc = issue?.toc_json;
  return Array.isArray(toc) ? (toc as MagazineMonthlyIssueTocItem[]) : [];
}

export function LuxuryMagazineIssue({
  articles,
  locale,
  monthlyIssue = null,
}: {
  articles: DisplayArticle[];
  locale: string;
  monthlyIssue?: MagazineMonthlyIssueRow | null;
}) {
  const copy = magazineIssueCopy(locale);
  const cs = !locale || locale === "cs" || locale.startsWith("cs");
  const cover = pickEditionCover(locale, isoWeekSeed());
  const stories = articles.filter((article) =>
    isPublicMagazineStory(article as Parameters<typeof isPublicMagazineStory>[0])
  );
  const pool = stories.length > 0 ? stories : articles;
  const lead = [
    "spanek-rezim-hygiena",
    "healthspan-sleep",
    "pohyb-sila-rovnovaha-seniori",
    "movement-strength",
    "pohyb-chuze-sila",
    "joga-zada-klid",
    "yoga-mobility",
    "vyziva-stredomorsky-talir",
    "stres-odolnost",
  ];
  const later = ["zdravy-spanek", "vyziva-bez-extremu", "demo-dlouhovekost-healthspan-zaklady", "demo-novinky"];
  const toc = monthlyTocItems(monthlyIssue);
  const monthlyRanks = new Map<string, number>();
  if (cs && toc.length > 0) {
    for (const item of toc) {
      if (item.slug) monthlyRanks.set(item.slug, item.position);
    }
  }
  const issueRank = (article: DisplayArticle) => {
    const monthlyPos = monthlyRanks.get(article.slug) ?? article.monthly_issue_rank ?? null;
    if (monthlyPos && monthlyPos >= 1 && monthlyPos <= 6) return -10 + monthlyPos;
    const first = lead.findIndex((part) => article.slug.includes(part));
    if (first >= 0) return first;
    if (later.some((part) => article.slug.includes(part))) return 80;
    return 40;
  };
  const issue = [...pool].sort(
    (a, b) => issueRank(a) - issueRank(b) || String(b.published_at ?? "").localeCompare(String(a.published_at ?? ""))
  );
  const tocItems =
    cs && toc.length >= 4
      ? toc.slice(0, 6).map((item) => ({
          key: item.articleId || item.slug,
          slug: item.slug,
          title: item.title,
        }))
      : issue.slice(0, 6).map((article) => ({
          key: article.id ?? article.slug,
          slug: article.slug,
          title: article.title,
        }));
  const featured = issue[0];
  const rest = issue.slice(1);
  const news = issue.filter((article) => isNovinkyArticle(article)).slice(0, 4);
  const longevity = issue.filter((article) => isLongevityArticle(article)).slice(0, 6);
  const month = editorialMonthlyBannerPrice(locale);
  const year = editorialAnnualBannerPrice(locale);
  const rules = copy.rules.map((line) => line.replace("{month}", month).replace("{year}", year));
  const entity = getLegalEntity();
  const href = (path: string) => localizePublicHref(path, locale);
  const searchAction = href("/search");

  return (
    <div className="vlv-issue">
      <header className="vlv-hero">
        <p className="vlv-kicker">{MAGAZINE.name}</p>
        <h1>{copy.heroTitle}</h1>
        <NewsletterCapture
          locale={locale}
          source="vialongevita-hero"
          variant="compact"
          title={copy.newsletterTitle}
          body={copy.heroLead}
          cta={copy.newsletterCta}
          privacy={copy.newsletterPrivacy}
        />
      </header>

      <VlvTikTokEmbed locale={locale} />

      <section className="vlv-spread" aria-label={copy.contents}>
        <a
          href={featured?.slug ? storyHref(featured.slug, locale) : href("/vialongevita")}
          className="vlv-cover group"
        >
          <Image
            src={cover.src}
            alt={editionCoverAlt(locale)}
            fill
            priority
            className="object-cover object-top cursor-pointer transition-transform duration-300 group-hover:scale-105"
            sizes="(max-width: 768px) 100vw, 420px"
          />
          <span className="vlv-cover-spine" aria-hidden />
          <span className="vlv-cover-name">{MAGAZINE.name}</span>
        </a>
        <div className="vlv-toc">
          <h2>{copy.contents}</h2>
          <ol>
            {tocItems.map((article, index) => (
              <li key={article.key}>
                <a href={storyHref(article.slug, locale)}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <span>{article.title}</span>
                </a>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <form className="vlv-search" action={searchAction} method="get" role="search">
        <label htmlFor="vlv-q">{copy.searchLabel}</label>
        <div className="vlv-search-row">
          <input id="vlv-q" name="q" type="search" enterKeyHint="search" placeholder={copy.searchPlaceholder} />
          <input type="hidden" name="z" value="vlv" />
          <button type="submit">{copy.searchSubmit}</button>
        </div>
      </form>

      <nav className="vlv-desks" aria-label={copy.desksTitle}>
        <p>{copy.desksTitle}</p>
        <ul>
          {MAGAZINE_DESKS.map((desk) => (
            <li key={desk.q}>
              <Link href={`${searchAction}?q=${encodeURIComponent(desk.q)}&z=vlv`}>
                {cs ? desk.cs : desk.en}
              </Link>
            </li>
          ))}
          {news.length > 0 ? (
            <li>
              <a href="#vlv-news">{copy.newsLink}</a>
            </li>
          ) : null}
        </ul>
      </nav>

      {featured ? (
        <section className="vlv-opening" aria-label={copy.featured}>
          <p className="vlv-section-label">{copy.featured}</p>
          {cs && monthlyIssue?.editorial_intro ? (
            <div className="vlv-monthly-intro">
              <h3>{monthlyIssue.title}</h3>
              <p>{monthlyIssue.editorial_intro}</p>
            </div>
          ) : null}
          <NewsMagazineCard article={featured} featured locale={locale} paper />
        </section>
      ) : (
        <p className="vlv-empty">{copy.emptyIssue}</p>
      )}

      {longevity.filter((article) => article.slug !== featured?.slug).length > 0 ? (
        <section className="vlv-pages" aria-label={copy.longevityTitle}>
          <p className="vlv-section-label">{copy.longevityTitle}</p>
          <div className="vlv-page-grid">
            {longevity
              .filter((article) => article.slug !== featured?.slug)
              .slice(0, 3)
              .map((article) => (
                <NewsMagazineCard key={article.id ?? article.slug} article={article} locale={locale} paper />
              ))}
          </div>
        </section>
      ) : null}

      {rest.filter((article) => article.slug !== featured?.slug && !longevity.slice(0, 4).some((item) => item.slug === article.slug)).length > 0 ? (
        <section className="vlv-pages" aria-label={copy.more}>
          <p className="vlv-section-label">{copy.more}</p>
          <div className="vlv-page-grid">
            {rest
              .filter((article) => article.slug !== featured?.slug && !longevity.slice(0, 4).some((item) => item.slug === article.slug))
              .slice(0, 6)
              .map((article) => (
                <NewsMagazineCard key={`more-${article.id ?? article.slug}`} article={article} locale={locale} paper />
              ))}
          </div>
        </section>
      ) : null}

      {news.length > 0 ? (
        <section id="vlv-news" className="vlv-news">
          <p className="vlv-section-label">{copy.newsSection}</p>
          <ul>
            {news.map((article) => (
              <li key={`news-${article.id ?? article.slug}`}>
                <a href={storyHref(article.slug, locale)}>{article.title}</a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="vlv-health">
        <h2>{copy.healthTitle}</h2>
        <p>{copy.healthBody}</p>
      </section>

      <section className="vlv-sub" id="predplatne-magazinu">
        <h2>{cs ? "Předplatné Redakce" : copy.subscribeTitle}</h2>
        <p>{copy.subscribeLead}</p>
        <ul>
          {rules.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
        <div className="vlv-sub-actions">
          <Link href={href("/predplatne?z=vlv#public")}>{copy.subscribeCta}</Link>
        </div>
        <p className="vlv-fine">
          <Link href={href("/terms")}>{copy.termsCta}</Link>
        </p>
      </section>

      <footer className="vlv-colophon">
        <h2>{copy.legalTitle}</h2>
        <p>{copy.legalMedical}</p>
        <p>
          {formatLegalEntityLine(entity)}
          {entity.supportEmail ? ` · ${entity.supportEmail}` : ""}
        </p>
        <nav aria-label={copy.legalTitle}>
          <Link href={href("/privacy")}>{copy.privacy}</Link>
          <Link href={href("/terms")}>{copy.termsCta}</Link>
          <Link href={href("/cookies")}>{copy.cookies}</Link>
          <Link href={href("/kontakt")}>{copy.contact}</Link>
          <Link href={href("/o-nas")}>{copy.imprint}</Link>
        </nav>
      </footer>
    </div>
  );
}
