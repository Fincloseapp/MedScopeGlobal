import { NextResponse } from "next/server";
import {
  synthesizeCzechEdgeTts,
  isEdgeTtsAvailable,
  edgeVoiceForLocale,
} from "@/lib/tts/edge-tts-czech";
import { naturalizeCzechForSpeech } from "@/lib/tts/naturalize-czech";
import { prepareArticleForSpeech } from "@/lib/tts/prepare-for-speech";
import { resolveSpeechLang, speechLangPrimary } from "@/lib/tts/voice-picker";
import { ttsResponseHeaders } from "@/lib/v41/ai/tts-engine";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: ttsResponseHeaders() });
}

export async function GET() {
  return NextResponse.json(
    {
      ok: true,
      provider: "web_speech",
      neuralProvider: isEdgeTtsAvailable() ? "edge_tts" : null,
      endpoint: "api.msedgeservices.com",
      locale: "cs-CZ",
      defaultLang: "cs-CZ",
      voices: ["cs-CZ-VlastaNeural", "cs-CZ-AntoninNeural"],
      message: "Locale neural Edge TTS + Web Speech fallback",
    },
    { headers: ttsResponseHeaders() }
  );
}

type Body = {
  text?: string;
  script?: string;
  title?: string;
  lang?: string;
  gender?: string;
};

/** Synthesize locale-matched neural speech (Czech Vlasta/Antonín, etc.). */
export async function POST(request: Request) {
  let body: Body = {};
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON" },
      { status: 400, headers: ttsResponseHeaders() }
    );
  }

  const raw = (body.script ?? body.text)?.trim();
  if (!raw) {
    return NextResponse.json(
      { error: "text or script required" },
      { status: 400, headers: ttsResponseHeaders() }
    );
  }

  const lang = resolveSpeechLang(body.lang ?? "cs-CZ");
  const primary = speechLangPrimary(lang);

  const prepared =
    prepareArticleForSpeech(
      { title: body.title, content: raw },
      { withBroadcastIntro: false, withClosing: false, locale: lang }
    ) || raw;

  const spoken =
    primary === "cs" || primary === "sk"
      ? naturalizeCzechForSpeech(prepared).slice(0, 3500)
      : prepared.slice(0, 3500);

  const gender = body.gender === "male" ? "male" : "female";
  const voice = edgeVoiceForLocale(lang, gender);

  try {
    if (!isEdgeTtsAvailable()) {
      throw new Error("Edge TTS unavailable in this runtime");
    }
    const audio = await synthesizeCzechEdgeTts(spoken, { gender, lang, voice });
    return new Response(new Uint8Array(audio), {
      status: 200,
      headers: {
        ...ttsResponseHeaders("audio/mpeg"),
        "Content-Type": "audio/mpeg",
        "X-TTS-Provider": "edge_tts",
        "X-TTS-Locale": lang,
        "X-TTS-Voice": voice,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Edge TTS failed";
    return NextResponse.json(
      {
        ok: false,
        provider: "web_speech",
        locale: lang,
        text: spoken,
        message,
      },
      { status: 200, headers: ttsResponseHeaders() }
    );
  }
}
