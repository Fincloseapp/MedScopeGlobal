const fs = require("fs");

function reorder(html) {
  let n = 0;
  const out = html.replace(
    /<div class="vlv-exercise">\s*<div class="vlv-exercise-media">([\s\S]*?)<\/div>\s*<div>([\s\S]*?)<\/div>\s*<\/div>/g,
    (_m, mediaInner, copyInner) => {
      n += 1;
      return `<div class="vlv-exercise"><div class="vlv-exercise-copy">${copyInner}</div><div class="vlv-exercise-media">${mediaInner}</div></div>`;
    }
  );
  return { out, n };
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
  const { out, n } = reorder(before);
  fs.writeFileSync(t, out);
  console.log(t, "reordered", n);
}

const h = fs.readFileSync("cloudflare/vlv-static/public/_vlv/cs/vialongevita/protokoly.html", "utf8");
const i = h.indexOf('class="vlv-exercise"');
console.log("--- sample ---");
console.log(h.slice(i, i + 450).replace(/></g, ">\n<"));
