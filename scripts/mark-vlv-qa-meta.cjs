const fs = require("fs");
const path = require("path");

function walk(d, a = []) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const f = path.join(d, e.name);
    if (e.isDirectory()) walk(f, a);
    else if (f.endsWith(".html")) a.push(f);
  }
  return a;
}

const root = path.join(__dirname, "..", "cloudflare", "vlv-static", "public");
const files = walk(root).filter((f) => /protokoly|inzerce/i.test(f));
let n = 0;
for (const f of files) {
  let h = fs.readFileSync(f, "utf8");
  if (h.includes('name="vlv-qa" content="2026-12-05"')) continue;
  if (/<\/head>/i.test(h)) {
    h = h.replace(/<\/head>/i, '<meta name="vlv-qa" content="2026-12-05"/></head>');
  } else {
    h = "<!-- vlv-qa 2026-12-05 -->" + h;
  }
  fs.writeFileSync(f, h);
  n += 1;
}
console.log("marked", n);
