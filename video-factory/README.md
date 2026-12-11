# Universal Viral Video Factory

Standalone Remotion project for 12–15 second vertical videos. It does not plug into the MedScope Next.js app. Install and run it from this folder with npm.

Output is local: 1080×1920, 30 fps H.264, with a synthesized royalty-free bed muxed in by ffmpeg. Nothing is uploaded and no MP3s are checked in.

## Requirements

- Node 22
- ffmpeg on `PATH` (mux, and the lavfi audio engine)
- Chrome or Chromium for rendering and for the Web Audio bed (`CHROME_PATH` if it is not on the usual Linux path)

## Install

```bash
cd video-factory
npm install
npm run typecheck
npm run check
```

## Produce

```bash
npm run produce -- --brand=burnorwish --count=7 --lang=en
npm run produce -- --brand=vialongevita --count=1 --lang=en
npm run produce -- --brand=all --count=7 --lang=en
```

| Flag | Meaning |
| --- | --- |
| `--brand` | `brands/<id>.json`, or `all` |
| `--count` | How many files to render (default 1, max 50) |
| `--lang` | Hook language (default `en`). A missing language falls back to English. |
| `--audio` | `auto` (default), `webaudio`, `lavfi`, or `pcm` |

`auto` tries, in order:

1. **Web Audio** — headless Chrome `OfflineAudioContext` (528 Hz harmonic drone, fire crackle, kinetic whooshes)
2. **ffmpeg lavfi** — the same bed from `sine` + `anoisesrc` if Chrome audio fails
3. **PCM** — the same arrangement written in-process if ffmpeg is missing

Files land in:

```text
video-factory/output/<brand>/<YYYY-MM-DD>/video-01.mp4
video-factory/output/<brand>/<YYYY-MM-DD>/captions.csv
```

The date is Europe/Prague. `captions.csv` columns are `file`, `caption`, `first_comment`, `hashtags`. `output/` and `node_modules/` are gitignored.

Preview compositions in Remotion Studio:

```bash
npm run studio
```

## Add a brand

Drop a new file at `video-factory/brands/<id>.json`. The filename and `id` match. No TypeScript change is required for the plugin to load.

```json
{
  "id": "yourbrand",
  "name": "Your Brand",
  "domain": "yourbrand.com",
  "url": "https://yourbrand.com",
  "template": "ritual-split",
  "colors": { "bg": "#070709", "text": "#FAFAFA", "muted": "#A1A1AA" },
  "fonts": { "display": "Inter", "body": "Inter", "mono": "JetBrains Mono" },
  "endCard": "The line that closes the video • yourbrand.com"
}
```

`template` is one of:

| Key | Composition |
| --- | --- |
| `ritual-split` | Dark phone, typed confession or wish, thumbprint ring, canvas fire or golden sprout |
| `editorial-reveal` | Alias of the editorial shock template (highlighter, moving grid, curiosity gap) |
| `editorial-shock` | Same editorial template, direct id |
| `story-hook` | Hook, tension, payoff, slow zoom, dust, domain pill |

Colors and fonts are read by every template. Useful keys: `bg`, `text`, `muted`, `ember`, `gold`, `leaf`, `emerald`, `slate`, `deep`, `glow`, `highlight`. Unknown templates fail with the list above.

Shipped brands ship with 30+ English hooks in `src/hooks/`. For a new brand, do one of these:

- Add a `hooks` array on the JSON (30+ objects with `hook`, `tension`, `payoff`, `typed`, `highlights`, `caption`, `firstComment`, `hashtags`, optional `mode` of `confession` or `wish`, optional `lang`).
- Or add a bank next to `src/hooks/bank-burnorwish.ts` and register it in `src/hooks/select.ts`.
- Or set an API key and let produce ask for hooks. If the key is missing or the call fails, produce stays on the offline bank. A brand with neither gets a short generic set and a warning.

Optional copy on the JSON overrides the code bank when it contains at least 30 hooks for that language.

## Anti-shadowban

Each export rolls its own:

- duration, jittered by ±0.8s and kept inside 12–15s
- particle / crackle / whoosh seed
- easing (`smooth`, `snap`, `drift`, `punch`)
- a small contrast, saturation, brightness, and hue grade

## Optional AI hooks

Leave these unset for a fully offline run.

```bash
AI_API_KEY=...          # or GROQ_API_KEY / OPENAI_API_KEY
AI_BASE_URL=...         # optional; groq.com or a gsk_ key selects Groq
AI_MODEL=...            # optional
```

Groq defaults to `https://api.groq.com/openai/v1`. Anything else uses the OpenAI-compatible chat completions API. Failures print a one-line warning and the offline bank is used. The key is not written to the video or the CSV.
