#!/usr/bin/env python3
"""
ViaLongeVita zero-runtime editorial engine.

Runs only in CI / local tooling. The public site never calls AI APIs.
Reads API_ACCESS_TOKEN or GEMINI_API_KEY from the environment — never hardcode.

Usage (local dry structure, no live API):
  python scripts/editorial_engine.py --dry-run

Usage (CI with secrets):
  python scripts/editorial_engine.py --topic-id prot-vyziva-01
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
QUEUE_PATH = ROOT / "scripts" / "topics_queue.json"
OUT_DIR = ROOT / "cloudflare" / "vlv-static" / "public" / "_vlv" / "cs" / "article"
COVERS = ROOT / "cloudflare" / "vlv-static" / "public" / "assets" / "covers"

CLICHES = [
    r"v dnešní uspěchané době",
    r"závěrem lze říci",
    r"je důležité si uvědomit",
    r"ponořme se",
    r"klíčový faktor",
    r"v dnešní době",
    r"na závěr lze konstatovat",
]

FORBIDDEN = [
    "MediFlow",
    "ViaLongeVita Flow",
    "PWA",
    "Mifflin",
    "deficit",
    "kaloriový deficit",
    "medscopeglobal",
]

PUBLISHER = "Al Synaptica Research Institute s.r.o."
BRAND = "ViaLongeVita"
ZWSP = "\u200b"  # zero-width space for watermark


def die(msg: str, code: int = 1) -> None:
    print(msg, file=sys.stderr)
    raise SystemExit(code)


def load_token() -> str:
    token = (os.environ.get("API_ACCESS_TOKEN") or os.environ.get("GEMINI_API_KEY") or "").strip()
    if not token:
        die(
            "Chybí API_ACCESS_TOKEN (nebo GEMINI_API_KEY).\n"
            "• Lokálně: přidejte do .env.local / .dev.vars (jsou v .gitignore).\n"
            "• GitHub Actions: Settings → Secrets and variables → Actions → "
            "secret API_ACCESS_TOKEN (repo Fincloseapp/MedScopeGlobal).\n"
            "• Cloudflare Worker vialongevita-pay: Variables and Secrets → "
            "API_ACCESS_TOKEN (jen pokud by worker někdy potřeboval server-side AI; "
            "veřejný web AI nevolá).\n"
            "Hodnotu tokenu sem nevypisujte."
        )
    return token


def load_queue() -> dict:
    with QUEUE_PATH.open(encoding="utf-8") as f:
        return json.load(f)


def pick_topic(queue: dict, topic_id: str | None) -> dict:
    topics = queue.get("topics") or []
    if not topics:
        die("topics_queue.json nemá žádná témata.")
    if topic_id:
        for t in topics:
            if t.get("id") == topic_id:
                return t
        die(f"Téma {topic_id!r} v queue nenalezeno.")
    # Deterministic daily pick without random API calls
    day = datetime.now(timezone.utc).timetuple().tm_yday
    return topics[day % len(topics)]


def strip_cliches(text: str) -> str:
    out = text
    for pat in CLICHES:
        out = re.sub(pat, "", out, flags=re.IGNORECASE)
    out = re.sub(r"[ \t]{2,}", " ", out)
    out = re.sub(r"\n{3,}", "\n\n", out)
    return out.strip()


def forbid_check(text: str) -> None:
    lower = text.lower()
    for term in FORBIDDEN:
        if term.lower() in lower:
            die(f"Zakázaný výraz v textu: {term}")


def inject_invisible_watermark(html: str, domain: str = "vialongevita.com") -> str:
    """Zero-width watermark spelling the domain between letters (invisible)."""
    mark = ZWSP.join(list(domain))
    comment = f"<!-- vlv-wm:{mark} -->"
    if "</body>" in html.lower():
        return re.sub(r"</body>", f"{comment}</body>", html, count=1, flags=re.IGNORECASE)
    return html + comment


def http_ok(url: str, timeout: int = 12) -> bool:
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "ViaLongeVitaEditorial/1.0 (+https://vialongevita.com)"},
        method="GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return 200 <= getattr(resp, "status", 200) < 300
    except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError, ValueError):
        return False


def validate_source_links(html: str) -> None:
    urls = re.findall(r'href="(https?://[^"]+)"', html)
    checked = 0
    for url in urls:
        if not re.search(r"(pubmed\.ncbi\.nlm\.nih\.gov|doi\.org|who\.int|efsa\.europa\.eu|nzip\.cz)", url, re.I):
            continue
        checked += 1
        if not http_ok(url):
            die(f"Zdrojový odkaz nevrátil HTTP 200: {url}")
    if checked == 0:
        print("Varování: žádný PubMed/DOI/WHO/EFSA/NZIP odkaz k ověření.", file=sys.stderr)


def slugify(title: str) -> str:
    s = title.lower()
    repl = {
        "á": "a",
        "č": "c",
        "ď": "d",
        "é": "e",
        "ě": "e",
        "í": "i",
        "ň": "n",
        "ó": "o",
        "ř": "r",
        "š": "s",
        "ť": "t",
        "ú": "u",
        "ů": "u",
        "ý": "y",
        "ž": "z",
    }
    for a, b in repl.items():
        s = s.replace(a, b)
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s[:72] or "clanek"


def phase1_outline(topic: dict) -> str:
    return (
        f"Osnova: {topic['title']}\n"
        f"Rubrika: {topic.get('rubrika')}\n"
        f"Úhel: {topic.get('angle')}\n"
        "1) Proč to čtenáře 40+ zajímá\n"
        "2) Tři praktické kroky\n"
        "3) Co spočítat v Štíhlém talíři / domácí protokoly\n"
        "4) Metodika a ověřené zdroje\n"
    )


def phase2_article(topic: dict, outline: str, dry: bool) -> str:
    """
    Two-phase writing. Live Gemini call only when not --dry-run and token present.
    Dry-run writes a complete static shell without calling any AI API.
    """
    title = topic["title"]
    hooks = ", ".join(topic.get("hooks") or [])
    if dry:
        body = f"""<p>Úvod: {title}. Článek je připravený redakčním enginem ViaLongeVita
v režimu dry-run (bez volání AI API).</p>
<p>Osnova (fáze 1):</p>
<pre>{outline}</pre>
<p>Praktické kroky navážou na {hooks}. Na konci je výzva spočítat Štíhlý talíř
a vyzkoušet 14denní ViaLongeVita PRO za 49 Kč.</p>
<p>Zdroje (ověřit HTTP 200 před ostrým vydáním):
<a href="https://www.who.int/news-room/fact-sheets/detail/physical-activity">WHO physical activity</a>,
<a href="https://www.nzip.cz/">NZIP</a>.</p>"""
        return body

    token = load_token()
    # Prefer Gemini REST when API_ACCESS_TOKEN / GEMINI_API_KEY is set.
    model = os.environ.get("GEMINI_MODEL", "gemini-2.0-flash")
    prompt = (
        f"Napiš článek v prosté češtině pro ViaLongeVita.\n"
        f"Značka: {BRAND}. Vydavatel: {PUBLISHER}.\n"
        f"Zakázaná slova: MediFlow, ViaLongeVita Flow, PWA, Mifflin, deficit.\n"
        f"Téma: {title}\nÚhel: {topic.get('angle')}\nOsnova:\n{outline}\n"
        f"Vrať jen HTML odstavce <p>…</p> a případně <h2>…</h2>, bez <html>."
    )
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{model}:generateContent?key={token}"
    )
    payload = json.dumps({"contents": [{"parts": [{"text": prompt}]}]}).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=90) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except Exception as exc:  # noqa: BLE001
        die(f"Volání generativního API selhalo: {exc}")

    try:
        text = data["candidates"][0]["content"]["parts"][0]["text"]
    except (KeyError, IndexError, TypeError):
        die("Neočekávaná odpověď generativního API.")
    return text


def article_end_boxes(locale: str = "cs") -> str:
    if locale != "cs":
        return """
<aside class="vlv-art-cta" data-vlv-art-cta="1">
  <p><strong>Free Slim Plate calculation</strong> or home movement protocols.</p>
  <p><a href="/en/predplatne#talir-demo">Calculate my plate →</a>
  · <a href="/en/vialongevita/protokoly">Home protocols →</a></p>
</aside>
<aside class="vlv-art-method" data-vlv-art-method="1">
  <h2>Method and verified sources</h2>
  <p>Claims lean on PubMed, WHO and NZIP where linked. Publisher:
  Al Synaptica Research Institute s.r.o.</p>
</aside>"""
    return """
<aside class="vlv-art-cta" data-vlv-art-cta="1">
  <p><strong>Bezplatný výpočet Štíhlého talíře</strong> nebo domácí pohybové protokoly.</p>
  <p><a href="/cs/predplatne#talir-demo">Spočítat můj talíř →</a>
  · <a href="/cs/vialongevita/protokoly">Domácí protokoly →</a>
  · <a href="/cs/predplatne">14 dní PRO za 49 Kč →</a></p>
</aside>
<aside class="vlv-art-method" data-vlv-art-method="1">
  <h2>Metodika a ověřené zdroje</h2>
  <p>Odkazy na PubMed, WHO a NZIP ověřujeme před vydáním (HTTP 200).
  Vydavatel: Al Synaptica Research Institute s.r.o.</p>
</aside>"""


def wrap_html(topic: dict, body_html: str) -> str:
    title = topic["title"]
    slug = f"vlv-{topic.get('id', 'x')}-{slugify(title)}"
    cover = "/assets/covers/food.webp"
    body = strip_cliches(body_html)
    forbid_check(body + title)
    html = f"""<!doctype html>
<html lang="cs" data-site="vialongevita" data-vlv-editorial="1">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <title>{title} | ViaLongeVita</title>
  <meta name="description" content="{title}"/>
  <link rel="canonical" href="https://vialongevita.com/cs/article/{slug}"/>
  <meta name="robots" content="index,follow"/>
  <meta name="publisher" content="{PUBLISHER}"/>
  <script src="/assets/js/content-guard.js" defer></script>
</head>
<body class="article-reading-page">
<main class="vlv-article-main" data-vlv-article="1">
  <p class="vlv-kicker">ViaLongeVita</p>
  <h1>{title}</h1>
  <div class="vlv-article-hero">
    <img src="{cover}" alt="" width="1200" height="675" loading="lazy" decoding="async"/>
  </div>
  <article>
{body}
{article_end_boxes("cs")}
  </article>
</main>
</body>
</html>
"""
    html = inject_invisible_watermark(html)
    return slug, html


def maybe_optimize_cover(dry: bool) -> None:
    """WebP max 1200px / quality 82 when Pillow is available; skip quietly otherwise."""
    if dry:
        return
    try:
        from PIL import Image  # type: ignore
    except ImportError:
        print("Pillow není nainstalovaný — přeskočen resize coverů.", file=sys.stderr)
        return
    if not COVERS.exists():
        return
    for path in COVERS.glob("*.webp"):
        try:
            with Image.open(path) as im:
                im = im.convert("RGB")
                w, h = im.size
                if w > 1200:
                    nh = int(h * (1200 / w))
                    im = im.resize((1200, nh), Image.Resampling.LANCZOS)
                im.save(path, "WEBP", quality=82, method=6)
        except Exception as exc:  # noqa: BLE001
            print(f"Cover skip {path.name}: {exc}", file=sys.stderr)


def main() -> None:
    parser = argparse.ArgumentParser(description="ViaLongeVita editorial engine")
    parser.add_argument("--topic-id", default=None)
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Nespouštěj živé AI API — jen struktura a zápis shellu.",
    )
    parser.add_argument(
        "--skip-link-check",
        action="store_true",
        help="Přeskoč HTTP 200 kontrolu zdrojů (CI offline).",
    )
    args = parser.parse_args()

    queue = load_queue()
    topic = pick_topic(queue, args.topic_id)
    outline = phase1_outline(topic)
    print("Fáze 1 (osnova) hotová.")
    raw = phase2_article(topic, outline, dry=args.dry_run)
    raw = strip_cliches(raw)
    # Second pass — cliché scrub again after model output
    raw = strip_cliches(raw)
    slug, html = wrap_html(topic, raw)
    if not args.skip_link_check and not args.dry_run:
        validate_source_links(html)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out_path = OUT_DIR / f"{slug}.html"
    out_path.write_text(html, encoding="utf-8")
    maybe_optimize_cover(dry=args.dry_run)
    print(f"Zapsáno: {out_path.relative_to(ROOT)}")
    print("Hotovo. Web při návštěvě AI nevolá — obsah je statický.")


if __name__ == "__main__":
    main()
