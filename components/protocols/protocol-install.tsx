"use client";

import { useEffect, useState } from "react";
import { MAGAZINE_ORIGIN } from "@/lib/brand/magazine-site";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const APP_HREF = `${MAGAZINE_ORIGIN}/vialongevita/protokoly?source=pwa`;
const SW_URL = "/sw-vlv-flow.js";
const SW_SCOPE = "/";
const APP_ICON = "/assets/vialongevita/icon-192.png";

function isStandalone(): boolean {
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return window.matchMedia("(display-mode: standalone)").matches || Boolean(nav.standalone);
}

function isIos(): boolean {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

function isAndroid(): boolean {
  return /Android/i.test(navigator.userAgent);
}

export function ProtocolInstall({
  kicker,
  title,
  lead,
  cta,
  installed,
  ios,
  android,
  hint,
  site,
}: {
  kicker: string;
  title: string;
  lead: string;
  cta: string;
  installed: string;
  ios: string;
  android: string;
  hint: string;
  site: string;
}) {
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [ready, setReady] = useState(false);
  const [help, setHelp] = useState<"ios" | "android" | "generic" | null>(null);

  useEffect(() => {
    const standalone = isStandalone();
    setReady(standalone);
    if (!standalone) {
      if (isIos()) setHelp("ios");
      else if (isAndroid()) setHelp("android");
    }

    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register(SW_URL, { scope: SW_SCOPE }).catch(() => {
        /* page still works in the browser */
      });
    }

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as BeforeInstallPromptEvent);
      setHelp(null);
    };
    const onInstalled = () => {
      setReady(true);
      setPrompt(null);
      setHelp(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function save() {
    if (prompt) {
      await prompt.prompt();
      setPrompt(null);
      return;
    }
    if (isIos()) {
      setHelp("ios");
      return;
    }
    if (isAndroid()) {
      setHelp("android");
      return;
    }
    setHelp("generic");
  }

  const tip = help === "ios" ? ios : help === "android" ? android : hint;

  if (ready) {
    return (
      <aside className="vlv-app-dl is-ready" aria-label={title}>
        <p className="vlv-kicker">{kicker}</p>
        <p className="vlv-app-dl-ready">{installed}</p>
        <a className="vlv-app-dl-site" href={APP_HREF}>
          {site}
        </a>
      </aside>
    );
  }

  return (
    <aside className="vlv-app-dl" aria-label={title}>
      <div className="vlv-app-dl-mark" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element -- static PWA mark, avoid next/image in install chrome */}
        <img src={APP_ICON} alt="" width={192} height={192} />
      </div>
      <div className="vlv-app-dl-copy">
        <p className="vlv-kicker">{kicker}</p>
        <h3>{title}</h3>
        <p>{lead}</p>
        <button type="button" className="vlv-app-dl-cta" onClick={() => void save()}>
          {cta}
        </button>
        <p className="vlv-app-dl-hint">{tip}</p>
        <a className="vlv-app-dl-site" href={APP_HREF}>
          {site}
        </a>
      </div>
    </aside>
  );
}
