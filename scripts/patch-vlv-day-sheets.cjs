const fs = require("fs");
const path = require("path");

const PANEL_TO_ID = {
  "squat-panel.jpg": "squat",
  "hinge-panel.jpg": "hinge",
  "bridge-panel.jpg": "bridge",
  "calf-panel.jpg": "calf",
  "abduct-panel.jpg": "abduct",
  "walk-panel.jpg": "walk",
  "thoracic-panel.jpg": "thoracic",
  "zone2-walk-panel.jpg": "zone2-walk",
};

function phaseGrid(id, altName) {
  const steps = [1, 2, 3, 4]
    .map(
      (n) =>
        `<div class="vlv-sheet-step"><span class="vlv-sheet-step-num" aria-hidden="true">${n}</span><div class="vlv-sheet-frame"><img alt="${altName} — krok ${n}" loading="lazy" width="520" height="560" decoding="async" class="vlv-sheet-img" src="/assets/vialongevita/protocols/exercises/${id}-${n}.jpg"/></div></div>`
    )
    .join("");
  return `<div class="vlv-exercise-media"><figure class="vlv-sheet-figure" data-diagram-sheet="1"><div class="vlv-sheet-steps" role="group" aria-label="${altName}">${steps}</div><figcaption class="vlv-sheet-caption">Kroky 1–4: sledujte postavení nohou, kolen a trupu.</figcaption></figure></div>`;
}

function patchHtml(html) {
  // 1) Replace single panel figures with phase strips
  html = html.replace(
    /<figure class="vlv-sheet-figure is-single"[^>]*>[\s\S]*?<img[^>]*src="\/assets\/vialongevita\/protocols\/exercises\/([^"]+)"[\s\S]*?<\/figure>/g,
    (full, file) => {
      if (file === "zone2-bike.jpg") {
        // keep bike as companion still, but smaller hero
        return full.replace("is-hero", "is-hero").replace(
          full,
          `<div class="vlv-exercise-media">${full.replace('class="vlv-sheet-figure is-single"', 'class="vlv-sheet-figure is-single"')}</div>`
        );
      }
      const id = PANEL_TO_ID[file];
      if (!id) return full;
      const altMatch = full.match(/alt="([^"]*)"/);
      const alt = altMatch ? altMatch[1].replace(/ \(panel\)/, "") : id;
      return phaseGrid(id, alt);
    }
  );

  // 2) Reorder each vlv-exercise: put copy (div with h4) before media
  html = html.replace(/<div class="vlv-exercise">([\s\S]*?)<\/div>\s*(?=<div class="vlv-exercise"|<\/div>\s*<\/article>|<\/div>\s*<div class="vlv-paywall"|$)/g, (block) => {
    // simpler: within block, move first media then copy
    return block;
  });

  // More reliable reorder with a focused regex on exercise cards
  html = html.replace(
    /<div class="vlv-exercise">\s*((?:<div class="vlv-exercise-media">[\s\S]*?<\/div>\s*)?(?:<figure[\s\S]*?<\/figure>\s*)+)\s*<div>([\s\S]*?)<\/div>\s*<\/div>/g,
    (_m, media, copy) => {
      const mediaWrapped = media.includes("vlv-exercise-media")
        ? media
        : `<div class="vlv-exercise-media">${media}</div>`;
      return `<div class="vlv-exercise"><div class="vlv-exercise-copy">${copy}</div>${mediaWrapped}</div>`;
    }
  );

  // Inject day-sheet CSS override into head if missing
  if (!html.includes("vlv-day-sheet-override")) {
    const css = `<style id="vlv-day-sheet-override">
.vlv-exercise{display:grid;gap:.75rem;margin:1.15rem 0;padding:.85rem 0 1rem;border-top:1px solid #e4ebf1}
.vlv-exercise-copy{order:1}
.vlv-exercise-media{order:2;width:100%}
.vlv-sheet-steps{display:grid;grid-template-columns:1fr 1fr;gap:.55rem}
@media(min-width:720px){.vlv-sheet-steps{grid-template-columns:repeat(4,minmax(0,1fr));gap:.65rem}}
.vlv-sheet-step{position:relative;min-width:0}
.vlv-sheet-step-num{position:absolute;z-index:2;top:.4rem;left:.4rem;min-width:1.55rem;height:1.55rem;padding:0 .3rem;border-radius:.35rem;display:inline-flex;align-items:center;justify-content:center;background:#1f2a33;color:#f8fafc;font-size:.9rem;font-weight:800}
.vlv-sheet-frame{overflow:hidden;border-radius:10px;background:#fff;border:1px solid #d5dde5;aspect-ratio:520/560}
.vlv-sheet-img{display:block;width:100%;height:100%;object-fit:contain;object-position:center}
.vlv-sheet-caption{margin:.55rem 0 0;font-size:.92rem;line-height:1.4;color:#364049;font-weight:500}
.vlv-sheet-figure.is-single .vlv-sheet-frame.is-hero{max-width:280px}
.vlv-exercise .vlv-flow-figure{display:none!important}
@media(min-width:860px){.vlv-exercise{grid-template-columns:1fr!important}}
</style>`;
    html = html.replace("</head>", `${css}</head>`);
  }

  return html;
}

const targets = [
  "cloudflare/vlv-static/public/_vlv/cs/vialongevita/protokoly.html",
  "cloudflare/vlv-static/public/_vlv/en/vialongevita/protokoly.html",
  "cloudflare/vlv-static/public/cs/vialongevita/protokoly.html",
  "cloudflare/vlv-static/public/cs/vialongevita/protokoly/index.html",
  "cloudflare/vlv-static/public/cs/vlv-protokoly.html",
  "cloudflare/vlv-static/public/cs/vlv-protokoly/index.html",
  "cloudflare/vlv-static/public/cs/protokoly.html",
  "cloudflare/vlv-static/public/cs/protokoly/index.html",
  "cloudflare/vlv-static/public/protokoly.html",
  "public/_vlv/cs/vialongevita/protokoly.html",
  "public/_vlv/en/vialongevita/protokoly.html",
];

for (const t of targets) {
  if (!fs.existsSync(t)) continue;
  const before = fs.readFileSync(t, "utf8");
  const after = patchHtml(before);
  fs.writeFileSync(t, after);
  const panels = (after.match(/-panel\.jpg/g) || []).length;
  const p1 = (after.match(/squat-1\.jpg/g) || []).length;
  console.log(t, "bytes", after.length, "panels", panels, "squat-1", p1);
}
