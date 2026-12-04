const TIKTOK_SRC =
  "https://www.tiktok.com/player/v1/7714867332664872214?embed_from=webapp_share&music_info=1&description=1&autoplay=1&muted=1";

const TIKTOK_TITLE =
  "Science-backed health and longevity—without unnecessary supplements. Explore our Magazine, Longevity Guide, Health Quizzes and ViaLongeVita manuals at vialongevita.com";

/** Responsive TikTok player for the ViaLongeVita magazine home only. */
export function VlvTikTokEmbed({ locale = "cs" }: { locale?: string }) {
  const cs = !locale || locale === "cs" || locale.startsWith("cs");
  const label = cs ? "ViaLongeVita na TikToku" : "ViaLongeVita on TikTok";

  return (
    <section className="vlv-tiktok" aria-label={label}>
      <div className="vlv-tiktok-frame">
        <iframe
          src={TIKTOK_SRC}
          title={TIKTOK_TITLE}
          height={578}
          width={325}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    </section>
  );
}

/** Markup + CSS for static `/_vlv/{cs,en}.html` shells (no React). */
export function vlvTikTokEmbedHtml(locale: "cs" | "en" = "cs"): string {
  const label = locale === "en" ? "ViaLongeVita on TikTok" : "ViaLongeVita na TikToku";
  const title = TIKTOK_TITLE.replace(/"/g, "&quot;");
  return `<style data-vlv-tiktok="1">.vlv-tiktok{display:flex;justify-content:center;margin:1.25rem 0 0;padding:0 1rem}.vlv-tiktok-frame{width:min(100%,325px);aspect-ratio:325/578;position:relative;max-width:100%}.vlv-tiktok-frame iframe{position:absolute;inset:0;width:100%;height:100%;border:0;border-radius:12px;background:#0a0a0a}</style><section class="vlv-tiktok" aria-label="${label}" data-vlv-tiktok-embed="1"><div class="vlv-tiktok-frame"><iframe height="578" width="325" src="${TIKTOK_SRC}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture; web-share" title="${title}" allowfullscreen loading="lazy"></iframe></div></section>`;
}
