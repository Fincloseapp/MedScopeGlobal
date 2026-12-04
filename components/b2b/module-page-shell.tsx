import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { MedScopeLogo } from "@/components/brand/medscope-logo";
import { ViaLongeVitaMark } from "@/components/brand/vialongevita-mark";
import { Button } from "@/components/ui/button";

export function ModulePageShell({
  eyebrow,
  title,
  description,
  children,
  ctaHref,
  ctaLabel,
  showBrandLogo = true,
  brand = "medscope",
  homeHref = "/",
  hideIntro = false,
  locale,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: React.ReactNode;
  ctaHref?: string;
  ctaLabel?: string;
  showBrandLogo?: boolean;
  brand?: "medscope" | "vlv";
  homeHref?: string;
  hideIntro?: boolean;
  locale?: string;
}) {
  return (
    <div className="bg-[#fafcff]">
      {hideIntro ? null : (
        <section className="border-b border-[#d9e8f4] bg-[radial-gradient(circle_at_top,_rgba(0,91,150,0.1),transparent_30%),linear-gradient(180deg,#fff_0%,#f8fbff_100%)]">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            {showBrandLogo ? (
              brand === "vlv" ? (
                <Link
                  href={homeHref}
                  className="mb-5 inline-flex rounded-md bg-[#050b1d] p-2.5 shadow-sm"
                  aria-label="ViaLongeVita"
                >
                  <ViaLongeVitaMark variant="compact" locale={locale} priority />
                </Link>
              ) : (
                <MedScopeLogo href={homeHref} preset="header" className="mb-4" />
              )
            ) : null}
            <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-[#005B96]">{eyebrow}</p>
            <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-[#021d33]">{title}</h1>
            <p className="mt-4 max-w-3xl text-lg leading-8 text-slate-600">{description}</p>
            {ctaHref && ctaLabel ? (
              <Button asChild className="mt-6 rounded-full bg-[#005B96]">
                <Link href={ctaHref}>
                  {ctaLabel}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            ) : null}
          </div>
        </section>
      )}
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">{children}</div>
    </div>
  );
}

export function FeatureCard({
  title,
  description,
  href,
}: {
  title: string;
  description: string;
  href?: string;
}) {
  const inner = (
    <div className="rounded-2xl border border-[#cfe1f3] bg-white p-5 shadow-[0_12px_30px_-24px_rgba(0,91,150,0.55)] transition hover:-translate-y-0.5">
      <h3 className="font-display text-lg font-semibold text-[#021d33]">{title}</h3>
      <p className="mt-2 text-sm text-slate-600">{description}</p>
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="block">
        {inner}
      </Link>
    );
  }
  return inner;
}
