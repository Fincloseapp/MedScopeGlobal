"use client";

import { TtsListenButton } from "@/components/tts/tts-listen-button";
import { prepareArticleForSpeech } from "@/lib/tts/prepare-for-speech";
import { resolveSpeechLang } from "@/lib/tts/voice-picker";

type Props = {
  title?: string;
  excerpt?: string;
  content?: string;
  /** Opened page / article locale — speech accent must match this. */
  locale?: string;
};

const TTS_LABEL: Record<string, string> = {
  cs: "Poslechnout článek",
  sk: "Vypočuť článok",
  de: "Artikel anhören",
  fr: "Écouter l’article",
  es: "Escuchar el artículo",
  it: "Ascolta l’articolo",
  pl: "Odsłuchaj artykuł",
  en: "Listen to the article",
};

export function ArticleTtsButton({ excerpt, title, content, locale = "cs" }: Props) {
  const speechLang = resolveSpeechLang(locale);
  const text = prepareArticleForSpeech(
    { title, excerpt, content },
    { locale: speechLang, brand: "vialongevita" }
  );
  if (!text) return null;
  const primary = speechLang.toLowerCase().split("-")[0] ?? "cs";
  const label = TTS_LABEL[primary] ?? TTS_LABEL.en;

  return (
    <TtsListenButton
      text={text}
      label={label}
      className="not-prose my-5"
      full
      lang={speechLang}
      variant="editorial"
    />
  );
}
