/**
 * Patch cloudflare/vlv-pay.js: VLV header on subscribe shells + article chrome fix.
 */
const fs = require("fs");
const path = require("path");

const file = path.join(__dirname, "..", "cloudflare", "vlv-pay.js");
let s = fs.readFileSync(file, "utf8");
const nl = s.includes("\r\n") ? "\r\n" : "\n";

const helpers = [
  "function vlvChromeHeader(locale = \"cs\") {",
  "  const lang = locale === \"en\" ? \"en\" : \"cs\";",
  "  const home = `/${lang}/vialongevita`;",
  "  const cs = lang === \"cs\";",
  "  return `<header class=\"vlv-site-header\" data-vlv-chrome=\"1\">",
  "<div class=\"vlv-brandbar\"><a href=\"${home}\" class=\"vlv-wordmark\" aria-label=\"ViaLongeVita\"><svg viewBox=\"0 0 32 32\" aria-hidden=\"true\" width=\"32\" height=\"32\"><circle cx=\"16\" cy=\"16\" r=\"14\" fill=\"#c9a227\"></circle><path d=\"M8 17h4l2-5 3 10 2-5h5\" fill=\"none\" stroke=\"#070d18\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path></svg><span><strong>ViaLongeVita</strong><small>vialongevita.com</small></span></a></div>",
  "<nav aria-label=\"ViaLongeVita\"><a href=\"${home}\">${cs ? \"Časopis\" : \"Magazine\"}</a><a href=\"${home}/protokoly\">${cs ? \"Návod\" : \"Guide\"}</a><a href=\"/${lang}/predplatne\">${cs ? \"Předplatné\" : \"Subscribe\"}</a><a href=\"/${lang}/inzerce\">${cs ? \"Inzerce\" : \"Advertise\"}</a><a href=\"/${lang}\">${cs ? \"Číslo\" : \"Issue\"}</a></nav>",
  "</header>`;",
  "}",
  "",
  "const VLV_CHROME_CSS = `.vlv-site-header{position:sticky;top:0;z-index:40;display:flex;flex-direction:column;gap:.65rem;padding:.7rem 1.25rem;border-bottom:1px solid rgba(176,141,62,.45);background:#070d18;color:#f6f1e7}",
  ".vlv-brandbar{display:flex;align-items:center}",
  ".vlv-wordmark{display:inline-flex;align-items:center;gap:.65rem;text-decoration:none;color:inherit}",
  ".vlv-wordmark span{display:flex;flex-direction:column;line-height:1.15}",
  ".vlv-wordmark strong{font:700 1rem/1.1 Georgia,\"Times New Roman\",serif}",
  ".vlv-wordmark small{font:.68rem/1.2 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;opacity:.78}",
  ".vlv-site-header nav{display:flex;flex-wrap:wrap;gap:.65rem 1rem}",
  ".vlv-site-header nav a{color:inherit;text-decoration:none;letter-spacing:.06em;text-transform:uppercase;font-size:.72rem;font-family:system-ui,sans-serif}`;",
  "",
  "/** Fix MagAZINE/edge article shells without redeploying MSG Workers Builds. */",
  "function fixVlvArticleChrome(html) {",
  "  let out = String(html || \"\");",
  "  out = out.replace(/<link[^>]+f44671c881dec792\\\\.css[^>]*>/gi, \"\");",
  "  if (!/7b3791d78076c020\\\\.css/.test(out) && /<\\\\/head>/i.test(out)) {",
  "    out = out.replace(/<\\\\/head>/i, '<link rel=\"stylesheet\" href=\"/_next/static/css/7b3791d78076c020.css\"></head>');",
  "  }",
  "  if (!out.includes(\"data-vlv-article-chrome\")) {",
  "    out = out.replace(",
  "      /<\\\\/head>/i,",
  "      `<style id=\"data-vlv-article-chrome\">${VLV_CHROME_CSS}",
  ".vlv-site{margin:0;background:#f6f1e7;color:#1c140c}",
  ".article-reading-page{max-width:44rem;margin:0 auto;padding:1.5rem 1.25rem 3rem}</style></head>`",
  "    );",
  "  }",
  "  out = out.replace(/https?:\\\\/\\\\/(www\\\\.)?medscopeglobal\\\\.com/gi, \"https://vialongevita.com\");",
  "  out = out.replace(/content=\"MedScopeGlobal\"/gi, 'content=\"ViaLongeVita\"');",
  "  out = out.replace(/data-site=\"medscopeglobal\"/gi, 'data-site=\"vialongevita\"');",
  "  return out;",
  "}",
].join(nl);

const newPage = [
  "function page(title, body, locale = \"cs\") {",
  "  const lang = locale === \"en\" ? \"en\" : \"cs\";",
  "  return new Response(",
  "    `<!doctype html><html lang=\"${lang}\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>${title} | ViaLongeVita</title>",
  "<link rel=\"canonical\" href=\"https://vialongevita.com/${lang}/predplatne\"/>",
  "<style>",
  "body{margin:0;background:#f6f1e7;color:#1c140c;font:18px/1.5 Georgia,serif}",
  "${VLV_CHROME_CSS}",
  "main{max-width:28rem;margin:auto;padding:2.5rem 1.25rem}",
  "a{color:#1c140c} label{display:block;margin:1rem 0 .35rem;font:600 .9rem/1.3 system-ui,sans-serif}",
  "input{width:100%;box-sizing:border-box;padding:.75rem .8rem;border:1px solid #d9cbb6;background:#fffdf8;font:1rem/1.3 Georgia,serif}",
  "button,.btn{display:inline-block;margin-top:1rem;background:#1c140c;color:#fbf7ef;border:0;padding:.85rem 1.1rem;font:700 .95rem/1.2 system-ui,sans-serif;text-decoration:none;cursor:pointer}",
  ".muted{font:.85rem/1.45 system-ui,sans-serif;color:#5c4d3a}",
  ".err{margin:0 0 1rem;padding:.7rem .85rem;background:#f8e8e4;border-left:3px solid #8a3b2f}",
  ".ok{margin:0 0 1rem;padding:.7rem .85rem;background:#f3ecdf;border-left:3px solid #8a6a2f}",
  "</style>",
  "<body>${vlvChromeHeader(lang)}<main data-vlv-subscribe=\"1\">${body}</main></body></html>`,",
  "    { status: 200, headers: { \"content-type\": \"text/html; charset=utf-8\", \"cache-control\": \"no-store\" } }",
  "  );",
  "}",
].join(nl);

if (!s.includes("function vlvChromeHeader")) {
  s = s.replace(
    `function page(title, body, locale = "cs") {`,
    helpers + nl + nl + `function page(title, body, locale = "cs") {`
  );
  console.log("inserted helpers");
} else {
  console.log("helpers already present");
}

const pageRe = /function page\(title, body, locale = "cs"\) \{[\s\S]*?\n\}/;
if (!pageRe.test(s)) {
  console.error("page() not found");
  process.exit(1);
}
s = s.replace(pageRe, newPage);
console.log("replaced page()");

// Prelocked articles currently stream raw MAGAZINE HTML — patch before cache.
const oldBuf = "const buf = await upstream.arrayBuffer();";
const newBuf =
  "let prelockedHtml = fixVlvArticleChrome(await upstream.text());" +
  nl +
  "    const buf = new TextEncoder().encode(prelockedHtml).buffer;";
if (s.includes(oldBuf) && !s.includes("fixVlvArticleChrome(await upstream.text())")) {
  s = s.replace(oldBuf, newBuf);
  console.log("hooked prelocked path");
} else if (s.includes("fixVlvArticleChrome(await upstream.text())")) {
  console.log("prelocked already hooked");
} else {
  console.warn("WARN: prelock buf pattern missing");
}

const openNeedle =
  "if (access.open) {" + nl + '    const thank = url.searchParams.get("cteno") === "1";' + nl + "    let body = html;";
const openRepl =
  "if (access.open) {" +
  nl +
  '    const thank = url.searchParams.get("cteno") === "1";' +
  nl +
  "    let body = fixVlvArticleChrome(html);";
if (s.includes(openNeedle)) {
  s = s.replace(openNeedle, openRepl);
  console.log("hooked open path");
} else if (s.includes("let body = fixVlvArticleChrome(html);")) {
  console.log("open already hooked");
} else {
  console.warn("WARN: open path pattern missing");
}

const lockNeedle = "const locked = lockArticle(html, article, locale);";
const lockRepl = "const locked = lockArticle(fixVlvArticleChrome(html), article, locale);";
if (s.includes(lockNeedle)) {
  s = s.replace(lockNeedle, lockRepl);
  console.log("hooked lock path");
} else if (s.includes(lockRepl)) {
  console.log("lock already hooked");
} else {
  console.warn("WARN: lock path pattern missing");
}

fs.writeFileSync(file, s);
console.log("wrote", file, s.length);
