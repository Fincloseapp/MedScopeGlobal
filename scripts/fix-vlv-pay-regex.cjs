const fs = require("fs");
const path = require("path");

const file = path.join(__dirname, "..", "cloudflare", "vlv-pay.js");
let s = fs.readFileSync(file, "utf8");
const start = s.indexOf("/** Fix MagAZINE/edge article shells");
const end = s.indexOf('function page(title, body, locale = "cs") {', start);
if (start < 0 || end < 0) {
  console.error("markers", start, end);
  process.exit(1);
}
const nl = s.includes("\r\n") ? "\r\n" : "\n";
const fixed = [
  "/** Fix MagAZINE/edge article shells without redeploying MSG Workers Builds. */",
  "function fixVlvArticleChrome(html) {",
  '  let out = String(html || "");',
  "  out = out.replace(/<link[^>]+f44671c881dec792\\.css[^>]*>/gi, \"\");",
  "  if (!/7b3791d78076c020\\.css/.test(out) && /<\\/head>/i.test(out)) {",
  "    out = out.replace(/<\\/head>/i, '<link rel=\"stylesheet\" href=\"/_next/static/css/7b3791d78076c020.css\"></head>');",
  "  }",
  '  if (!out.includes("data-vlv-article-chrome")) {',
  "    out = out.replace(",
  "      /<\\/head>/i,",
  "      `<style id=\"data-vlv-article-chrome\">${VLV_CHROME_CSS}",
  ".vlv-site{margin:0;background:#f6f1e7;color:#1c140c}",
  ".article-reading-page{max-width:44rem;margin:0 auto;padding:1.5rem 1.25rem 3rem}</style></head>`",
  "    );",
  "  }",
  '  out = out.replace(/https?:\\/\\/(www\\.)?medscopeglobal\\.com/gi, "https://vialongevita.com");',
  "  out = out.replace(/content=\"MedScopeGlobal\"/gi, 'content=\"ViaLongeVita\"');",
  "  out = out.replace(/data-site=\"medscopeglobal\"/gi, 'data-site=\"vialongevita\"');",
  "  return out;",
  "}",
  "",
].join(nl);

s = s.slice(0, start) + fixed + s.slice(end);
fs.writeFileSync(file, s);
console.log("fixed regexes in", file);
