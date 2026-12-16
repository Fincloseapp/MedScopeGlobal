/**
 * Magazine home conversion layout — hero phone mock, PRO card, newsletter move, install guide.
 * Cache-bust assets with ?v=20261216.
 */

const V = "20261216";

export function assetV(path) {
  const p = String(path || "");
  if (!p) return p;
  if (/^https?:\/\//i.test(p)) return p.includes("?") ? `${p}&v=${V}` : `${p}?v=${V}`;
  const abs = p.startsWith("/") ? p : `/${p}`;
  return abs.includes("?") ? `${abs}&v=${V}` : `${abs}?v=${V}`;
}

export function heroPhoneMock(cs) {
  const meal = assetV("/assets/covers/food-3.webp");
  const plate = assetV("/assets/covers/plate.webp");
  return `<aside data-vlv-hero-phone="1" aria-label="${cs ? "Náhled Chytrého talíře" : "Smart Plate preview"}" style="margin:1.25rem 0 0;max-width:22rem">
<div style="border:1px solid #1c140c;background:#1c140c;padding:10px 10px 14px;box-shadow:0 18px 40px rgba(28,20,12,.22)">
<div style="background:#fbf7ef;padding:.85rem .9rem 1rem;color:#1c140c">
<p style="margin:0;font:700 .68rem/1.2 system-ui,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#8a6a2f">${cs ? "Chytrý talíř" : "Smart Plate"}</p>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:.45rem;margin:.7rem 0 .75rem">
<div style="padding:.55rem .5rem;border:1px solid #d9cbb6;background:#fff"><b style="display:block;font:700 1.05rem/1 Georgia,serif">1 515</b><span style="font:.7rem/1.2 system-ui,sans-serif;color:#5c4d3a">${cs ? "Energie" : "Energy"}</span></div>
<div style="padding:.55rem .5rem;border:1px solid #d9cbb6;background:#fff"><b style="display:block;font:700 1.05rem/1 Georgia,serif">160 g</b><span style="font:.7rem/1.2 system-ui,sans-serif;color:#5c4d3a">${cs ? "Bílkoviny" : "Protein"}</span></div>
</div>
<p style="margin:0 0 .65rem"><span style="display:inline-block;padding:.28rem .55rem;border:1px solid #6f8f5c;background:#eef5ea;color:#2f5d3a;font:700 .72rem/1.2 system-ui,sans-serif">${cs ? "Cukr pod kontrolou" : "Sugar under control"}</span></p>
<img src="${meal}" alt="" width="420" height="280" loading="eager" decoding="async" style="display:block;width:100%;height:auto;object-fit:cover" onerror="this.onerror=null;this.src='${plate}'"/>
<p style="margin:.7rem 0 0;padding:.55rem .65rem;background:#eef5ea;border-left:3px solid #6f8f5c;font:.82rem/1.35 Georgia,serif;color:#1c140c"><strong>${cs ? "Večerní pojistka" : "Evening lock"}:</strong> ${cs ? "+28 g bílkovin pro noční spalování tuku" : "+28 g protein for overnight fat use"}</p>
</div>
</div>
</aside>`;
}

export function proPriceCardHtml(locale) {
  const cs = locale !== "en";
  const year = `/api/vlv/checkout?locale=${locale === "en" ? "en" : "cs"}&interval=year&next=/${locale === "en" ? "en" : "cs"}/predplatne`;
  const month = `/api/vlv/checkout?locale=${locale === "en" ? "en" : "cs"}&interval=month&next=/${locale === "en" ? "en" : "cs"}/predplatne`;
  return `<section data-vlv-pro-card="1" id="predplatne-magazinu" style="margin:1.75rem 0;padding:1.35rem 1.2rem;border:2px solid #1c140c;background:#1c140c;color:#fbf7ef">
<p style="margin:0;display:inline-block;padding:.35rem .65rem;background:#c9a227;color:#1c140c;font:800 .72rem/1.2 system-ui,sans-serif;letter-spacing:.06em">${cs ? "NEJOBLÍBENĚJŠÍ · ROČNÍ PLÁN ŠETŘÍ 898 Kč" : "MOST POPULAR · YEARLY PLAN SAVES 898 CZK"}</p>
<h2 style="margin:.85rem 0 0;font:1.45rem/1.25 Georgia,serif">ViaLongeVita PRO — ${cs ? "Metoda Štíhlý talíř + Protokoly + Průvodce" : "Slim Plate Method + Protocols + Guide"}</h2>
<div style="display:flex;flex-wrap:wrap;gap:1rem 1.5rem;align-items:end;margin:1.1rem 0 0">
<div>
<p style="margin:0;font:800 clamp(1.8rem,6vw,2.35rem)/1 Georgia,serif">${cs ? "1 490 Kč" : "1,490 CZK"} <span style="font:600 1rem/1.2 system-ui,sans-serif">/ ${cs ? "rok" : "year"}</span></p>
<p style="margin:.35rem 0 0;font:.9rem/1.35 system-ui,sans-serif;opacity:.9">${cs ? "jen 124 Kč měsíčně" : "only 124 CZK a month"}</p>
</div>
<div>
<p style="margin:0;font:700 1.15rem/1.2 Georgia,serif">199 Kč <span style="font:600 .9rem/1.2 system-ui,sans-serif">/ ${cs ? "měsíc" : "month"}</span></p>
</div>
</div>
<p style="margin:1.15rem 0 0"><a href="${year}" style="display:inline-block;background:#c9a227;color:#1c140c;text-decoration:none;padding:.95rem 1.25rem;font:800 .95rem/1.2 system-ui,sans-serif">${cs ? "Vyzkoušet 3 dny zdarma →" : "Try 3 days free →"}</a></p>
<p style="margin:.75rem 0 0;font:.88rem/1.45 system-ui,sans-serif;opacity:.92">${cs ? "Dnes platíte 0 Kč · Před koncem 3 dnů pošleme připomínku · Zrušíte 1 kliknutím v účtu." : "Today you pay 0 CZK · We send a reminder before the 3 days end · Cancel in one click in your account."}</p>
<p style="margin:.65rem 0 0;font:.85rem/1.4 system-ui,sans-serif"><a href="${month}" style="color:#fbf7ef;text-decoration:underline">${cs ? "Nebo měsíčně 199 Kč" : "Or monthly at 199 CZK"}</a></p>
</section>`;
}

/** Move hero newsletter below articles; drop top TikTok; place calculator after hero. */
export function reshapeHomeLayout(html, locale, demoHtml) {
  const cs = locale !== "en";
  let out = String(html || "");

  // Remove top TikTok promo (footer TikTok links stay).
  out = out.replace(/<section class="vlv-tiktok"[^>]*>[\s\S]*?<\/section>/gi, "");

  // Extract newsletter block (often right after hero). Include privacy line after </form>.
  let newsletter = "";
  const newsRe =
    /<div class="">\s*<p class="text-sm font-semibold[^"]*">(?:Další číslo e-mailem|Next issue by e-mail)[\s\S]*?<\/form>[\s\S]*?<\/div>/i;
  const newsMatch = out.match(newsRe);
  if (newsMatch) {
    newsletter = newsMatch[0];
    out = out.replace(newsRe, "");
  } else {
    // Fallback: any hero newsletter form by input id.
    const newsRe2 =
      /<div class="">[\s\S]*?(?:Další číslo e-mailem|Next issue by e-mail)[\s\S]*?id=["']nl-vialongevita-hero["'][\s\S]*?<\/form>[\s\S]*?<\/div>/i;
    const m2 = out.match(newsRe2);
    if (m2) {
      newsletter = m2[0];
      out = out.replace(newsRe2, "");
    }
  }

  // Ensure talir demo sits immediately after hero block.
  out = out.replace(/<section\b[^>]*\bid=["']talir-demo["'][^>]*>[\s\S]*?<\/section>/i, "");
  if (/<!--vlv-after-hero-->/.test(out)) {
    out = out.replace(/<!--vlv-after-hero-->/i, `${demoHtml}<!--vlv-after-hero-->`);
  } else if (/<\/h1>/i.test(out)) {
    out = out.replace(/<\/h1>/i, `</h1>${demoHtml}`);
  } else {
    out = demoHtml + out;
  }

  // Newsletter under magazine article list / before footer.
  if (newsletter) {
    const wrapped = `<section data-vlv-newsletter-bottom="1" style="margin:2rem 0 1.25rem;padding:1.15rem 1.1rem;border:1px solid #d9cbb6;background:#fffdf8">${newsletter}</section>`;
    if (/id=["']predplatne-magazinu["']/i.test(out)) {
      out = out.replace(/(<section[^>]*id=["']predplatne-magazinu["'][^>]*>)/i, `${wrapped}$1`);
    } else if (/<\/main>/i.test(out)) {
      out = out.replace(/<\/main>/i, `${wrapped}</main>`);
    } else {
      out += wrapped;
    }
  }

  // Replace / inject PRO card.
  const pro = proPriceCardHtml(locale === "en" ? "en" : "cs");
  if (/id=["']predplatne-magazinu["']/i.test(out)) {
    out = out.replace(/<section[^>]*id=["']predplatne-magazinu["'][^>]*>[\s\S]*?<\/section>/i, pro);
  } else if (/<\/main>/i.test(out)) {
    out = out.replace(/<\/main>/i, `${pro}</main>`);
  } else {
    out += pro;
  }

  // Merge desk label copy.
  out = out.replace(/>Výživa</g, cs ? ">Výživa a Štíhlý talíř<" : ">Nutrition & Slim plate<");
  out = out.replace(/>Nutrition</g, ">Nutrition & Slim plate<");

  // Typo fix (may appear in home teasers).
  out = out.replace(/posílení svalů\.\s*zlepšení stability/gi, "posílení svalů, zlepšení stability");
  out = out.replace(/posílení svalů\. zlepšení stability/gi, "posílení svalů, zlepšení stability");

  return out;
}

export function homeInstallExpand(lang) {
  const L = lang === "en" ? "en" : "cs";
  const cs = L === "cs";
  const qr = assetV("/assets/vialongevita/qr-vialongevita.svg");
  const href = "https://vialongevita.com";
  return `<aside data-vlv-home-install="1" style="margin:1rem auto;max-width:72rem;padding:1rem 1.15rem;border:1px solid rgba(176,141,62,.4);background:#fff;font:1rem/1.45 system-ui,sans-serif;color:#1c140c">
<button type="button" data-vlv-install-expand="1" style="appearance:none;border:0;background:#1c140c;color:#fbf7ef;padding:.7rem 1.1rem;font:700 .95rem/1.2 system-ui,sans-serif;cursor:pointer">${cs ? "Jak přidat na plochu mobilu" : "How to add to your phone home screen"}</button>
<div data-vlv-install-panel="1" hidden style="margin-top:.9rem;display:grid;gap:1rem">
<div style="display:grid;gap:1rem">
<p style="margin:0;font:.95rem/1.45 Georgia,serif">${cs ? "Krátký návod pro iPhone a Android. QR otevře https://vialongevita.com." : "Short steps for iPhone and Android. The QR opens https://vialongevita.com."}</p>
<ul style="margin:0;padding-left:1.1rem;font:.95rem/1.45 Georgia,serif">
<li>${cs ? "<strong>iPhone (Safari):</strong> Sdílet → Přidat na plochu → Přidat." : "<strong>iPhone (Safari):</strong> Share → Add to Home Screen → Add."}</li>
<li>${cs ? "<strong>Android:</strong> tři tečky → Přidat na plochu / Nainstalovat aplikaci." : "<strong>Android:</strong> three dots → Add to Home screen / Install app."}</li>
</ul>
<img src="${qr}" alt="QR vialongevita.com" width="160" height="160" style="display:block;width:160px;height:160px;background:#fff" loading="lazy"/>
<a href="${href}" style="color:#8a6a2f">vialongevita.com</a>
</div>
</div>
<script data-vlv-install-expand-js="1">(function(){var root=document.querySelector('[data-vlv-home-install="1"]');if(!root||root.getAttribute('data-bound')==='1')return;root.setAttribute('data-bound','1');var btn=root.querySelector('[data-vlv-install-expand]');var panel=root.querySelector('[data-vlv-install-panel]');if(!btn||!panel)return;btn.addEventListener('click',function(){var open=panel.hasAttribute('hidden');if(open){panel.removeAttribute('hidden');panel.style.display='grid';}else{panel.setAttribute('hidden','');panel.style.display='none';}});})();</script>
</aside>`;
}
