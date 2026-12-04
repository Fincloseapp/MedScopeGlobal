"use client";

import { useEffect, useId, useRef, useState } from "react";

/** ViaLongeVita posts — advance on player end so the embed is not stuck on one clip. */
export const VLV_TIKTOK_POST_IDS = [
  "7714867332664872214",
  "7714458462025581590",
] as const;

const TIKTOK_ORIGIN = "https://www.tiktok.com";

const TIKTOK_TITLE =
  "Science-backed health and longevity—without unnecessary supplements. Explore our Magazine, Longevity Guide, Health Quizzes and ViaLongeVita manuals at vialongevita.com";

function playerSrc(postId: string, autoplay: boolean): string {
  const q = new URLSearchParams({
    embed_from: "webapp_share",
    music_info: "1",
    description: "1",
    autoplay: autoplay ? "1" : "0",
    muted: "1",
    // Author's other videos after end — not random recommendations that feel like leaving VLV.
    rel: "0",
    loop: "0",
  });
  return `${TIKTOK_ORIGIN}/player/v1/${postId}?${q.toString()}`;
}

function isTikTokEndedMessage(data: unknown): boolean {
  if (!data || typeof data !== "object") return false;
  const msg = data as { "x-tiktok-player"?: boolean; type?: string; value?: number };
  return Boolean(msg["x-tiktok-player"] && msg.type === "onStateChange" && msg.value === 0);
}

/** Responsive TikTok player for the ViaLongeVita magazine home only. */
export function VlvTikTokEmbed({ locale = "cs" }: { locale?: string }) {
  const cs = !locale || locale === "cs" || locale.startsWith("cs");
  const label = cs ? "ViaLongeVita na TikToku" : "ViaLongeVita on TikTok";
  const iframeName = useId().replace(/:/g, "");
  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    indexRef.current = index;
  }, [index]);

  useEffect(() => {
    if (VLV_TIKTOK_POST_IDS.length < 2) return;

    function onMessage(event: MessageEvent) {
      if (event.origin !== TIKTOK_ORIGIN) return;
      if (!isTikTokEndedMessage(event.data)) return;
      const next = (indexRef.current + 1) % VLV_TIKTOK_POST_IDS.length;
      indexRef.current = next;
      setIndex(next);
    }

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const postId = VLV_TIKTOK_POST_IDS[index] ?? VLV_TIKTOK_POST_IDS[0];

  return (
    <section className="vlv-tiktok" aria-label={label} data-vlv-tiktok-embed="1">
      <div className="vlv-tiktok-frame">
        <iframe
          key={postId}
          ref={iframeRef}
          name={iframeName}
          src={playerSrc(postId, true)}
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
  const idsJson = JSON.stringify([...VLV_TIKTOK_POST_IDS]);
  const first = playerSrc(VLV_TIKTOK_POST_IDS[0], true);
  return (
    `<style data-vlv-tiktok="1">.vlv-tiktok{display:flex;justify-content:center;margin:1.25rem 0 0;padding:0 1rem}.vlv-tiktok-frame{width:min(100%,325px);aspect-ratio:325/578;position:relative;max-width:100%}.vlv-tiktok-frame iframe{position:absolute;inset:0;width:100%;height:100%;border:0;border-radius:12px;background:#0a0a0a}</style>` +
    `<section class="vlv-tiktok" aria-label="${label}" data-vlv-tiktok-embed="1"><div class="vlv-tiktok-frame">` +
    `<iframe height="578" width="325" src="${first}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture; web-share" title="${title}" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe>` +
    `</div></section>` +
    `<script data-vlv-tiktok="1">(function(){var ids=${idsJson};if(ids.length<2)return;var i=0;var frame=document.querySelector('[data-vlv-tiktok-embed="1"] iframe');if(!frame)return;function src(id,auto){return "https://www.tiktok.com/player/v1/"+id+"?embed_from=webapp_share&music_info=1&description=1&autoplay="+(auto?"1":"0")+"&muted=1&rel=0&loop=0";}window.addEventListener("message",function(ev){if(ev.origin!=="https://www.tiktok.com")return;var d=ev.data;if(!d||!d["x-tiktok-player"]||d.type!=="onStateChange"||d.value!==0)return;i=(i+1)%ids.length;frame.src=src(ids[i],true);});})();</script>`
  );
}
