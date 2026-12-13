export type AudioPreference = "auto" | "webaudio" | "lavfi" | "pcm";

export type CliArgs = {
  brand: string;
  count: number;
  lang: string;
  audio: AudioPreference;
  help: boolean;
};

function readValue(argv: string[], name: string): string | undefined {
  const inline = argv.find((arg) => arg.startsWith(`--${name}=`));
  if (inline) return inline.slice(name.length + 3);
  const index = argv.indexOf(`--${name}`);
  const next = index >= 0 ? argv[index + 1] : undefined;
  if (next && !next.startsWith("--")) return next;
  return undefined;
}

export function parseArgs(argv: string[]): CliArgs {
  const help = argv.includes("--help") || argv.includes("-h");
  const brand = (readValue(argv, "brand") ?? "").trim().toLowerCase();
  const countRaw = readValue(argv, "count") ?? "1";
  const count = Number(countRaw);
  if (!help && (!/^\d+$/.test(countRaw) || !Number.isInteger(count) || count < 1 || count > 50)) {
    throw new Error(`--count must be an integer from 1 to 50 (got ${countRaw})`);
  }
  const lang = (readValue(argv, "lang") ?? "en").toLowerCase();
  const audioRaw = (readValue(argv, "audio") ?? "auto").toLowerCase();
  if (audioRaw !== "auto" && audioRaw !== "webaudio" && audioRaw !== "lavfi" && audioRaw !== "pcm") {
    throw new Error(`--audio must be auto, webaudio, lavfi, or pcm (got ${audioRaw})`);
  }
  return { brand, count: Number.isInteger(count) ? count : 1, lang, audio: audioRaw, help };
}

export function helpText(): string {
  return [
    "Universal Viral Video Factory",
    "",
    "  npm run produce -- --brand=burnorwish --count=7 --lang=en",
    "  npm run produce -- --brand=vialongevita --count=1 --lang=en",
    "  npm run produce -- --brand=all --count=7 --lang=en",
    "",
    "Options",
    "  --brand    Brand id, or all. Matches brands/<id>.json",
    "  --count    Videos to render (default 1, max 50)",
    "  --lang     Hook language (default en). A missing language uses a matching batch, then English.",
    "  --audio    auto (default), webaudio, lavfi, or pcm",
    "",
    "AI hooks (optional, fail open to the offline bank)",
    "  AI_API_KEY, or GROQ_API_KEY / OPENAI_API_KEY",
    "  AI_BASE_URL or OPENAI_BASE_URL, AI_MODEL",
    "",
    "Output",
    "  ~/Desktop/Synaptica-Tovarna-Videa/<BrandName>/video-01.mp4",
    "  video-01.txt, PREHLAD-TEXTU.txt, captions.csv, metricool-bulk.csv, comments-bank.json",
    "",
    "Comment closer",
    "  npm run comment:reply -- --brand=burnorwish --text=\"this feels fake\"",
    "  npm run comment:closer    # POST /api/comment-closer",
    "",
    "Autopilot (Cloudflare schedules, this PC renders)",
    "  npm run render:base-loops",
    "  npm run sync:cloud",
    "  powershell -File scripts/install-pc-boot-sync.ps1",
  ].join("\n");
}
