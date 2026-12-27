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

Finished files land in one folder per brand, with no date subfolder:

```text
~/Desktop/Synaptica-Tovarna-Videa/BurnOrWish/video-01.mp4
~/Desktop/Synaptica-Tovarna-Videa/BurnOrWish/video-01.txt
~/Desktop/Synaptica-Tovarna-Videa/BurnOrWish/PREHLAD-TEXTU.txt
~/Desktop/Synaptica-Tovarna-Videa/ViaLongeVita/video-01.mp4
```

The folder name is the brand name with each word capitalized and spaces removed, so a future `brands/*.json` name becomes its own folder. Each `video-NN.txt` holds the paste caption, the hashtags, and the pinned first comment. `PREHLAD-TEXTU.txt` lists those texts for that brand only. `captions.csv`, `metricool-bulk.csv`, `make-payload.json`, and `comments-bank.json` sit in the same folder. The schedule day is still Europe/Prague, stored in the payload. Rebuild a brand folder with `--day=YYYY-MM-DD`.

`captions.csv` columns are `file`, `caption`, `first_comment`, `hashtags`, `hook`, `tension`, `payoff`, `aim`, and `lang`. The hook columns let a rebuild restore each platform caption. `aim` and `lang` let that rebuild keep a checkout or magazine comment bank, including the Czech subscription line. Older files that only have the first four columns still load. `output/` and `node_modules/` are gitignored. MP4s on the Desktop are outside the repo and are not committed. A language with no offline bank uses a matching file in `batches/` before it falls back to English.

## Scripted batches

`npm run render:batch` renders the JSON in `batches/` instead of a random hook bank. The default pair is Burn or Wish (English, Ritual Split, 12–14s) and Via Longe Vita (Czech, Editorial Shock, 12–14s). Audio defaults to PCM. Pass a batch path to render one file, or `--audio=auto` to prefer Chrome audio.

```bash
npm run render:batch
npm run render:batch -- batches/vialongevita-issue.json --audio=pcm
```

Platform captions stay free of links. The Burn or Wish seed and comment bank point at curiosity and the ritual checkout. The Czech seed and comment bank point at the magazine and the 25 Kč monthly subscription. The MP4s stay in gitignored `output/`.

## Schedule export

Each produce batch also writes a Metricool bulk CSV and a Make.com payload. Publish times rotate through 14:00, 19:00, and 01:00 Europe/Prague. The 01:00 slot is the next civil morning. A second produce into the same folder continues the rotation instead of booking 14:00 again. Rendering a filename that is already on the schedule keeps that file's slot.

Platform captions (TikTok, IG Reels, YT Shorts, Pinterest) never include a URL or the brand domain. Put the domain in the bio, or pin the Curiosity Seed Comment, which does name the domain. `captions.csv` can still mention the domain; the platform fields are the publish-safe copy.

Rebuild those three files from an existing `captions.csv` without re-rendering:

```bash
npm run export-schedule -- --brand=burnorwish --dir=output/burnorwish/2026-12-11
```

`comments-bank.json` holds three thread variations per video: Skeptical convert, Emotional breakthrough, and Brand official reply with a direct CTA.

## Comment closer

Classify an incoming comment as Skeptic, In Pain / Heartbroken, Seeking Wealth/Success, or Asking for Link. The reply stays under 220 characters: it names the feeling, leaves a curiosity gap, and points at the brand domain for the paid step. It does not give medical advice, doses, or income promises.

```bash
npm run comment:reply -- --brand=burnorwish --text="this feels like a scam"
npm run comment:closer
```

`comment:closer` listens on `127.0.0.1:8787` (`HOST` and `PORT`, or `--port=`). Make.com and n8n can POST JSON to `/api/comment-closer`:

```json
{ "brand": "burnorwish", "comment": "where is the link" }
```

`brandId` and `text` are accepted aliases. The response is `{ brand, domain, category, reply, source, characters }`. `source` is `ai` when `AI_API_KEY` (or `GROQ_API_KEY` / `OPENAI_API_KEY`) returns a usable reply, and `offline` otherwise. A missing key or a failed call uses a built-in bank of 48 templates. Unknown brands return 404. An empty comment returns 400.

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
