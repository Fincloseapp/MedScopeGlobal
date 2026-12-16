/**
 * Replace MSG site chrome + canonical leaks on VLV protokoly shells.
 * Usage: node scripts/patch-vlv-protokoly-chrome.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const STYLE = `<style id="data-vlv-article-chrome">.vlv-site-header{position:sticky;top:0;z-index:40;display:flex;flex-direction:column;gap:.65rem;padding:.7rem 1.25rem;border-bottom:1px solid rgba(176,141,62,.45);background:#070d18;color:#f6f1e7}.vlv-brandbar{display:flex;align-items:center}.vlv-wordmark{display:inline-flex;align-items:center;gap:.65rem;text-decoration:none;color:inherit}.vlv-wordmark svg{width:1.7rem;height:1.7rem;fill:none;stroke:#d7b45a;stroke-width:1.7}.vlv-wordmark strong{display:block;font-size:1.05rem;letter-spacing:.02em}.vlv-wordmark small{display:block;opacity:.75;font-size:.72rem}.vlv-site-header nav{display:flex;flex-wrap:wrap;gap:.55rem .9rem}.vlv-site-header nav a{color:#f6f1e7;text-decoration:none;font-size:.92rem;opacity:.92}.vlv-site-header nav a:hover{opacity:1;text-decoration:underline}.vlv-site-footer{margin-top:2.5rem;padding:1.4rem 1.25rem 2rem;border-top:1px solid rgba(176,141,62,.35);background:#0b1220;color:#f0ebe3}.vlv-site-footer a{color:#f0ebe3}.vlv-footer-brand{margin:0 0 .35rem;font-size:1.05rem;font-weight:700}.vlv-domain,.vlv-social,.vlv-fine{margin:.35rem 0;font-size:.88rem;opacity:.9}.vlv-site-footer nav{display:flex;flex-wrap:wrap;gap:.45rem .85rem;margin:.65rem 0}.vlv-site-footer nav a{text-decoration:none;font-size:.88rem}.vlv-site-footer nav a:hover{text-decoration:underline}/* hide leftover MSG chrome if rewrite misses */header.site-header,footer.border-t.bg-slate-50{display:none!important}</style>`;

const HEADER_CS = `<header class="vlv-site-header"><div class="vlv-brandbar"><a href="/cs/vialongevita" class="vlv-wordmark" aria-label="ViaLongeVita"><svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14"></circle><path d="M8 17h4l2-5 3 10 2-5h5"></path></svg><span><strong>ViaLongeVita</strong><small>vialongevita.com</small></span></a></div><nav aria-label="ViaLongeVita"><a href="/cs/vialongevita">Časopis</a><a href="/cs/vialongevita/protokoly">Domácí cvičení a protokoly</a><a href="/cs/vialongevita/salon">Salon</a><a href="/cs/partneri">Tržiště</a><a href="/cs/inzerce">Inzerce</a><a href="/cs/predplatne">Předplatné</a></nav></header>`;

const FOOTER_CS = `<footer class="vlv-site-footer" data-vlv-footer="1">
<p class="vlv-footer-brand">ViaLongeVita</p>
<p class="vlv-domain"><a href="https://vialongevita.com/cs">vialongevita.com</a></p>
<p class="vlv-social"><a href="https://www.tiktok.com/tag/vialongevita">TikTok #vialongevita</a> · <a href="https://www.tiktok.com/@vialongevita">@vialongevita</a></p>
<nav aria-label="Vydavatel a právo">
<a href="/cs/vialongevita">Časopis</a>
<a href="/cs/privacy">Ochrana soukromí</a>
<a href="/cs/terms">Obchodní podmínky</a>
<a href="/cs/inzerce">Inzerce</a>
<a href="/cs/partneri">Tržiště pro firmy</a>
<a href="/cs/predplatne">Předplatné</a>
</nav>
<p class="vlv-fine">Vydává ViaLongeVita na vialongevita.com. Texty jsou vzdělávací a nenahrazují vyšetření lékařem.</p>
<p class="vlv-fine">Al Synaptica Research s.r.o. · <a href="mailto:info@vialongevita.com">info@vialongevita.com</a></p>
</footer>`;

const targets = [
  "cloudflare/vlv-static/public/_vlv/cs/vialongevita/protokoly.html",
  "cloudflare/vlv-static/public/_vlv/cs/vialongevita/protokoly/index.html",
  "cloudflare/vlv-static/public/_vlv/en/vialongevita/protokoly.html",
  "cloudflare/vlv-static/public/cs/vialongevita/protokoly.html",
  "cloudflare/vlv-static/public/cs/vialongevita/protokoly/index.html",
  "cloudflare/vlv-static/public/cs/protokoly.html",
  "cloudflare/vlv-static/public/cs/protokoly/index.html",
  "cloudflare/vlv-static/public/cs/vlv-protokoly.html",
  "cloudflare/vlv-static/public/cs/vlv-protokoly/index.html",
  "cloudflare/vlv-static/public/protokoly.html",
  "cloudflare/vlv-static/public/en/vialongevita/protokoly.html",
  "cloudflare/vlv-static/public/en/vlv-protokoly.html",
  "public/_vlv/cs/vialongevita/protokoly.html",
  "public/_vlv/en/vialongevita/protokoly.html",
];

function patch(html) {
  let out = html;
  out = out.replace(/data-site="medscopeglobal"/g, 'data-site="vialongevita"');
  out = out.replace(/https:\/\/(?:www\.)?medscopeglobal\.com/g, "https://vialongevita.com");
  out = out.replace(/content="MedScopeGlobal"/g, 'content="ViaLongeVita"');
  out = out.replace(/MedScopeGlobal — odborný medicínský magazín/g, "ViaLongeVita");
  out = out.replace(/,MedScopeGlobal,MediFlow/g, ",ViaLongeVita");

  if (!out.includes('id="data-vlv-article-chrome"')) {
    if (out.includes("</head>")) out = out.replace("</head>", `${STYLE}\n</head>`);
    else out = STYLE + out;
  }

  // Replace MSG sticky site-header (first header only if site-header)
  out = out.replace(/<header class="site-header"[\s\S]*?<\/header>/, HEADER_CS);
  // Replace MSG footer
  out = out.replace(/<footer class="border-t bg-slate-50"[\s\S]*?<\/footer>/, FOOTER_CS);
  // If still no VLV footer, inject before </body>
  if (!out.includes('data-vlv-footer="1"')) {
    out = out.replace("</body>", `${FOOTER_CS}\n</body>`);
  }
  if (!out.includes('class="vlv-site-header"')) {
    out = out.replace(/<body([^>]*)>/, `<body$1>${HEADER_CS}`);
  }
  return out;
}

let n = 0;
for (const rel of targets) {
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) {
    console.log("skip", rel);
    continue;
  }
  const before = fs.readFileSync(abs, "utf8");
  const after = patch(before);
  if (after !== before) {
    fs.writeFileSync(abs, after);
    console.log("patched", rel);
    n += 1;
  } else console.log("unchanged", rel);
}
console.log("done", n);
