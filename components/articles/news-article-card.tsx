import Link from "next/link";
import { SafeArticleImage } from "@/components/media/safe-article-image";
import type { DisplayArticle } from "@/lib/articles/prepare-for-display";
import { articleWasRefreshed, formatArticleDateLabel } from "@/lib/editorial/freshness";
import { getArticleChrome } from "@/lib/i18n/article-chrome";
import { listingByline } from "@/lib/editorial/units";
import { magazineIssueCopy } from "@/lib/brand/magazine-site";
import { resolveWriterAgent } from "@/lib/editorial/writer-agents";
import { resolveDisplayCover, resolveTopicFallbackCover } from "@/lib/v271/topic-covers";
import { classifyNewsDesk, NEWS_DESKS, newsDesksForLocale, type NewsDeskDef, type NewsDeskId } from "@/lib/v271/news-desks";
import { aktualityChip, isAktualityKickerArticle } from "@/lib/i18n/aktuality-chrome";
import { getSurfaceCopy } from "@/lib/i18n/surface-copy";
import { localizePublicHref } from "@/lib/i18n/nav-copy";
import { buildLocalePath } from "@/lib/i18n/locale-path";

function coverOf(article: DisplayArticle) {
  const src = resolveDisplayCover({
    title: article.title,
    category: article.categories?.name,
    excerpt: article.excerpt,
    coverUrl: article.cover_image_url,
    slug: article.slug,
    public_topic: article.public_topic,
  });
  const fallbackSrc = resolveTopicFallbackCover({
    title: article.title,
    category: article.categories?.name,
    excerpt: article.excerpt,
    slug: article.slug,
    public_topic: article.public_topic,
  });
  return { src, fallbackSrc };
}

function kickerOf(article: DisplayArticle, locale = "cs"): string {
  if (isAktualityKickerArticle(article) || classifyNewsDesk(article) === "novinky") {
    return aktualityChip(locale);
  }
  const surface = getSurfaceCopy(locale);
  const desk = newsDesksForLocale(locale).find((item) => item.id === classifyNewsDesk(article));
  if (desk) return desk.label;
  const agent = resolveWriterAgent(article);
  if (agent) return surface.writers[agent.deskId]?.topicLabel ?? agent.topicLabel;
  return surface.newsroom;
}

function articleHref(slug: string, locale?: string) {
  const path = `/article/${slug}`;
  return locale ? buildLocalePath(locale, path) : path;
}

function reviewLine(article: DisplayArticle, locale = "cs"): string {
  return listingByline(article, locale);
}

function dateLine(article: DisplayArticle, locale = "cs") {
  const date = formatArticleDateLabel(article, locale);
  if (!date) return null;
  const refreshed = articleWasRefreshed(article);
  const prefix = refreshed ? `${getArticleChrome(locale).updated} · ` : "";
  return { ...date, text: `${prefix}${date.text}` };
}

export function NewsArticleThumb({
  article,
  large,
  sizes,
}: {
  article: DisplayArticle;
  large?: boolean;
  sizes: string;
}) {
  const { src, fallbackSrc } = coverOf(article);
  return (
    <div
      className={`relative overflow-hidden bg-slate-100 ${
        large ? "aspect-[16/9] rounded-xl" : "h-16 w-24 shrink-0 rounded-md"
      }`}
    >
      <SafeArticleImage
        src={src}
        fallbackSrc={fallbackSrc}
        alt={article.title}
      className="object-cover cursor-pointer transition-transform duration-300 group-hover:scale-105"
        sizes={sizes}
      />
    </div>
  );
}

export function NewsHeadlineRow({ article, locale = "cs" }: { article: DisplayArticle; locale?: string }) {
  const date = dateLine(article, locale);
  const surface = getSurfaceCopy(locale);
  return (
    <Link prefetch={false}
      href={articleHref(article.slug, locale)}
      className="group flex gap-3 py-2.5"
      aria-label={`${surface.readArticle}: ${article.title}`}
    >
      <NewsArticleThumb article={article} sizes="96px" />
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-[#005B96]">
          {kickerOf(article, locale)}
        </p>
        <h3 className="font-display text-sm font-semibold leading-snug text-[#021d33] group-hover:text-[#005B96]">
          {article.title}
        </h3>
        {date ? (
          <p className="mt-1 text-[11px] text-slate-500">
            <time dateTime={date.dateTime}>{date.text}</time>
          </p>
        ) : null}
      </div>
    </Link>
  );
}

export function NewsMagazineCard({
  article,
  featured = false,
  locale = "cs",
  paper = false,
}: {
  article: DisplayArticle;
  featured?: boolean;
  locale?: string;
  paper?: boolean;
}) {
  const date = dateLine(article, locale);
  const { src, fallbackSrc } = coverOf(article);
  const desk = classifyNewsDesk(article);
  const surface = getSurfaceCopy(locale);
  const deskLabel = newsDesksForLocale(locale).find((item) => item.id === desk)?.label ?? desk;
  const href = paper ? `${articleHref(article.slug, locale)}?cteni=1` : articleHref(article.slug, locale);
  const byline = paper ? magazineIssueCopy(locale).assurance : reviewLine(article, locale);
  // Hard nav on paper/magazine surfaces — soft RSC from VLV shells blanks chrome.
  const StoryLink = paper ? "a" : Link;
  const storyLinkProps = paper
    ? { href }
    : { href, prefetch: false as const };

  return (
    <article
      className={`group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-[#005B96]/30 hover:shadow-md ${
        featured ? "lg:flex-row" : ""
      }`}
    >
      <StoryLink
        {...storyLinkProps}
        aria-label={`${surface.readArticle}: ${article.title}`}
        className={`relative overflow-hidden bg-slate-100 ${
          featured ? "aspect-[16/9] lg:w-[58%] lg:aspect-auto lg:min-h-[22rem]" : "aspect-[16/10]"
        }`}
      >
        <SafeArticleImage
          src={src}
          fallbackSrc={fallbackSrc}
          alt={article.title}
          className="object-cover cursor-pointer transition-transform duration-300 group-hover:scale-105"
          sizes={featured ? "(max-width: 1024px) 100vw, 60vw" : "(max-width: 768px) 100vw, 33vw"}
          priority={featured}
        />
      </StoryLink>
      <div className={`flex flex-1 flex-col p-5 ${featured ? "lg:w-[42%] lg:justify-center lg:p-8" : ""}`}>
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#005B96]">
          {kickerOf(article, locale)}
        </p>
        <h2
          className={`mt-2 font-display font-semibold leading-snug text-[#021d33] group-hover:text-[#005B96] ${
            featured ? "text-2xl sm:text-3xl" : "text-lg"
          }`}
        >
          <StoryLink {...storyLinkProps}>{article.title}</StoryLink>
        </h2>
        {article.excerpt ? (
          <p className={`mt-2 text-sm leading-6 text-slate-600 ${featured ? "line-clamp-5" : "line-clamp-3"}`}>
            {article.excerpt}
          </p>
        ) : null}
        <p className="mt-3 text-[11px] leading-5 text-slate-500">{byline}</p>
        {date ? (
          <p className="mt-1 text-[11px] text-slate-400">
            <time dateTime={date.dateTime}>{date.text}</time>
          </p>
        ) : null}
        <Link prefetch={false}
          href={href}
          className="mt-4 inline-flex text-sm font-semibold text-[#005B96] hover:underline"
        >
          {surface.readArticle} →
        </Link>
        <span className="sr-only">{deskLabel}</span>
      </div>
    </article>
  );
}

export function NewsDeskFallback({
  desk,
  desks,
  locale,
}: {
  desk: NewsDeskId;
  desks?: NewsDeskDef[];
  locale?: string;
}) {
  const def = (desks ?? NEWS_DESKS).find((item) => item.id === desk) ?? NEWS_DESKS.find((item) => item.id === desk)!;
  const href = locale ? localizePublicHref(def.href, locale) : def.href;
  return (
    <Link prefetch={false} href={href} className="block py-2.5">
      <h3 className="font-display text-sm font-semibold leading-snug text-[#021d33] hover:text-[#005B96]">
        {def.label}
      </h3>
      <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-slate-600">{def.blurb}</p>
    </Link>
  );
}
