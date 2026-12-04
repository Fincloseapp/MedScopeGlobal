import fs from "node:fs";
import path from "node:path";
import { SALON_CSS, salonIndexMarkup, salonLead, salonQuizBody } from "./vlv-salon-pages.mjs";
import { SALON_QUIZ_ORDER, SALON_QUIZZES, salonQuizMetaLabel, salonQuizStats } from "../lib/brand/magazine-salon-quizzes.mjs";

const root = path.resolve(".open-next/assets/_vlv");
const catalog = JSON.parse(fs.readFileSync(path.resolve("cloudflare/vlv-go.json"), "utf8"));
// Keep article shells self-styled: hashed Next CSS often 404s after Worker rebuilds and
// the sticky magazine header then "disappears" (unstyled light text on cream paper).
const HEADER_CSS = `<style data-vlv-chrome="1">
.vlv-site,.vlv-issue{background:#e7e0d2;color:#1c140c;margin:0;min-height:100vh}
.vlv-site-header{position:sticky;top:0;z-index:40;display:flex;flex-direction:column;gap:.75rem;padding:.7rem 1.25rem;border-bottom:1px solid rgba(176,141,62,.45);background:#070d18;color:#f6f1e7}
.vlv-brandbar{display:flex;align-items:center;justify-content:space-between;gap:.85rem}
.vlv-wordmark{display:inline-flex;align-items:center;gap:.7rem;color:inherit;text-decoration:none}
.vlv-wordmark strong{font-family:Georgia,serif;font-size:1.35rem;font-weight:600;line-height:1}
.vlv-wordmark small{display:block;margin-top:.22rem;font-size:.62rem;letter-spacing:.16em;text-transform:uppercase;color:#d4b36a}
.vlv-site-header nav{display:flex;flex-wrap:wrap;gap:.75rem 1rem}
.vlv-site-header nav a{color:inherit;text-decoration:none;letter-spacing:.06em;text-transform:uppercase;font-size:.72rem}
.vlv-sheet,main{display:block;padding:0 0 2rem}
</style>`;
const css = `${HEADER_CSS}<link rel="stylesheet" href="/_next/static/css/7b3791d78076c020.css"><link rel="stylesheet" href="/_next/static/css/c163ea922004d705.css">`;

function walk(dir) {
  const files = [];
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) files.push(...walk(full));
    else if (name.endsWith(".html")) files.push(full);
  }
  return files;
}

function localeOf(file) {
  const rel = path.relative(root, file).replaceAll("\\", "/");
  return rel.startsWith("en") ? "en" : "cs";
}

function publicPath(file) {
  const rel = path.relative(root, file).replaceAll("\\", "/");
  if (rel === "cs.html") return "/cs";
  if (rel === "en.html") return "/en";
  const locale = rel.startsWith("en/") ? "en" : "cs";
  const rest = rel.replace(/^(?:cs|en)\//, "").replace(/\.html$/, "");
  return `/${locale}/${rest}`;
}

function readerScript(locale) {
  const cs = locale !== "en";
  const guide = cs ? "/cs/pruvodce" : "/en/guide";
  const saved = cs ? "Průvodce je připravený." : "Your guide is ready.";
  const failed = cs ? "Teď to nešlo uložit. Napište na info@vialongevita.com." : "This could not be saved. Write to info@vialongevita.com.";
  const paid = cs ? "Děkujeme. Předplatné se aktivuje po potvrzení platby." : "Thank you. The subscription starts after payment is confirmed.";
  const copied = cs ? "Odkaz je zkopírovaný." : "Link copied.";
  const shopOk = cs ? "Obchod je na tržišti." : "The shop is on the market.";
  return `<script>
(function () {
  if (location.search.indexOf("stav=zaplaceno") >= 0) {
    var banner = document.createElement("p");
    banner.setAttribute("role", "status");
    banner.textContent = ${JSON.stringify(paid)};
    var host = document.querySelector("main, .vlv-issue, body");
    if (host) host.insertBefore(banner, host.firstChild);
  }
  document.addEventListener("click", function (event) {
    var button = event.target.closest("button");
    if (!button || button.closest("[data-vlv-salon]")) return;
    var label = (button.getAttribute("aria-label") || button.textContent || "");
    if (button.dataset.vlvListen === "1" || /Poslechnout|Listen/i.test(label)) {
      event.preventDefault();
      if (!window.speechSynthesis) return;
      if (!button.dataset.vlvListenLabel) button.dataset.vlvListenLabel = button.textContent;
      button.dataset.vlvListen = "1";
      if (window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
        button.textContent = button.dataset.vlvListenLabel;
        return;
      }
      var heading = document.querySelector("h1");
      var root = heading ? heading.parentElement : document.querySelector("article");
      while (root && root !== document.body && root.innerText.length < 180) root = root.parentElement;
      var text = "";
      if (heading && root) {
        var clone = root.cloneNode(true);
        clone.querySelectorAll("nav, form, script, style, header, footer").forEach(function (node) { node.remove(); });
        var plain = clone.innerText.replace(/\\s+/g, " ").trim();
        var start = plain.indexOf(heading.textContent.trim());
        var end = plain.indexOf(${JSON.stringify(cs ? "Související produkty" : "Related products")});
        text = plain.slice(start >= 0 ? start : 0, end > start ? end : plain.length).trim();
      }
      if (!text) return;
      var voice = new SpeechSynthesisUtterance(text.slice(0, 15000));
      voice.lang = ${JSON.stringify(cs ? "cs-CZ" : "en-US")};
      button.textContent = ${JSON.stringify(cs ? "Zastavit" : "Stop")};
      voice.onend = function () { button.textContent = button.dataset.vlvListenLabel; };
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(voice);
    }
    if (/Kopírovat|Copy link|Instagram|Sdílet|Share/i.test(label)) {
      event.preventDefault();
      var done = button;
      navigator.clipboard.writeText(location.href).then(function () {
        done.setAttribute("data-copied", ${JSON.stringify(copied)});
      }).catch(function () {});
    }
  });
  document.querySelectorAll("form").forEach(function (form) {
    var email = form.querySelector("input[type=email], input[name=email]");
    if (email && !form.classList.contains("vlv-market-form") && !form.classList.contains("vlv-lead")) {
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        var value = (email.value || "").trim();
        if (value.indexOf("@") < 0) return;
        var button = form.querySelector("button");
        if (button) button.disabled = true;
        fetch("/api/newsletter/subscribe", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email: value, locale: ${JSON.stringify(locale)}, segment: "public", source: "vialongevita" })
        }).then(function (res) { return res.json().then(function (body) { return { ok: res.ok, body: body }; }); })
          .then(function (result) {
            if (button) button.disabled = false;
            var note = form.querySelector("[data-vlv-note]") || document.createElement("p");
            note.setAttribute("data-vlv-note", "1");
            note.setAttribute("role", "status");
            if (result.ok && result.body.ok) {
              email.value = "";
              note.innerHTML = ${JSON.stringify(saved)} + ' <a href="${guide}">' + ${JSON.stringify(cs ? "Otevřít průvodce" : "Open the guide")} + "</a>";
            } else {
              note.textContent = ${JSON.stringify(failed)};
            }
            form.appendChild(note);
          }).catch(function () { if (button) button.disabled = false; });
      });
    }
    if (form.classList.contains("vlv-market-form")) {
      fetch("/api/magazine/market").then(function (res) { return res.json(); }).then(function (body) {
        var list = document.querySelector(".vlv-market-list, ul");
        (body.shops || []).slice().reverse().forEach(function (shop) {
          if (!list || list.querySelector("a[href='" + shop.href + "']")) return;
          var item = document.createElement("li");
          var title = document.createElement("h2");
          var blurb = document.createElement("p");
          var link = document.createElement("a");
          title.textContent = shop.name;
          blurb.textContent = shop.blurb;
          link.href = shop.href;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.textContent = ${JSON.stringify(cs ? "Do obchodu" : "Visit shop")};
          item.append(document.createElement("p"), title, blurb, link);
          item.firstChild.textContent = "Reklama";
          list.prepend(item);
        });
      }).catch(function () {});
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        var data = new FormData(form);
        fetch("/api/magazine/market", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            name: data.get("name"),
            href: data.get("href"),
            desk: data.get("desk"),
            blurb: data.get("blurb"),
            website: data.get("website")
          })
        }).then(function (res) { return res.json().then(function (body) { return { ok: res.ok, body: body }; }); })
          .then(function (result) {
            var note = form.querySelector("[data-vlv-note]") || document.createElement("p");
            note.setAttribute("data-vlv-note", "1");
            note.setAttribute("role", "status");
            if (result.ok && result.body.shop) {
              var list = document.querySelector(".vlv-market-list, ul");
              if (list) {
                var item = document.createElement("li");
                item.innerHTML = "<p>Reklama</p><h2></h2><p></p><a target=\\"_blank\\" rel=\\"noopener noreferrer\\"></a>";
                item.querySelector("h2").textContent = result.body.shop.name;
                item.querySelector("p:last-of-type").textContent = result.body.shop.blurb;
                var link = item.querySelector("a");
                link.href = result.body.shop.href;
                link.textContent = ${JSON.stringify(cs ? "Do obchodu" : "Visit shop")};
                list.prepend(item);
              }
              form.reset();
              note.textContent = ${JSON.stringify(shopOk)};
            } else {
              note.textContent = (result.body && result.body.error) || ${JSON.stringify(failed)};
            }
            form.appendChild(note);
          });
      });
    }
    if (form.classList.contains("vlv-lead")) {
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        var data = new FormData(form);
        var mail = String(data.get("email") || "");
        var brief = String(data.get("message") || "");
        fetch("/api/vlv/lead", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email: mail, locale: ${JSON.stringify(locale)} })
        });
        location.href = "mailto:info@vialongevita.com?subject=" + encodeURIComponent("ViaLongeVita") + "&body=" + encodeURIComponent(brief + "\\n" + mail);
      });
    }
  });
  if (document.querySelector(".vlv-opening") && location.pathname.indexOf("/en") !== 0) {
    fetch("/api/vlv/live-issue").then(function (r) { return r.ok ? r.json() : null; }).then(function (data) {
      if (!data) return;
      if (data.issue && data.issue.editorial_intro && !document.querySelector(".vlv-monthly-intro")) {
        var open = document.querySelector(".vlv-opening");
        var label = open && open.querySelector(".vlv-section-label");
        if (open) {
          var box = document.createElement("div");
          box.className = "vlv-monthly-intro";
          box.innerHTML = "<h3></h3><p></p>";
          box.querySelector("h3").textContent = data.issue.title || "Úvodník měsíce";
          box.querySelector("p").textContent = data.issue.editorial_intro;
          if (label && label.nextSibling) open.insertBefore(box, label.nextSibling);
          else open.insertBefore(box, open.firstChild);
        }
      }
      if (Array.isArray(data.latest) && data.latest.length) {
        var newsUl = document.querySelector("#vlv-news ul");
        if (newsUl) {
          data.latest.forEach(function (item) {
            if (!item || !item.slug || newsUl.querySelector('a[href*="' + item.slug + '"]')) return;
            var li = document.createElement("li");
            var a = document.createElement("a");
            a.href = "/cs/article/" + encodeURIComponent(item.slug);
            a.textContent = item.title;
            li.appendChild(a);
            newsUl.insertBefore(li, newsUl.firstChild);
          });
        }
      }
    }).catch(function () {});
  }
})();
</script>`;
}

function checkoutLinks(html, locale) {
  return html.replace(/<button(\s[^>]*?)>([\s\S]*?)<\/button>/gi, (full, attrs, inner) => {
    const text = inner.replace(/<[^>]+>/g, " ");
    const year = /Ročně|\/ rok|\/ year|Yearly|per year/i.test(text);
    const month = /Měsíčně|\/ měsíc|\/ month|Monthly|per month/i.test(text);
    if (!year && !month) return full;
    const interval = year && !month ? "year" : "month";
    return `<a${attrs} href="/api/vlv/checkout?interval=${interval}&locale=${locale}">${inner}</a>`;
  });
}

function copyFixes(html) {
  return html
    .replaceAll("what a international", "what an international")
    .replaceAll("Číst dál bez reklam", "Předplatné Redakce")
    .replaceAll("Keep reading without ads", "Editorial subscription")
    .replaceAll("Tento prostor je k rezervaci", "Označená inzerce")
    .replaceAll("This slot is available", "Labeled advertising")
    .replaceAll("Book this space", "Advertising")
    .replace(
      /Tarif Redakce 25 Kč měsíčně nebo 250 Kč za rok \(v zahraničí 1 € \/ 10 €\), platba ihned\. Tipy v článcích zůstávají dobrovolné — toto není VIP členství\.(?:\s|<!-- -->)*25,00\s*Kč(?:\s|<!-- -->)*\./g,
      "Cena je 25 Kč měsíčně nebo 250 Kč ročně. Zrušit jde kdykoli."
    )
    .replaceAll(
      "Editorial plan US$1.09 / €1 / $1 a month, or US$10.87 / €10 a year, billed now. Article tips stay voluntary — this is not a VIP club.<!-- --> <!-- -->US$1.00<!-- -->.",
      "US$1 a month or US$10 a year. Cancel any time."
    )
    .replaceAll(
      "Obsah připravila redakce MedScopeGlobal.com — odborně zpracovaný zdravotní materiál pro veřejnost. Při zdravotních rozhodnutích se vždy obraťte na lékaře.",
      "Text připravila redakce ViaLongeVita. Je vzdělávací a nenahrazuje vyšetření ani radu lékaře."
    )
    .replaceAll(
      "Prepared by the MedScopeGlobal.com editorial team — educational health content for the public. Always consult a physician for personal medical decisions.",
      "Prepared by the ViaLongeVita desk. It is educational and does not replace a clinician."
    )
    .replaceAll("Kontakt | MedScopeGlobal", "Kontakt | ViaLongeVita")
    .replaceAll("O nás | MedScopeGlobal", "O nás | ViaLongeVita")
    .replaceAll('content="MedScopeGlobal"', 'content="ViaLongeVita"')
    .replaceAll(
      "Zadejte svůj e-mail a získejte zdarma PDF průvodce: 5 vědecky ověřených návyků pro hluboký spánek a dlouhověkost + 1× týdně souhrn nových studií.",
      'Pět návyků pro spánek a zdravé roky je <a href="/cs/pruvodce">otevřených hned</a>. E-mail nechte, jen pokud chcete vědět o dalším čísle.'
    )
    .replaceAll(
      "Enter your email and get a free PDF guide: 5 evidence-based habits for deep sleep and longevity, plus a weekly digest of new studies.",
      'Five habits for sleep and healthspan are <a href="/en/guide">open now</a>. Leave an email only if you want to hear when the next issue is out.'
    )
    .replaceAll("Získat průvodce zdarma", "Chci vědět o dalším čísle")
    .replaceAll("Get the free guide", "Tell me when the next issue is out")
    .replaceAll(
      "E-mail použijeme jen k odeslání průvodce a týdenního souhrnu. Odhlášení je v každém vydání.",
      "Průvodce je na stránce hned. E-mail použijeme jen pro zprávu o dalším čísle. Odhlášení je v každém vydání."
    )
    .replaceAll(
      "We use the address only to send the guide and the weekly digest. Unsubscribe in every issue.",
      "The guide is on the page now. We use the address only to say when the next issue is out. Unsubscribe in every issue."
    )
    .replaceAll(
      "Redakce otevře celé číslo a nástroje, které z textu dělají postup.",
      "Předplatné otevírá protokol a deník. Články tohoto čísla jsou ke čtení hned."
    )
    .replaceAll(
      "Editorial opens the whole issue and the tools that turn a story into a routine.",
      "The subscription opens the protocol and the journal. Stories in this issue are free to read."
    )
    .replaceAll(
      "Neomezený přístup ke všem článkům a praktickým protokolům krok za krokem — spánek, GLP-1, silový trénink a výživa.",
      "Protokol krok za krokem ke spánku, síle a talíři. Články v čísle zůstávají otevřené."
    )
    .replaceAll(
      "Unlimited access to every article and step-by-step protocols — sleep, GLP-1, strength training and nutrition.",
      "A step-by-step protocol for sleep, strength and the plate. Stories in the issue stay open."
    )
    .replaceAll("Plný přístup k osobnímu wellness deníku MediFlow.", "Osobní deník návyků MediFlow, vedený česky.")
    .replaceAll("Full access to the personal wellness journal MediFlow.", "A personal habit journal in MediFlow.")
    .replace(/<li>[^<]*MeDipacient[^<]*<\/li>/g, "")
    .replaceAll(" a přehled zdravotních zpráv MeDipacient", "")
    .replaceAll(", the MediFlow habit journal, and MeDipacient health reports", " and the MediFlow habit journal")
    .replaceAll(", the MediFlow habit journal, and MeDipacient health summaries", " and the MediFlow habit journal")
    .replaceAll("MediFlow, VIP protokoly, MeDipacient a ", "MediFlow, VIP protokoly a ")
    .replaceAll("MediFlow, VIP protocols, MeDipacient and ", "MediFlow, VIP protocols and ")
    .replaceAll(" · MeDipacient", "")
    .replace(/<a[^>]*href="[^"]*(?:\/app\/pacient|\/medipacient)[^"]*"[^>]*>[\s\S]*?<\/a>/gi, "")
    .replaceAll("ne jako senior aerobics z reklamy", "ne jako rozcvička z reklamy")
    .replaceAll("Psychická pohoda není motivace z reels. Burnout, úzkost", "Psychická pohoda není motivace z krátkých videí. Vyhoření, úzkost")
    .replaceAll("HRV, hloubku", "tep, hloubku")
    .replaceAll("Native banner u čtenářů", "Označený pruh u čtenářů")
    .replaceAll("u textů o sarkopenii a stárnutí", "u textů o úbytku svalů a stárnutí")
    .replaceAll("https://medscopeglobal.com/cs/article/", "https://vialongevita.com/cs/article/")
    .replaceAll("https://medscopeglobal.com/en/article/", "https://vialongevita.com/en/article/")
    .replaceAll("https%3A%2F%2Fmedscopeglobal.com%2Fcs%2Farticle%2F", "https%3A%2F%2Fvialongevita.com%2Fcs%2Farticle%2F")
    .replaceAll("https%3A%2F%2Fmedscopeglobal.com%2Fen%2Farticle%2F", "https%3A%2F%2Fvialongevita.com%2Fen%2Farticle%2F")
    .replace(/<a[^>]*#ordinace[^>]*>[\s\S]*?<\/a>/gi, "")
    .replaceAll("Pro partnery a lékaře", "Pro partnery")
    .replaceAll("For partners and physicians", "For partners")
    .replace(/OrdiZapis/gi, "redakční nástroje")
    .replace(
      /MediFlow, VIP protokoly a redakční nástroje\. Evidence-based obsah ve (\d+) jazycích\. redakční nástroje 14 dní zdarma\. Magazín Redakce od 25 Kč\./g,
      "Deník návyků MediFlow a VIP protokoly. Ověřený obsah ve $1 jazycích. Předplatné Redakce od 25 Kč měsíčně."
    )
    .replace(
      /MediFlow, VIP protocols and redakční nástroje\. Evidence-based content in (\d+) languages\. redakční nástroje 14 days free\. Editorial from 25 CZK\./g,
      "MediFlow habit journal and VIP protocols. Evidence-based content in $1 languages. Editorial subscription from 25 CZK a month."
    );
}

function readerPhotos(html) {
  return html
    .replace(/src="(\/assets\/covers\/)calm-2\.webp(\?[^"]*)?" alt="Zdravý spánek/g, 'src="$1sleep.webp$2" alt="Zdravý spánek')
    .replace(/src="(\/assets\/covers\/)walk\.webp(\?[^"]*)?" alt="([^"]*pětašedesátce[^"]*)"/g, 'src="$1seniors.webp$2" alt="$3"');
}

function oneProductBlock(html, file) {
  let kept = false;
  html = html.replace(/<section class="my-[48] rounded-2xl[\s\S]*?<\/section>/g, (block) => {
    if (!block.includes("Související produkty") && !block.includes("Related products")) return block;
    if (kept) return "";
    kept = true;
    return block;
  });
  if (file.includes("spanek") || file.includes("sleep")) {
    html = html.replace(/<a\b[^>]*href="\/go\/omega-3[^"]*"[^>]*>[\s\S]*?<\/a>/g, "");
  }
  return html;
}

function readerMarket(html) {
  if (!html.includes("vlv-stall")) return html;
  return html.replace(/<li class="vlv-stall">[\s\S]*?<\/li>/g, (item) =>
    /Magnesium|Vitamin D|Elektrolyt|Retinol|Omega|Kolagen|Kreatin|Collagen|Creatine|Electrolyte|glycin/i.test(item) ? "" : item
  );
}

const DROP_SLUGS = new Set([
  "verejnost-zivotni-styl-zdravy-spanek",
  "verejnost-zivotni-styl-vyziva-bez-extremu",
  "demo-dlouhovekost-healthspan-zaklady",
  "demo-novinky-prevence-v-cesku",
]);
const LEAD_SLUGS = [
  "spanek-rezim-hygiena",
  "healthspan-sleep",
  "pohyb-sila-rovnovaha-seniori",
  "movement-strength",
  "pohyb-chuze-sila",
  "joga-zada-klid",
  "yoga-mobility",
  "vyziva-stredomorsky-talir",
  "stres-odolnost",
];

function reshapeIssue(html) {
  if (!html.includes('class="vlv-opening"')) return html;
  const blocks = [...html.matchAll(/<article class="group[\s\S]*?<\/article>/g)].map((match) => match[0]);
  const bySlug = new Map();
  for (const block of blocks) {
    const slug = block.match(/href="\/(?:cs|en)\/article\/([^"?]+)/)?.[1];
    if (slug && !bySlug.has(slug)) bySlug.set(slug, block);
  }
  const lead = LEAD_SLUGS.map((part) => [...bySlug.keys()].find((slug) => slug.includes(part))).find(Boolean);
  if (lead && bySlug.get(lead)) {
    const openAt = html.indexOf('class="vlv-opening"');
    const first = html.indexOf("<article", openAt);
    const end = html.indexOf("</article>", first);
    if (first > openAt && end > first) html = html.slice(0, first) + bySlug.get(lead) + html.slice(end + "</article>".length);
  }
  const seen = new Set();
  const toc = [];
  html = html.replace(/<article class="group[\s\S]*?<\/article>/g, (block) => {
    const slug = block.match(/href="\/(?:cs|en)\/article\/([^"?]+)/)?.[1] || "";
    if (DROP_SLUGS.has(slug) || seen.has(slug)) return "";
    seen.add(slug);
    const href = block.match(/href="(\/(?:cs|en)\/article\/[^"]+)"/)?.[1];
    const title = block.match(/<h2[^>]*>([\s\S]*?)<\/h2>/)?.[1]?.replace(/<[^>]+>/g, "").trim();
    if (href && title) toc.push({ href, title });
    return block;
  });
  const news = html.match(/id="vlv-news"[\s\S]*?<\/ul>/)?.[0] || "";
  for (const link of news.matchAll(/<a href="([^"]+)">([\s\S]*?)<\/a>/g)) {
    const href = link[1];
    const slug = href.match(/\/article\/([^"?]+)/)?.[1] || "";
    const title = link[2].replace(/<[^>]+>/g, "").trim();
    if (!slug || DROP_SLUGS.has(slug) || toc.some((item) => item.href.includes(slug))) continue;
    if (LEAD_SLUGS.some((part) => slug.includes(part))) toc.splice(Math.min(4, toc.length), 0, { href, title });
  }
  if (toc.length) {
    let used = false;
    html = html.replace(/<ol>[\s\S]*?<\/ol>/, (ol) => {
      if (used) return ol;
      used = true;
      const items = toc.slice(0, 8).map((item, index) => `<li><a href="${item.href}"><span>${String(index + 1).padStart(2, "0")}</span><span>${item.title}</span></a></li>`).join("");
      return `<ol>${items}</ol>`;
    });
  }
  return html;
}

function partnerLinks(html, locale) {
  const ads = `/${locale}/inzerce`;
  const partners = `/${locale}/partneri`;
  return html
    .replaceAll("https://medscopeglobal.com/academy/marketplace", partners)
    .replaceAll("https://medscopeglobal.com/lekari/dokumentace", `${partners}#ordinace`)
    .replaceAll(`/${locale}/firmy/reklama/nova`, ads)
    .replaceAll(`/${locale}/inzerce/formular?from=article-footer`, ads);
}

function magazineLinkFixes(html, locale) {
  const cs = locale !== "en";
  const mission = cs
    ? `<h2>Naše mise</h2><p>ViaLongeVita je čtenářský magazín o zdraví, spánku, pohybu a zdravém stárnutí. Každé číslo vychází z ověřených zdrojů a každý článek je srozumitelný bez odborného slovníku.</p><h2>Pro koho píšeme</h2><p>Pro každého, kdo chce žít déle ve zdraví — bez strašení, bez zázračných doplňků a s jasnou radou, kdy je čas zajít k lékaři.</p></div>`
    : `<h2>Our mission</h2><p>ViaLongeVita is a reader magazine about health, sleep, movement and ageing well. Every issue is built on verified sources and every article reads without medical jargon.</p><h2>Who we write for</h2><p>For anyone who wants more healthy years — no scare stories, no miracle supplements, and a clear note on when to see a doctor.</p></div>`;
  const brand = cs
    ? `<h2>Nezávislost redakce</h2><p>ViaLongeVita je nezávislý magazín na vialongevita.com. Nejsme spřízněni s Medscape, WebMD ani s jinými zahraničními portály s podobným názvem.</p>`
    : `<h2>Editorial independence</h2><p>ViaLongeVita is an independent magazine on vialongevita.com. We are not affiliated with Medscape, WebMD or other similarly named foreign portals.</p>`;
  return html
    .replace(/<h2>(?:Naše mise|Our mission)<\/h2>[\s\S]*?<\/div><div class="mt-6 grid gap-3 sm:grid-cols-2">[\s\S]*?<\/a><\/div>/, mission)
    .replace(/<h2>[^<]*<\/h2><p>[^<]*Medscape[\s\S]*?<\/p>/, brand)
    .replace(/href="(?:\/(?:cs|en))?\/znacka"/g, 'href="https://medscopeglobal.com/znacka" rel="noopener"')
    .replace(/<a\b[^>]*href="\/(?:cs|en)\/submit-research"[^>]*>[\s\S]*?<\/a>/g, "")
    .replace(/(<a\b[^>]*href=")\/(?:cs|en)\/pricing("[^>]*>)[^<]*/g, `$1/${locale}/predplatne$2${cs ? "Předplatné" : "Subscription"}`)
    .replace(/href="\/category\/[^"]*"([^>]*>)([^<]+)/g, (_, rest, label) => `href="/${locale}/search?z=vlv&amp;q=${encodeURIComponent(label.trim())}"${rest}${label}`);
}

const VLV_TERMS = {
  cs: {
    crumb: "Domů",
    title: "Obchodní podmínky",
    lead: "Platné pro čtenáře a předplatitele magazínu ViaLongeVita na vialongevita.com. Účinné od 22. 11. 2026.",
    sections: [
      ["1. Úvodní ustanovení", [
        "Tyto obchodní podmínky upravují vztah mezi provozovatelem (Al Synaptica Research Institute s.r.o., IČO 06024963, sp. zn. C 70336/KSOS) magazínu ViaLongeVita na doméně vialongevita.com a jeho čtenáři a předplatiteli. ViaLongeVita je online magazín o zdraví, spánku, pohybu, výživě a zdravém stárnutí. Používáním magazínu souhlasíte s těmito podmínkami.",
        "Stejný provozovatel vydává také MedScopeGlobal.com. Tato služba se řídí vlastními podmínkami zveřejněnými na své doméně.",
      ]],
      ["2. Obsah zdarma a Předplatné Redakce", [
        "Články aktuálního čísla, vyhledávání a kvízy v Salonu jsou ke čtení zdarma a bez registrace.",
        "Předplatné Redakce stojí 25 Kč měsíčně nebo 250 Kč ročně, včetně případné DPH. Otevírá redakční protokoly krok za krokem a osobní deník návyků MediFlow.",
        "Platby zpracovává Stripe. Předplatné se automaticky obnovuje na další období, dokud ho nezrušíte. Zrušení pošlete na info@vialongevita.com nejpozději 24 hodin před koncem zaplaceného období. Přístup trvá do konce období, které jste již zaplatili.",
        "Měna: CZK. Doklad o platbě přichází elektronicky na e-mail zadaný při platbě.",
      ]],
      ["3. Odstoupení od smlouvy", [
        "Spotřebitel může od smlouvy uzavřené na dálku odstoupit do 14 dnů od jejího uzavření. Pokud jste výslovně požádali o okamžité zpřístupnění digitálního obsahu a byli jste poučeni, že tím právo na odstoupení zaniká, právo na odstoupení zaniká zpřístupněním obsahu. Tím nejsou dotčena vaše další práva ze zákona.",
      ]],
      ["4. Povaha obsahu a odpovědnost", [
        "Obsah ViaLongeVita slouží ke vzdělávání a obecné informovanosti. Nepředstavuje lékařskou radu, diagnózu ani léčbu a nenahrazuje vyšetření. Při náhlých potížích volejte 155 nebo 112.",
        "Část článků připravuje redakce s pomocí nástrojů umělé inteligence z veřejně dostupných ověřených zdrojů. U článku je vždy uveden zdroj. Provozovatel nenese odpovědnost za rozhodnutí učiněná výhradně na základě obsahu magazínu.",
        "Kvízy v Salonu jsou čtenářská zábava se vzdělávacím komentářem. Výsledek kvízu není hodnocením zdravotního stavu.",
      ]],
      ["5. Tržiště, partneři a reklama", [
        "Tržiště a některé odkazy v článcích vedou do partnerských obchodů. Za nákup přes takový odkaz může provozovatel získat provizi; cenu pro vás to nemění. Kupní smlouvu uzavíráte přímo s daným obchodem a řídí se jeho podmínkami.",
        "Partnerská a reklamní sdělení jsou v magazínu označena. Redakční výběr témat na nich nezávisí.",
      ]],
      ["6. Dostupnost a reklamace", [
        "Magazín poskytujeme v režimu „tak jak je“ a usilujeme o jeho nepřetržitou dostupnost s výjimkou plánované údržby.",
        "Reklamace předplatného nebo technických problémů posílejte na info@vialongevita.com nebo volejte +420 736 532 952. Vyřídíme je do 14 pracovních dnů, nejpozději však ve lhůtě 30 dnů stanovené zákonem.",
      ]],
      ["7. Ukončení přístupu", [
        "Předplatné můžete kdykoli zrušit postupem podle článku 2. Provozovatel může přístup k předplatnému pozastavit při porušení těchto podmínek, zneužití služby nebo obcházení technické ochrany.",
      ]],
      ["8. Autorská práva a značka", [
        "Texty, ilustrace, kvízy a design magazínu jsou chráněny autorským právem. Krátké citace s uvedením zdroje a odkazem na vialongevita.com jsou vítány. Hromadné stahování, další šíření nebo komerční využití bez písemného souhlasu provozovatele nejsou dovoleny.",
        "Označení ViaLongeVita a doména vialongevita.com patří provozovateli. ViaLongeVita není spřízněna s Medscape, WebMD ani jinými portály s podobným názvem.",
      ]],
      ["9. Závěrečná ustanovení", [
        "Ochranu osobních údajů popisuje stránka Ochrana soukromí. Provozovatel může podmínky změnit; nové znění zveřejní na této stránce s datem účinnosti a předplatitele o podstatné změně předem informuje e-mailem.",
        "Rozhodné právo: právní řád České republiky. Příslušnost soudů: soudy ČR, není-li kogentní úpravou stanoveno jinak (zejména u spotřebitelů). Spotřebitel se může obrátit také na Českou obchodní inspekci (www.coi.cz) jako subjekt mimosoudního řešení sporů.",
      ]],
    ],
  },
  en: {
    crumb: "Home",
    title: "Terms of use",
    lead: "For readers and subscribers of the ViaLongeVita magazine on vialongevita.com. Effective 22 November 2026. This is an English translation; the Czech version is legally binding.",
    sections: [
      ["1. Introduction", [
        "These terms govern the relationship between the operator (Al Synaptica Research Institute s.r.o., company ID 06024963, file C 70336/KSOS) of the ViaLongeVita magazine on vialongevita.com and its readers and subscribers. ViaLongeVita is an online magazine about health, sleep, movement, nutrition and ageing well. By using the magazine you agree to these terms.",
        "The same operator also publishes MedScopeGlobal.com, which is governed by its own terms published on its domain.",
      ]],
      ["2. Free content and the Desk subscription", [
        "Articles in the current issue, search and the Salon quizzes are free to read without registration.",
        "The Desk subscription in the English edition costs USD 1 per month or USD 10 per year (the Czech edition charges CZK 25 or CZK 250), including any VAT. It unlocks step-by-step desk protocols and the personal MediFlow habit journal.",
        "Payments are processed by Stripe. The subscription renews automatically until you cancel it. Send your cancellation to info@vialongevita.com at least 24 hours before the end of the paid period. Access continues until the end of the period you have already paid for.",
        "Currency: USD in the English edition, CZK in the Czech edition. The receipt is sent electronically to the e-mail address entered at checkout.",
      ]],
      ["3. Right of withdrawal", [
        "A consumer may withdraw from a distance contract within 14 days of concluding it. If you expressly asked for immediate access to digital content and were informed that this ends the right of withdrawal, the right ends once the content is made available. Your other statutory rights are not affected.",
      ]],
      ["4. Nature of the content and liability", [
        "ViaLongeVita content is for education and general information. It is not medical advice, diagnosis or treatment and does not replace an examination. In an emergency call 112.",
        "Some articles are prepared by the desk with the help of artificial intelligence tools from publicly available verified sources. The source is always stated with the article. The operator is not liable for decisions made solely on the basis of the magazine's content.",
        "The Salon quizzes are reader entertainment with educational commentary. A quiz result is not an assessment of your health.",
      ]],
      ["5. Marketplace, partners and advertising", [
        "The Marketplace and some links in articles lead to partner shops. The operator may earn a commission on purchases made through such links; this does not change your price. You enter into the purchase contract directly with the shop under its own terms.",
        "Partner and advertising messages are labelled in the magazine. The editorial choice of topics does not depend on them.",
      ]],
      ["6. Availability and complaints", [
        "The magazine is provided “as is” and we aim to keep it continuously available, except for planned maintenance.",
        "Send complaints about the subscription or technical problems to info@vialongevita.com or call +420 736 532 952. We handle them within 14 working days and in any case within the 30-day statutory period.",
      ]],
      ["7. Ending access", [
        "You can cancel the subscription at any time as described in section 2. The operator may suspend subscription access in case of a breach of these terms, misuse of the service or circumvention of technical protection.",
      ]],
      ["8. Copyright and brand", [
        "The magazine's texts, illustrations, quizzes and design are protected by copyright. Short quotations with attribution and a link to vialongevita.com are welcome. Bulk downloading, redistribution or commercial use without the operator's written consent are not permitted.",
        "The ViaLongeVita name and the vialongevita.com domain belong to the operator. ViaLongeVita is not affiliated with Medscape, WebMD or other similarly named portals.",
      ]],
      ["9. Final provisions", [
        "The Privacy page describes how personal data are protected. The operator may change these terms; the new version will be published on this page with its effective date, and subscribers will be told about any material change by e-mail in advance.",
        "Governing law: the law of the Czech Republic. Jurisdiction: Czech courts, unless mandatory rules provide otherwise (in particular for consumers). Consumers may also turn to the Czech Trade Inspection Authority (www.coi.cz) for out-of-court dispute resolution.",
      ]],
    ],
  },
};

function vlvTermsPage(html, locale) {
  const t = VLV_TERMS[locale === "en" ? "en" : "cs"];
  const linkify = (text) =>
    text
      .replace(/info@vialongevita\.com/g, '<a href="mailto:info@vialongevita.com">info@vialongevita.com</a>')
      .replace(/Ochrana soukromí|The Privacy page/, (m) => `<a href="/${locale}/privacy">${m}</a>`)
      .replace(/www\.coi\.cz/, '<a href="https://www.coi.cz" rel="noopener noreferrer" target="_blank">www.coi.cz</a>');
  const body = t.sections
    .map(([heading, paragraphs]) => `<h2>${heading}</h2>${paragraphs.map((p) => `<p>${linkify(p)}</p>`).join("")}`)
    .join("");
  const article = `<article class="mx-auto max-w-3xl px-4 py-12 sm:px-6" data-vlv-terms="1"><nav aria-label="Breadcrumb" class="mb-6 text-sm text-muted-foreground"><a class="hover:text-foreground" href="/${locale}">${t.crumb}</a><span class="mx-2">/</span><span class="text-foreground">${t.title}</span></nav><header class="mb-10"><h1 class="font-display text-3xl font-bold text-medical-navy sm:text-4xl">${t.title}</h1><p class="mt-3 text-lg text-muted-foreground">${t.lead}</p></header><div class="prose prose-slate max-w-none prose-headings:font-display prose-headings:text-medical-navy">${body}</div></article>`;
  return html
    .replace(/<article class="mx-auto max-w-3xl px-4 py-12 sm:px-6"[^>]*>[\s\S]*?<\/article>/, () => article)
    .replace(/(<meta name="description" content=")[^"]*"/, `$1${t.lead.replace(/"/g, "&quot;")}"`);
}

function shell(locale, title, body) {
  const cs = locale !== "en";
  const home = cs ? "/cs" : "/en";
  const footer = `<footer class="vlv-site-footer"><p class="vlv-footer-brand">ViaLongeVita</p><p class="vlv-domain">vialongevita.com</p><nav aria-label="TikTok"><a href="https://www.tiktok.com/tag/vialongevita" target="_blank" rel="noopener noreferrer">${cs ? "TikTok #vialongevita" : "TikTok #vialongevita"}</a> <a href="https://www.tiktok.com/@vialongevita" target="_blank" rel="noopener noreferrer">@vialongevita</a></nav><p class="vlv-fine">${cs ? "Provozuje Al Synaptica Research Institute s.r.o. na vialongevita.com. Portál MedScopeGlobal.com je stejného vydavatele." : "Published by Al Synaptica Research Institute s.r.o. on vialongevita.com. MedScopeGlobal.com is the same publisher’s portal."}</p></footer>`;
  return `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${css}<title>${title}</title></head><body class="vlv-issue"><header class="vlv-site-header"><div class="vlv-brandbar"><a class="vlv-wordmark" href="${home}" aria-label="ViaLongeVita"><span><strong>ViaLongeVita</strong><small>vialongevita.com</small></span></a></div><nav aria-label="ViaLongeVita"><a href="${home}">${cs ? "Aktuální číslo" : "Current issue"}</a><a href="${home}/vialongevita/protokoly">${cs ? "Návod na dlouhověkost" : "Longevity guide"}</a><a href="${home}/vialongevita/trziste">${cs ? "Tržiště" : "Market"}</a><a href="${home}/vialongevita/salon">Salon</a><a href="${home}/search">${cs ? "Hledat" : "Search"}</a></nav></header><main class="vlv-sheet">${body}</main>${footer}${readerScript(locale)}</body></html>`;
}

function salonIndexPage(html, locale) {
  return html
    .replace(/<style data-vlv-salon-css="1">[\s\S]*?<\/style>/g, "")
    .replace(/<script data-vlv-salon="1">[\s\S]*?<\/script>/g, "")
    .replace(/<p class="vlv-salon-lead">[\s\S]*?<\/p>/, `<p class="vlv-salon-lead">${salonLead(locale)}</p>`)
    .replace(/<ol class="vlv-salon-(?:list|grid)"[^>]*>[\s\S]*?<\/ol>/, () => salonIndexMarkup(locale))
    .replace("</body>", `${SALON_CSS}</body>`);
}

function writePage(locale, name, title, body) {
  const dest = path.join(root, locale, name);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, shell(locale, title, body));
}

const files = walk(root);
const articles = new Set(
  files
    .filter((file) => file.includes(`${path.sep}article${path.sep}`))
    .map((file) => path.basename(file, ".html"))
);

const MONETIZE_CSS = `<style data-vlv-css="1">.vlv-news a{display:block}.vlv-monthly-intro{margin:.75rem 0 1rem;padding:.95rem 1.05rem;border-left:3px solid #8a6a2f;background:#f6f1e7}.vlv-monthly-intro h3{margin:0;font-family:Georgia,serif;font-size:1.2rem;color:#1c140c}.vlv-monthly-intro p{margin:.4rem 0 0;font-size:.94rem;line-height:1.55;color:#3d3126}.vlv-sponsor-strip{display:flex;flex-direction:column;gap:.65rem;margin:1.2rem 0;padding:.95rem 1.1rem;background:#f6f1e7;border:1px solid #eadfce;border-left:3px solid #8a6a2f}.vlv-sponsor-title{margin:.35rem 0 0;font-family:Georgia,serif;font-size:1.02rem;color:#1c140c}.vlv-sponsor-tagline{margin:.2rem 0 0;font-size:.86rem;line-height:1.5;color:#4a3b2a}.vlv-sponsor-cta{align-self:flex-start;border-bottom:1px solid #8a6a2f;color:#1c140c;font-size:.76rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;text-decoration:none}.vlv-protocol{margin:1.8rem 0;padding:1.25rem 1.15rem;background:#fbf7ef;border:1px solid #d9cbb6;border-top:3px solid #1c140c}.vlv-protocol h2{margin:.35rem 0 0;font-family:Georgia,serif;font-size:1.35rem;color:#1c140c}.vlv-protocol-preview{margin-top:.85rem;padding:.85rem .95rem;background:#f6f1e7;border:1px solid #eadfce}.vlv-protocol-blur{margin-top:.45rem;filter:blur(4px);user-select:none;pointer-events:none;opacity:.65}.vlv-protocol-actions{display:flex;flex-wrap:wrap;gap:.55rem;margin-top:.85rem}.vlv-btn-primary{display:inline-block;background:#1c140c;color:#fbf7ef!important;border:1px solid #1c140c;padding:.58rem .92rem;font-size:.78rem;font-weight:700;text-decoration:none}.vlv-btn-secondary{display:inline-block;background:transparent;color:#1c140c!important;border:1px solid #1c140c;padding:.58rem .92rem;font-size:.78rem;font-weight:700;text-decoration:none}.vlv-context-widget{margin:1.8rem 0;padding:1.15rem;background:#f6f1e7;border:1px solid #eadfce}.vlv-context-grid{display:grid;gap:.75rem;margin-top:.8rem}.vlv-context-card{background:#fbf7ef;border:1px solid #eadfce;padding:.85rem .95rem}.vlv-context-card.vlv-context-salon{border-left:3px solid #8a6a2f}.vlv-context-badge{display:block;font-size:.66rem;letter-spacing:.12em;text-transform:uppercase;color:#8a6a2f}.vlv-context-card h3{margin:.3rem 0 0;font-family:Georgia,serif;font-size:1.05rem;color:#1c140c}.vlv-context-card p{margin:.3rem 0 0;font-size:.86rem;line-height:1.48;color:#3d3126}.vlv-context-link{display:inline-block;margin-top:.55rem;border-bottom:1px solid #8a6a2f;color:#1c140c;font-size:.75rem;font-weight:700;letter-spacing:.05em;text-transform:uppercase;text-decoration:none}.vlv-lead-bar{margin:1.8rem 0;padding:1.2rem;background:#f6f1e7;border:1px solid #d9cbb6}.vlv-lead-bar h2{margin:.3rem 0 0;font-family:Georgia,serif;font-size:1.28rem;color:#1c140c}.vlv-lead-row{display:flex;flex-wrap:wrap;gap:.55rem;margin-top:.7rem}.vlv-lead-row input{flex:1 1 13rem;border:1px solid #cfc0a8;background:#fffdf8;color:#1c140c;padding:.58rem .78rem;font-size:.9rem}.vlv-lead-row button{border:1px solid #1c140c;background:#1c140c;color:#fbf7ef;padding:.6rem .95rem;font-size:.76rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;cursor:pointer}.vlv-paid-mock{display:grid;gap:.75rem;margin:1rem 0}.vlv-mock-protocol,.vlv-mock-journal{background:#fffdf8;border:1px solid #eadfce;padding:.85rem .95rem}.vlv-mock-label{margin:0;font-size:.68rem;letter-spacing:.1em;text-transform:uppercase;color:#8a6a2f}.vlv-mock-step{margin:.4rem 0 0;font-family:Georgia,serif;font-size:.98rem;line-height:1.5;color:#1c140c}.vlv-mock-checks{list-style:none;margin:.55rem 0 0;padding:0;display:grid;gap:.4rem}.vlv-mock-checks li{display:flex;align-items:center;gap:.55rem;font-size:.92rem}.vlv-check{width:1.05rem;height:1.05rem;border:1.5px solid #8a6a2f;border-radius:2px;display:inline-block;flex:0 0 auto}.vlv-check.is-on{background:#8a6a2f;box-shadow:inset 0 0 0 2px #fffdf8}.vlv-mock-note{margin:.55rem 0 0;font-size:.8rem;color:#5a4a36}.vlv-sub .vlv-paid-mock{margin-top:1rem}@media(min-width:720px){.vlv-sponsor-strip{flex-direction:row;align-items:center;justify-content:space-between}.vlv-context-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.vlv-paid-mock{grid-template-columns:1.2fr .8fr}}</style>`;

function articleMonetizationBlocks(file, locale) {
  const cs = locale !== "en";
  const slug = path.basename(file, ".html").toLowerCase();
  const isSleep = /spanek|sleep|stres/.test(slug);
  const isMove = /pohyb|joga|yoga|movement|seniori|fall/.test(slug);
  const isFood = /vyziva|talir|glp1|food/.test(slug);
  const rubric = isSleep
    ? cs ? "Spánek" : "Sleep"
    : isMove
      ? cs ? "Pohyb" : "Movement"
      : isFood
        ? cs ? "Jídlo" : "Food"
        : cs ? "Prevence" : "Prevention";
  const tools = isSleep
    ? [
        [cs ? "Maska na spaní" : "Sleep mask", cs ? "Tma v ložnici bez elektroniky a zbytečných doplňků." : "Bedroom darkness without supplement hype.", `/go/sleep-mask?locale=${locale}`],
        [cs ? "Světelný budík" : "Sunrise alarm", cs ? "Pozvolné ranní světlo pro pevnější vstávání." : "Gradual morning light for a steadier wake time.", `/go/sunrise-alarm?locale=${locale}`],
      ]
    : isMove
      ? [
          [cs ? "Odporové gumy" : "Resistance bands", cs ? "Dva silové bloky týdně doma bez nutné posilovny." : "Two weekly strength sessions at home.", `/go/resistance-bands?locale=${locale}`],
          [cs ? "Podložka na jógu" : "Yoga mat", cs ? "Stabilní plocha pro záda, mobilitu a rovnováhu." : "Stable surface for mobility and balance.", `/go/yoga-mat?locale=${locale}`],
        ]
      : [
          [cs ? "Kuchyňská váha" : "Kitchen scale", cs ? "Orientační přehled porce bílkovin a příloh." : "Practical weekday plate portions.", `/go/kitchen-scale?locale=${locale}`],
          [cs ? "Skleněná lahev" : "Glass water bottle", cs ? "Pravidelný pitný režim po ruce během dne." : "Simple daily hydration on your desk.", `/go/glass-water-bottle?locale=${locale}`],
        ];
  const salonSlug = isMove ? "anatomie-systemy" : isFood || isSleep ? "fyziologie-homeostaza" : "klinicke-obory";
  const salonName = isMove
    ? cs ? "Tělo, které nosíte" : "The body you live in"
    : isFood || isSleep
      ? cs ? "Rovnováha" : "Balance"
      : cs ? "Mapa péče" : "A map of care";
  const salonStats = salonQuizStats(salonSlug);
  const salonMeta = salonQuizMetaLabel(salonStats.questions, salonStats.minutes, locale);
  const monthPrice = cs ? "25 Kč měsíčně nebo 250 Kč ročně" : "$1/month or $10/year";
  const guideHref = cs ? "/cs/pruvodce" : "/en/guide";

  const mock = paidPreviewMockups(locale, slug);
  const lead = `<section class="vlv-lead-bar"><p class="vlv-kicker">${cs ? "Průvodce do e-mailu" : "Guide by e-mail"}</p><h2>${cs ? "Pět návyků pro spánek a zdravé roky" : "Five habits for sleep and healthy years"}</h2><p>${cs ? `Stručný přehled bez doplňků je <a href="${guideHref}">otevřený hned</a>. E-mail nechte, pokud chcete průvodce i upozornění na nové číslo.` : `The short guide is <a href="${guideHref}">open now</a>. Leave an e-mail for the guide reminder and next issue.`}</p><form class="vlv-lead-row"><input type="email" name="email" required placeholder="${cs ? "váš@email.cz" : "you@example.com"}"><button type="submit">${cs ? "Chci průvodce e-mailem" : "Send me the guide"}</button></form></section>`;
  return `<div data-vlv-monetize="1">
<aside class="vlv-sponsor-strip"><div><span class="vlv-ad-flag">${cs ? "Inzerce · Partner rubriky" : "Advertising · Desk partner"}</span><p class="vlv-sponsor-title">${cs ? `Rubrika ${rubric} má místo pro jednoho ověřeného partnera.` : `The ${rubric} desk is open for one vetted partner.`}</p><p class="vlv-sponsor-tagline">${cs ? "Diskrétní nativní partnerství bez rušivých bannerů a zázračných doplňků." : "Discreet native partnership without intrusive banners or supplement hype."}</p></div><a class="vlv-sponsor-cta" href="/${locale}/inzerce">${cs ? "Stát se partnerem →" : "Partner with this desk →"}</a></aside>
${lead}
<section class="vlv-protocol"><p class="vlv-kicker">${cs ? "Předplatné Redakce · MediFlow" : "Editorial Subscription · MediFlow"}</p><h2>${cs ? "Akční protokol krok za krokem (pro předplatitele)" : "Step-by-step action protocol (for subscribers)"}</h2><p>${cs ? "Článek zůstává otevřený pro všechny. Předplatné Redakce odemyká 7denní akční protokol k tomuto tématu a osobní deník návyků MediFlow." : "This story stays open to read. The subscription unlocks the 7-day action protocol and the MediFlow habit journal."}</p>${mock}<div class="vlv-protocol-preview"><p><strong>${cs ? "1. Sedmidenní praktický krok pro všední týden bez zbytečných doplňků." : "1. Seven-day practical weekday step without supplement hype."}</strong></p><div class="vlv-protocol-blur" aria-hidden="true"><p>${cs ? "2. Denní zápis návyku a subjektivní energie v osobním deníku MediFlow." : "2. Daily habit and energy check-in in your MediFlow journal."}</p><p>${cs ? "3. Vyhodnocení po 14 dnech a jasná kritéria, kdy už se objednat k lékaři." : "3. 14-day review and clear signs for when to see a clinician."}</p></div></div><p style="margin-top:.8rem"><strong>${monthPrice}</strong> · ${cs ? "Zrušit jde kdykoli." : "Cancel any time."}</p><div class="vlv-protocol-actions"><a class="vlv-btn-primary" href="/api/vlv/checkout?interval=month&locale=${locale}">${cs ? "Odemknout protokol (25 Kč/měs.)" : "Unlock protocol ($1/mo)"}</a><a class="vlv-btn-secondary" href="/api/vlv/checkout?interval=year&locale=${locale}">${cs ? "Roční Redakce (250 Kč/rok)" : "Yearly ($10/yr)"}</a></div></section>
<aside class="vlv-context-widget"><p class="vlv-kicker">${cs ? "K tomuto tématu · Tržiště &amp; Salon" : "Related · Market &amp; Salon"}</p><div class="vlv-context-grid">${tools.map(([n, b, u]) => `<div class="vlv-context-card"><span class="vlv-context-badge">${cs ? "Výloha Tržiště · partnerský odkaz" : "Market window · partner link"}</span><h3>${n}</h3><p>${b}</p><a class="vlv-context-link" href="${u}" target="_blank" rel="noopener noreferrer sponsored">${cs ? "Prohlédnout pomůcku →" : "View tool →"}</a></div>`).join("")}<div class="vlv-context-card vlv-context-salon"><span class="vlv-context-badge">${cs ? "Salon ViaLongeVita" : "ViaLongeVita Salon"} · ${salonMeta}</span><h3>${salonName}</h3><p>${cs ? "Čtenářský kvíz k tématu — po každé odpovědi vysvětlení, na konci vyhodnocení." : "A reader quiz on this topic — an explanation after every answer and a verdict at the end."}</p><a class="vlv-context-link" href="/${locale}/medicina/hry/${salonSlug}?z=vlv">${cs ? "Vyzkoušet v Salonu →" : "Try in Salon →"}</a></div></div></aside>
</div>`;
}

for (const file of files) {
  const locale = localeOf(file);
  const fallback = [...articles].find((slug) => slug.includes(locale === "en" ? "movement-strength" : "spanek-rezim")) || [...articles][0];
  let html = fs.readFileSync(file, "utf8");
  html = readerPhotos(readerMarket(oneProductBlock(reshapeIssue(copyFixes(partnerLinks(checkoutLinks(html, locale), locale))), file)));
  html = magazineLinkFixes(html, locale);
  html = enhanceSubscribeSection(html, locale);
  html = html.replace(/info@medscopeglobal\.com/g, "info@vialongevita.com");
  html = html.replace(/href="(\/(?:cs|en)\/article\/([^"?#]+))"/g, (full, href, slug) => {
    if (articles.has(slug)) return full;
    return fallback ? `href="/${locale}/article/${fallback}"` : full;
  });
  html = html.replace(/<div data-vlv-monetize="1">[\s\S]*?<\/div>\s*(?=<footer|<\/article>)/g, "");
  if (file.includes(`${path.sep}article${path.sep}`)) {
    const blocks = articleMonetizationBlocks(file, locale);
    if (html.includes("</article>")) {
      html = html.replace("</article>", `${blocks}</article>`);
    }
    html = enrichArticleSeo(html, locale, file);
    // Drop stale Next CSS hashes (404s hide the sticky header) and inject chrome CSS.
    html = html.replace(/<style data-vlv-chrome="1">[\s\S]*?<\/style>/g, "");
    html = html.replace(/<link rel="stylesheet" href="\/_next\/static\/css\/[^"]+\.css">/g, "");
    if (html.includes("</head>")) {
      html = html.replace("</head>", `${css}</head>`);
    } else if (html.includes("<head>")) {
      html = html.replace("<head>", `<head>${css}`);
    }
    // Ensure header markup stays visible even if older shells used a bare wordmark.
    if (!html.includes('class="vlv-site-header"')) {
      const home = `/${locale}`;
      const csLocale = locale !== "en";
      const chrome = `<header class="vlv-site-header"><div class="vlv-brandbar"><a class="vlv-wordmark" href="${home}" aria-label="ViaLongeVita"><span><strong>ViaLongeVita</strong><small>vialongevita.com</small></span></a></div><nav aria-label="ViaLongeVita"><a href="${home}">${csLocale ? "Aktuální číslo" : "Current issue"}</a><a href="${home}/vialongevita/protokoly">${csLocale ? "Návod na dlouhověkost" : "Longevity guide"}</a><a href="${home}/vialongevita/trziste">${csLocale ? "Tržiště" : "Market"}</a><a href="${home}/vialongevita/salon">Salon</a><a href="${home}/search">${csLocale ? "Hledat" : "Search"}</a></nav></header>`;
      html = html.replace(/<body([^>]*)>/, `<body$1>${chrome}`);
    }
  }
  html = html.replace(/<style(?:\s+data-vlv-css="1")?>\.vlv-news a\{display:block\}[\s\S]*?<\/style>/g, "");
  html = html.replace(/<script>\s*document\.querySelectorAll\("form"\)[\s\S]*?<\/script>/, "");
  html = html.replace(/<script>\s*\(function \(\) \{[\s\S]*?<\/script>/, "");
  html = html.replace("</body>", `${MONETIZE_CSS}${readerScript(locale)}</body>`);
  if (file.endsWith(`${path.sep}vialongevita${path.sep}salon.html`)) html = salonIndexPage(html, locale);
  if (path.basename(file) === "terms.html") html = vlvTermsPage(html, locale);
  if (file.endsWith(`${path.sep}cs.html`) || file.endsWith(`${path.sep}en.html`) || path.basename(file) === "cs.html" || path.basename(file) === "en.html") {
    html = enhanceSubscribeSection(html, locale);
  }
  fs.writeFileSync(file, html);
}

const index = [];
for (const file of files) {
  const html = fs.readFileSync(file, "utf8");
  if (html.includes("/article/") === false && !file.endsWith("cs.html") && !file.endsWith("en.html") && !file.includes(`${path.sep}article${path.sep}`)) {
    continue;
  }
  if (!file.includes(`${path.sep}article${path.sep}`) && path.basename(file) !== "cs.html" && path.basename(file) !== "en.html") continue;
  const title = (html.match(/<title>([^<]+)/) || ["", ""])[1].replace(/\s+\|\s+ViaLongeVita.*/, "").trim();
  const text = html
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<style[\s\S]*?<\/style>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .slice(0, 700);
  if (title) index.push({ href: publicPath(file), title, text, locale: localeOf(file) });
}

for (const locale of ["cs", "en"]) {
  const rows = index.filter((item) => item.locale === locale);
  const cs = locale === "cs";
  writePage(
    locale,
    "search.html",
    cs ? "Hledat — ViaLongeVita" : "Search — ViaLongeVita",
    `<h1>${cs ? "Hledat v čísle" : "Search this issue"}</h1><form class="vlv-search" role="search" onsubmit="return false"><input id="q" type="search" name="q" placeholder="${cs ? "Spánek, pohyb, jídlo…" : "Sleep, movement, food…"}"><button type="submit">${cs ? "Hledat" : "Search"}</button></form><div id="hits"></div><script>var ITEMS=${JSON.stringify(rows)};function show(q){var n=q.trim().toLowerCase();var box=document.getElementById("hits");var found=ITEMS.filter(function(item){return !n||(item.title+" "+item.text).toLowerCase().indexOf(n)>=0;});box.innerHTML=found.slice(0,24).map(function(item){return '<p><a href="'+item.href+'">'+item.title.replace(/</g,"")+"</a></p>";}).join("")||"<p>${cs ? "V tomto čísle to není." : "Nothing in this issue matches."}</p>";}document.getElementById("q").addEventListener("input",function(e){show(e.target.value);});var initial=new URLSearchParams(location.search).get("q")||"";document.getElementById("q").value=initial;show(initial);</script>`
  );
}

function salonQuizPage(locale, slug) {
  const quiz = SALON_QUIZZES[slug][locale];
  const title = `${quiz.title} — Salon ViaLongeVita`;
  const body = `${SALON_CSS}${salonQuizBody(slug, locale)}`;
  const templateFile = path.join(root, locale, "vialongevita", "salon.html");
  const template = fs.existsSync(templateFile) ? fs.readFileSync(templateFile, "utf8") : "";
  if (!/<main class="flex-1 overflow-x-hidden">[\s\S]*?<\/main>/.test(template)) return shell(locale, title, body);
  const description = quiz.intro.replace(/"/g, "&quot;");
  const url = `https://vialongevita.com/${locale}/medicina/hry/${slug}`;
  return template
    .replace(/<link rel="alternate" hrefLang="[^"]*"[^>]*>/g, "")
    .replace(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${url}"/>`)
    .replace(/(<meta property="og:url" content=")[^"]*"/, `$1${url}"`)
    .replace(/(<meta (?:property|name)="(?:og|twitter):description" content=")[^"]*"/g, `$1${description}"`)
    .replace(/(<meta name="twitter:title" content=")[^"]*"/, `$1${title}"`)
    .replace(/<style data-vlv-salon-css="1">[\s\S]*?<\/style>/g, "")
    .replace(/<script data-vlv-salon="1">[\s\S]*?<\/script>/g, "")
    .replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`)
    .replace(/(<meta name="description" content=")[^"]*"/, `$1${description}"`)
    .replace(/(<meta property="og:title" content=")[^"]*"/, `$1${title}"`)
    .replace(/<main class="flex-1 overflow-x-hidden">[\s\S]*?<\/main>/, () => `<main class="flex-1 overflow-x-hidden"><div class="vlv-issue">${body}</div></main>`);
}

for (const slug of SALON_QUIZ_ORDER) {
  for (const locale of ["cs", "en"]) {
    const dest = path.join(root, locale, "medicina", "hry", `${slug}.html`);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, salonQuizPage(locale, slug));
  }
}

const guideCs = `<h1>Pět návyků pro spánek a zdravé roky</h1><p>Krátký průvodce redakce. Není to PDF v příloze a nenahrazuje vyšetření.</p><ol><li>Usínejte a vstávejte ve stejnou dobu, i o víkendu. Hodiny těla drží vstávání, ne prášek.</li><li>Nechte ložnici tmavou, tichou a chladnější. Obrazovku odložte asi hodinu před spaním.</li><li>Cilte na sedm a více hodin v posteli. Melatonin z reklamy není první krok. Když nespavost trvá týdny, patří k praktickému lékaři.</li><li>Choďte většinu dní. Dvakrát týdně přidejte sílu. Po pětašedesátce k tomu patří rovnováha, ať pád nezkrátí samostatnost.</li><li>Talíř složte z bílkoviny, zeleniny a celozrnné přílohy. Doplněk není oběd.</li></ol><p><a href="/cs">Zpět do čísla</a></p>`;
const guideEn = `<h1>Five habits for sleep and healthspan</h1><p>A short desk guide. It is not a PDF attachment and it does not replace a clinician.</p><ol><li>Go to bed and get up at the same time, including weekends. The body clock follows the wake-up, not a powder.</li><li>Keep the room dark, quiet and cool. Put the screen away about an hour before bed.</li><li>Aim for seven hours or more in bed. A melatonin advert is not the first step. When poor sleep lasts for weeks, it belongs with a doctor.</li><li>Walk most days and add strength twice a week. After 65, balance belongs with that, so a fall does not take independence.</li><li>Build the plate from protein, vegetables and a whole-grain side. A supplement is not lunch.</li></ol><p><a href="/en">Back to the issue</a></p>`;
writePage("cs", "pruvodce.html", "Průvodce — ViaLongeVita", guideCs);
writePage("en", "guide.html", "Guide — ViaLongeVita", guideEn);

const lead = (locale) => {
  const cs = locale === "cs";
  return `<h1>${cs ? "Inzerce" : "Advertising"}</h1><p>${cs ? "Označená inzerce a sponzorovaný text. Napište, ozveme se." : "Labeled advertising and sponsored writing. Send a note and we will reply."}</p><form class="vlv-lead"><label>${cs ? "E-mail" : "Email"}<input name="email" type="email" required></label><label>${cs ? "Co chcete inzerovat" : "What you want to run"}<textarea name="message" required minlength="8"></textarea></label><button type="submit">${cs ? "Odeslat" : "Send"}</button></form>`;
};
writePage("cs", "inzerce.html", "Inzerce — ViaLongeVita", lead("cs"));
writePage("en", "inzerce.html", "Advertising — ViaLongeVita", lead("en"));

const partners = (locale) => {
  const cs = locale === "cs";
  return `<h1>${cs ? "Pro partnery" : "For partners"}</h1><p>${cs ? "Firmy a zájemci o sponzorství rubriky píšou na" : "Companies and desk sponsors write to"} <a href="mailto:info@vialongevita.com">info@vialongevita.com</a>. ${cs ? "Čtenářské tržiště je v čísle." : "The reader market stays in the issue."}</p><p><a href="/${locale}/inzerce">${cs ? "Inzerce a partnerství rubrik" : "Advertising and desk partnerships"}</a></p>`;
}

function paidPreviewMockups(locale, slug = "") {
  const cs = locale !== "en";
  const sleep = /spanek|sleep|stres/i.test(slug);
  const move = /pohyb|joga|yoga|movement|seniori|fall/i.test(slug);
  const protocol = sleep
    ? cs
      ? "Večerní spánkový protokol: 21:00 tlumení světel, odložení obrazovek, 21:30 stejná rutina (sprcha / kniha), 22:30 tma v ložnici."
      : "Evening sleep protocol: 21:00 dim lights, screens away, 21:30 same wind-down, 22:30 dark bedroom."
    : move
      ? cs
        ? "Silový blok 2× týdně: 8 dřepů u židle, 8 kliků o kuchyňskou linku, 20 s stání na jedné noze — 2 série."
        : "Twice-weekly strength block: 8 chair squats, 8 kitchen-counter push-ups, 20 s single-leg stand — 2 rounds."
      : cs
        ? "Talířový protokol: bílkovina na dlaň, zelenina na polovinu talíře, celozrnná příloha — bez počítání kalorií."
        : "Plate protocol: palm of protein, half a plate of vegetables, whole-grain side — no calorie counting.";
  return `<div class="vlv-paid-mock" aria-label="${cs ? "Ukázka předplatného" : "Subscription preview"}">
<div class="vlv-mock-protocol"><p class="vlv-mock-label">${cs ? "Ukázka 1 kroku z protokolu" : "Sample protocol step"}</p><p class="vlv-mock-step">${protocol}</p></div>
<div class="vlv-mock-journal"><p class="vlv-mock-label">${cs ? "Osobní deník návyků MediFlow" : "MediFlow habit journal"}</p>
<ul class="vlv-mock-checks">
<li><span class="vlv-check" aria-hidden="true"></span>${cs ? "Spánek 7h+" : "Sleep 7h+"}</li>
<li><span class="vlv-check is-on" aria-hidden="true"></span>${cs ? "Pohyb 30 min" : "Movement 30 min"}</li>
<li><span class="vlv-check is-on" aria-hidden="true"></span>${cs ? "Zelenina" : "Vegetables"}</li>
</ul>
<p class="vlv-mock-note">${cs ? "Zaškrtáváte denní návyky. Vyhodnocení po 14 dnech je v předplatném." : "Tick daily habits. The 14-day review sits behind the subscription."}</p>
</div></div>`;
}

function enhanceSubscribeSection(html, locale) {
  if (!html.includes('id="predplatne-magazinu"') && !html.includes("Předplatné Redakce")) return html;
  const mock = paidPreviewMockups(locale, "spanek");
  return html.replace(
    /(<section class="vlv-sub"[^>]*>[\s\S]*?<ul>[\s\S]*?<\/ul>)([\s\S]*?<div class="vlv-sub-actions">)/,
    `$1${mock}$2`
  );
}

function enrichArticleSeo(html, locale, file) {
  if (!file.includes(`${path.sep}article${path.sep}`)) return html;
  const slug = path.basename(file, ".html");
  const title = (html.match(/<title>([^<]+)/) || ["", ""])[1].replace(/\s+\|\s+ViaLongeVita.*/, "").trim();
  const description =
    (html.match(/<meta name="description" content="([^"]*)"/) || ["", ""])[1] ||
    (html.match(/class="article-reading-deck"[^>]*>([^<]+)/) || ["", ""])[1] ||
    title;
  const imageMatch = html.match(/src="(\/assets\/covers\/[^"]+\.webp)/);
  const image = `https://vialongevita.com${imageMatch?.[1] || "/assets/covers/sleep.webp"}`;
  const url = `https://vialongevita.com/${locale}/article/${slug}`;
  const published = (html.match(/datetime="([^"]+)"/) || ["", new Date().toISOString()])[1];
  const ld = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: title,
    description,
    image: [image],
    datePublished: published,
    dateModified: published,
    author: { "@type": "Organization", name: "ViaLongeVita", url: "https://vialongevita.com" },
    publisher: {
      "@type": "Organization",
      name: "ViaLongeVita",
      url: "https://vialongevita.com",
      logo: { "@type": "ImageObject", url: "https://vialongevita.com/favicon.svg" },
    },
    mainEntityOfPage: url,
    inLanguage: locale === "en" ? "en" : "cs",
  };
  let next = html
    .replace(/<meta property="og:[^"]+" content="[^"]*"\s*\/?>/g, "")
    .replace(/<meta name="twitter:[^"]+" content="[^"]*"\s*\/?>/g, "")
    .replace(/<script type="application\/ld\+json" data-vlv-article="1">[\s\S]*?<\/script>/g, "");
  const tags = `<link rel="canonical" href="${url}"/>
<meta property="og:type" content="article"/>
<meta property="og:site_name" content="ViaLongeVita"/>
<meta property="og:title" content="${title.replace(/"/g, "&quot;")}"/>
<meta property="og:description" content="${description.replace(/"/g, "&quot;")}"/>
<meta property="og:url" content="${url}"/>
<meta property="og:image" content="${image}"/>
<meta name="twitter:card" content="summary_large_image"/>
<meta name="twitter:title" content="${title.replace(/"/g, "&quot;")}"/>
<meta name="twitter:description" content="${description.replace(/"/g, "&quot;")}"/>
<meta name="twitter:image" content="${image}"/>
<script type="application/ld+json" data-vlv-article="1">${JSON.stringify(ld)}</script>`;
  if (/<link rel="canonical"[^>]*>/.test(next)) {
    next = next.replace(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${url}"/>`);
  } else {
    next = next.replace("</head>", `${tags}</head>`);
    return next;
  }
  return next.replace("</head>", `${tags.replace(/<link rel="canonical"[^>]*>/, "")}</head>`);
}

writePage("cs", "partneri.html", "Partneři — ViaLongeVita", partners("cs"));
writePage("en", "partneri.html", "Partners — ViaLongeVita", partners("en"));

console.log("patched", files.length, "articles", articles.size, "index", index.length);
