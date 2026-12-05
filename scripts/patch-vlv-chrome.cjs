/**
 * Patch ViaLongeVita static shells: VLV header, no MSG chrome/host leaks.
 * Safe to re-run. Targets vialongevita-static public assets only.
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "cloudflare", "vlv-static", "public");

const HEADER_CSS = `<style id="vlv-chrome-header">
.vlv-site-header{position:sticky;top:0;z-index:40;display:flex;flex-direction:column;gap:.75rem;padding:.7rem 1.25rem;border-bottom:1px solid rgba(176,141,62,.45);background:#070d18;color:#f6f1e7}
.vlv-brandbar{display:flex;align-items:center}
.vlv-wordmark{display:inline-flex;align-items:center;gap:.65rem;text-decoration:none;color:inherit}
.vlv-wordmark svg{width:2rem;height:2rem;flex:0 0 auto}
.vlv-wordmark svg circle{fill:#c9a227;stroke:none}
.vlv-wordmark svg path{fill:none;stroke:#070d18;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
.vlv-wordmark span{display:flex;flex-direction:column;line-height:1.15}
.vlv-wordmark strong{font:700 1rem/1.1 Georgia,"Times New Roman",serif;letter-spacing:.02em}
.vlv-wordmark small{font:.68rem/1.2 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;opacity:.78}
.vlv-site-header nav{display:flex;flex-wrap:wrap;gap:.75rem 1rem}
.vlv-site-header nav a{color:inherit;text-decoration:none;letter-spacing:.06em;text-transform:uppercase;font-size:.72rem;font-family:system-ui,sans-serif}
</style>`;

function vlvHeader(locale) {
  const home = `/${locale}/vialongevita`;
  const cs = locale !== "en";
  return `<header class="vlv-site-header" data-vlv-chrome="1">
<div class="vlv-brandbar"><a href="${home}" class="vlv-wordmark" aria-label="ViaLongeVita"><svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14"></circle><path d="M8 17h4l2-5 3 10 2-5h5"></path></svg><span><strong>ViaLongeVita</strong><small>vialongevita.com</small></span></a></div>
<nav aria-label="ViaLongeVita"><a href="${home}">${cs ? "Časopis" : "Magazine"}</a><a href="${home}/protokoly">${cs ? "Návod na dlouhověkost" : "Longevity guide"}</a><a href="${home}/trziste">${cs ? "Zboží a služby" : "Market"}</a><a href="${home}/salon">${cs ? "Kvízy o zdraví" : "Salon"}</a><a href="/${locale}/inzerce">${cs ? "Inzerce" : "Advertise"}</a><a href="/${locale}/predplatne">${cs ? "Předplatné" : "Subscribe"}</a><a href="/${locale}/search?z=vlv">${cs ? "Hledat" : "Search"}</a></nav>
</header>`;
}

function stripMsgHosts(html) {
  return html
    .replace(/https?:\/\/(www\.)?medscopeglobal\.com/gi, "https://vialongevita.com")
    .replace(/data-site="medscopeglobal"/gi, 'data-site="vialongevita"')
    .replace(/content="ViaLongeVita · MedScopeGlobal"/gi, 'content="ViaLongeVita"')
    .replace(/content="MedScopeGlobal"/gi, 'content="ViaLongeVita"')
    .replace(/MedScopeGlobal — Domů/gi, "ViaLongeVita — Domů")
    .replace(/MedScopeGlobal — odborný medicínský magazín/gi, "ViaLongeVita · vialongevita.com")
    .replace(/aria-label="MedScopeGlobal[^"]*"/gi, 'aria-label="ViaLongeVita"')
    .replace(/alt="MedScopeGlobal[^"]*"/gi, 'alt="ViaLongeVita"')
    .replace(/creator" content="MedScopeGlobal"/gi, 'creator" content="ViaLongeVita"')
    .replace(/application-name" content="MedScopeGlobal"/gi, 'application-name" content="ViaLongeVita"')
    .replace(/health magazine,MedScopeGlobal,MediFlow/gi, "health magazine,ViaLongeVita")
    .replace(
      /MediFlow, VIP protokoly, MeDipacient a OrdiZapis na MedScopeGlobal\.com\. MeDiprep zůstává pro přípravu na LF\./gi,
      "Pohybové protokoly a tipy pro dlouhověkost na vialongevita.com."
    )
    .replace(/© <!-- -->\d{4}<!-- --> MedScopeGlobal ·/gi, "© <!-- -->2026<!-- --> ViaLongeVita ·")
    .replace(/© \d{4} MedScopeGlobal ·/gi, "© 2026 ViaLongeVita ·")
    .replace(/MedScopeGlobal/gi, "ViaLongeVita");
}

function replaceSiteHeader(html, locale) {
  if (/data-vlv-chrome="1"/.test(html) && /class="vlv-site-header"/.test(html) && !/class="site-header\b/.test(html)) {
    return html;
  }
  const next = html.replace(/<header class="site-header[\s\S]*?<\/header>/, vlvHeader(locale));
  if (next === html) {
    // Insert before <main if no site-header found
    if (!/class="vlv-site-header"/.test(html) && /<main\b/.test(html)) {
      return html.replace(/<main\b/, `${vlvHeader(locale)}<main`);
    }
  }
  return next;
}

function ensureHeaderCss(html) {
  if (html.includes("vlv-chrome-header")) return html;
  if (/<\/head>/i.test(html)) return html.replace(/<\/head>/i, `${HEADER_CSS}</head>`);
  return HEADER_CSS + html;
}

function patchInzerce(html, locale) {
  let out = html;
  // Replace broken lockup.png wordmark with SVG text mark
  out = out.replace(
    /<a class="vlv-wordmark"[^>]*>\s*<img[^>]*lockup\.png[^>]*>\s*<\/a>/i,
    `<a class="vlv-wordmark" href="/${locale}/vialongevita" aria-label="ViaLongeVita"><svg viewBox="0 0 32 32" aria-hidden="true" width="32" height="32"><circle cx="16" cy="16" r="14" fill="#c9a227"></circle><path d="M8 17h4l2-5 3 10 2-5h5" fill="none" stroke="#070d18" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"></path></svg><span style="display:flex;flex-direction:column;margin-left:.65rem;color:#f6f1e7"><strong style="font:700 1rem Georgia,serif">ViaLongeVita</strong><small style="font:.68rem system-ui;letter-spacing:.08em;text-transform:uppercase;opacity:.78">vialongevita.com</small></span></a>`
  );
  out = out.replace(
    /<div class="hero">\s*<img[^>]*lockup\.png[^>]*>/i,
    `<div class="hero"><p style="margin:0 0 1rem;font:700 clamp(1.4rem,4vw,2rem)/1.1 Georgia,serif">ViaLongeVita</p>`
  );
  out = out.replace(/https?:\/\/(www\.)?medscopeglobal\.com/gi, "https://vialongevita.com");
  out = out.replace(/MedScopeGlobal/gi, "ViaLongeVita");
  // Drop broken OG image
  out = out.replace(
    /content="https:\/\/vialongevita\.com\/assets\/vialongevita\/install-og\.png"/g,
    'content="https://vialongevita.com/assets/vialongevita/apple-touch-icon.png"'
  );
  return out;
}

function patchProtokoly(html, locale) {
  let out = html;
  out = replaceSiteHeader(out, locale);
  out = ensureHeaderCss(out);
  out = stripMsgHosts(out);
  // Hide any leftover MSG logo blocks that escaped the header swap
  if (!out.includes("vlv-hide-msg-logo")) {
    out = out.replace(
      "</head>",
      `<style id="vlv-hide-msg-logo">.logo-block img[src*="Logo_Transparent"],.logo-block img[src*="Logo_Negative"]{display:none!important}</style></head>`
    );
  }
  // Prefer day-sheet photos over any residual SVG flow figures
  if (!out.includes("vlv-day-sheet-override")) {
    out = out.replace(
      "</head>",
      `<style id="vlv-day-sheet-override">.vlv-exercise .vlv-flow-figure{display:none!important}.vlv-sheet-img{display:block;width:100%;height:100%;object-fit:contain;object-position:center}</style></head>`
    );
  } else if (!out.includes(".vlv-exercise .vlv-flow-figure{display:none")) {
    out = out.replace(
      "id=\"vlv-day-sheet-override\">",
      'id="vlv-day-sheet-override">.vlv-exercise .vlv-flow-figure{display:none!important}'
    );
  }
  return out;
}

function walk(dir, files = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(full, files);
    else files.push(full);
  }
  return files;
}

function main() {
  const files = walk(ROOT);
  let n = 0;
  for (const file of files) {
    const rel = path.relative(ROOT, file).replace(/\\/g, "/");
    const lower = rel.toLowerCase();
    if (!lower.endsWith(".html")) continue;

    const raw = fs.readFileSync(file, "utf8");
    let next = raw;
    const locale = lower.includes("/en/") || lower.startsWith("en/") ? "en" : "cs";

    if (lower.includes("inzerce")) {
      next = patchInzerce(raw, locale);
    } else if (lower.includes("protokoly")) {
      next = patchProtokoly(raw, locale);
    } else {
      continue;
    }

    if (next !== raw) {
      fs.writeFileSync(file, next);
      n += 1;
      console.log("patched", rel);
    } else {
      console.log("unchanged", rel);
    }
  }
  console.log(`done: ${n} files updated`);
}

main();
