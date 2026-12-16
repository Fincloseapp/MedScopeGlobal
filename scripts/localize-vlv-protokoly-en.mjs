/**
 * Build English protokoly static shell from the Czech shell + locales/*.json.
 * Live Free Workers cannot SSR EN — this keeps /en/vialongevita/protokoly in English.
 *
 * Usage: node scripts/localize-vlv-protokoly-en.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const csPath = path.join(root, "cloudflare/vlv-static/public/_vlv/cs/vialongevita/protokoly.html");
const targets = [
  "cloudflare/vlv-static/public/_vlv/en/vialongevita/protokoly.html",
  "cloudflare/vlv-static/public/en/vialongevita/protokoly.html",
  "cloudflare/vlv-static/public/en/vlv-protokoly.html",
  "public/_vlv/en/vialongevita/protokoly.html",
];

const cs = JSON.parse(fs.readFileSync(path.join(root, "locales/cs.json"), "utf8"));
const en = JSON.parse(fs.readFileSync(path.join(root, "locales/en.json"), "utf8"));

function walk(a, b, out = []) {
  if (typeof a === "string" && typeof b === "string" && a && b && a !== b) {
    out.push([a, b]);
    return out;
  }
  if (a && b && typeof a === "object" && !Array.isArray(a)) {
    for (const k of Object.keys(a)) {
      if (k in b) walk(a[k], b[k], out);
    }
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    for (let i = 0; i < a.length; i += 1) {
      if (typeof a[i] === "string" && typeof b[i] === "string" && a[i] !== b[i]) out.push([a[i], b[i]]);
    }
  }
  return out;
}

const pairs = walk(cs, en)
  .filter(([a, b]) => a.length >= 3)
  .sort((x, y) => y[0].length - x[0].length);

let html = fs.readFileSync(csPath, "utf8");
for (const [from, to] of pairs) {
  if (html.includes(from)) html = html.split(from).join(to);
}

html = html
  .replace(/lang="cs"/g, 'lang="en"')
  .replace(/hreflang="cs/gi, 'hreflang="en')
  .replace(/\/cs\//g, "/en/")
  .replace(/\/cs"/g, '/en"')
  .replace(/\/cs'/g, "/en'")
  .replace(/vialongevita\.com\/cs/g, "vialongevita.com/en")
  .replace(/og:locale" content="cs_CZ"/g, 'og:locale" content="en_US"')
  .replace(/content="cs_CZ"/g, 'content="en_US"')
  .replace(/feed-cs\.xml/g, "feed-en.xml")
  .replace(/llms\.txt\?lang=cs/g, "llms.txt?lang=en")
  .replace(/settings-boot-2026-12-05/g, "settings-boot-en-2026-12-05");

// Avatar + Flow journal copy live outside locales/*.json.
const extraPairs = [
  ["Váš protokolový kouč", "Your protocol coach"],
  ["Váš kouč", "Your coach"],
  ["Vyberte pohlaví plánu. U cviků uvidíte jasné fotosekvence 1–4, ne kreslené figurky.", "Choose the plan gender. Exercises use clear photo sequences (1–4), not stick figures."],
  ["Kroky 1–4: sledujte postavení nohou, kolen a trupu na velkých panelech.", "Steps 1–4: watch feet, knees, and torso on the large panels."],
  ["Kroky 1–4: sledujte postavení nohou, kolen a trupu.", "Steps 1–4: watch feet, knees and torso."],
  ["Kroky 1–4 chůze: střídavé nohy a paže, od paty ke špičce.", "Steps 1–4 walking: alternating legs and arms, heel to toe."],
  ["Kolo: plynulé šlapání v sedě, ruce na řídítkách.", "Bike: smooth seated pedaling, hands on the bars."],
  [">Postava<", ">Figure<"],
  [">Uložit a cvičit<", ">Save and train<"],
  [">Upravit vzhled<", ">Edit look<"],
  [">Pleť<", ">Skin<"],
  [">Vlasy<", ">Hair<"],
  [">Oblečení<", ">Outfit<"],
  ["Jeden deník", "One journal"],
  ["Pohyb, medaile a přehled na jednom místě. Hotový cvik stačí zaškrtnout — Flow si to zapamatuje samo.", "Movement, medals and the overview in one place. Tick a finished exercise — Flow remembers it for you."],
  ["Medaile je za uložené cviky. Den bez záznamu nevadí. Vše běží v ViaLongeVita Flow na vialongevita.com.", "The medal follows saved exercises. A day with no entry is fine. Everything lives in ViaLongeVita Flow at vialongevita.com."],
  ["Stáhnout ViaLongeVita", "Download ViaLongeVita"],
  ["Flow na ploše telefonu — jeden deník, stejný plán, bez dalšího párování.", "Flow on your home screen — one journal, the same plan, no extra pairing."],
  ["Stáhnout aplikaci ViaLongeVita", "Download the ViaLongeVita app"],
  ["V Chromu nebo Edge: Nainstalovat aplikaci / Přidat na plochu. Deník běží na vialongevita.com.", "In Chrome or Edge: Install app / Add to Home screen. The journal lives at vialongevita.com."],
  ["Zatím bez medaile", "No medal yet"],
  ["Zaškrtněte cvik v plánu. Flow se doplní samo.", "Tick an exercise in the plan. Flow fills itself in."],
  [">Stáhnout<", ">Download<"],
  ["Žebříček", "Leaderboard"],
  ["Jen přezdívka a počet dní. Váha ani zdravotní údaje sem nepatří.", "A nickname and the number of days. Weight and health details stay out."],
  ["Přezdívka", "Nickname"],
  ["Uložit přezdívku", "Save nickname"],
  ["Zatím tu nikdo další není.", "No one else is here yet."],
  ["Celý vybraný plán na jeden den", "The whole selected plan for one day"],
  ["Na 7 dní", "For 7 days"],
  ["Týden všech tréninkových dnů", "A week of every training day"],
  ["Celý měsíc", "The full month"],
  ["Čtyři týdny, čtyři dny v týdnu", "Four weeks, four days a week"],
  ["Rok všech pohybových protokolů. Po 12 měsících se samo obnoví, zrušíte to v e-mailu od Stripe.", "A year of every movement protocol. It renews after 12 months. You can cancel from the Stripe email."],
  ["Na 24 hodin", "For 24 hours"],
];
for (const [from, to] of extraPairs.sort((a, b) => b[0].length - a[0].length)) {
  if (html.includes(from)) html = html.split(from).join(to);
}

// EN chrome header/footer already may be Czech from rewrite — force EN labels in baked chrome.
html = html
  .replaceAll(">Časopis<", ">Magazine<")
  .replaceAll(">Návod na dlouhověkost<", ">Longevity guide<")
  .replaceAll(">Návod<", ">Guide<")
  .replaceAll(">Tržiště<", ">Market<")
  .replaceAll(">Tržiště pro firmy<", ">Partner market<")
  .replaceAll(">Inzerce<", ">Advertise<")
  .replaceAll(">Předplatné<", ">Subscribe<")
  .replaceAll(">Ochrana soukromí<", ">Privacy<")
  .replaceAll(">Obchodní podmínky<", ">Terms<")
  .replaceAll("Vydává ViaLongeVita na vialongevita.com. Texty jsou vzdělávací a nenahrazují vyšetření lékařem.", "Published by ViaLongeVita on vialongevita.com. Educational content — not a substitute for medical advice.");

for (const rel of targets) {
  const abs = path.join(root, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, html);
  console.log("wrote", rel, html.length, "lang=en?", html.includes('lang="en"'), "Pohybové?", html.includes("Pohybové"), "Movement?", html.includes("Movement protocols"));
}
