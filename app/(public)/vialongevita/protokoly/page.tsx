import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { ProtocolStudio } from "@/components/protocols/protocol-studio";
import { getReaderContext } from "@/lib/auth/reader-context";
import { protocolCopy } from "@/lib/protocols/copy";
import { parseProtocolSelection } from "@/lib/protocols/build";
import { PROTOCOL_PASS_COOKIE, readProtocolPass } from "@/lib/protocols/pass";
import { protocolPriceList } from "@/lib/protocols/pricing";
import { requestCountry } from "@/lib/growth/request-country";
import { getServerLocale } from "@/lib/i18n/server-locale";
import { buildLocalizedPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

type Params = {
  searchParams: Promise<{ gender?: string; age?: string; env?: string; goal?: string }>;
};

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  const copy = protocolCopy(locale);
  const metadata = await buildLocalizedPageMetadata({
    title: copy.metaTitle,
    description: copy.metaDescription,
    path: "/vialongevita/protokoly",
    locale,
  });
  return {
    ...metadata,
    applicationName: "ViaLongeVita Flow",
    manifest: "/vialongevita/manifest.webmanifest",
    themeColor: [
      { media: "(prefers-color-scheme: light)", color: "#1c140c" },
      { media: "(prefers-color-scheme: dark)", color: "#1c140c" },
    ],
    appleWebApp: {
      capable: true,
      title: "ViaLongeVita",
      statusBarStyle: "default",
    },
    icons: {
      icon: [
        { url: "/assets/vialongevita/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/assets/vialongevita/icon-512.png", sizes: "512x512", type: "image/png" },
        { url: "/assets/vialongevita/icon-512-maskable.png", sizes: "512x512", type: "image/png" },
      ],
      apple: [{ url: "/assets/vialongevita/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    },
    openGraph: {
      ...metadata.openGraph,
      siteName: "ViaLongeVita",
      images: [
        {
          url: "/assets/vialongevita/install-og.png",
          width: 1200,
          height: 630,
          alt: "ViaLongeVita Flow",
        },
      ],
    },
    other: {
      "mobile-web-app-capable": "yes",
      "apple-mobile-web-app-title": "ViaLongeVita",
    },
  };
}

export default async function MovementProtocolsPage({ searchParams }: Params) {
  const locale = await getServerLocale();
  const query = await searchParams;
  const selection = parseProtocolSelection(query);
  const jar = await cookies();
  const [pass, reader, country] = await Promise.all([
    readProtocolPass(jar.get(PROTOCOL_PASS_COOKIE)?.value),
    getReaderContext(),
    Promise.resolve(requestCountry(await headers())),
  ]);
  const unlocked = reader.hasEditorialAccess || pass.valid;
  const unlockUntil =
    pass.exp != null
      ? new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(pass.exp))
      : null;

  return (
    <div className="vlv-issue">
      <ProtocolStudio
        locale={locale}
        initial={selection}
        unlocked={unlocked}
        unlockUntil={unlockUntil}
        prices={protocolPriceList({ locale, country })}
      />
    </div>
  );
}
