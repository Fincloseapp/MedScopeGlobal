const fs = require("fs");
const path = require("path");
const file = path.join(__dirname, "..", "cloudflare", "vlv-pay.js");
let s = fs.readFileSync(file, "utf8");
if (s.includes("html:lock:v2:")) {
  console.log("already v2");
  process.exit(0);
}
const before = s;
s = s.replaceAll("html:lock:${locale}:${slug}", "html:lock:v2:${locale}:${slug}");
if (s === before) {
  console.error("pattern not found");
  process.exit(1);
}
fs.writeFileSync(file, s);
console.log("bumped", (s.match(/html:lock:v2:/g) || []).length);
