/**
 * 60-second evening-craving orientation.
 * Computed on submit — the homepage HTML does not call the growth worker.
 */

const QUESTIONS = {
  cs: [
    {
      id: "evening",
      prompt: "Kdy vás večer nejvíc táhne ke sladkému nebo k lednici?",
      options: [
        ["after-dinner", "Hned po večeři"],
        ["late", "Kolem 21. hodiny"],
        ["screen", "U obrazovky"],
        ["rarely", "Téměř nikdy"],
      ],
    },
    {
      id: "afternoon",
      prompt: "Jak vypadá odpoledne mezi 15. a 17. hodinou?",
      options: [
        ["slump", "Propad energie"],
        ["sweet", "Káva a něco sladkého"],
        ["steady", "Zvládám bez propadu"],
        ["unsure", "Nevím"],
      ],
    },
    {
      id: "breakfast",
      prompt: "Snídáte bílkovinu do hodiny po probuzení?",
      options: [
        ["yes", "Ano"],
        ["sometimes", "Občas"],
        ["no", "Ne"],
        ["coffee", "Jen káva"],
      ],
    },
    {
      id: "late-dinner",
      prompt: "Kolik dnů v týdnu jíte večeři až po 20. hodině?",
      options: [
        ["0", "0–1"],
        ["2", "2–3"],
        ["4", "4–5"],
        ["6", "Skoro každý den"],
      ],
    },
  ],
  en: [
    {
      id: "evening",
      prompt: "When does the evening pull toward something sweet, or the fridge, show up?",
      options: [
        ["after-dinner", "Right after dinner"],
        ["late", "Around 9 p.m."],
        ["screen", "In front of a screen"],
        ["rarely", "Hardly ever"],
      ],
    },
    {
      id: "afternoon",
      prompt: "What does the stretch from 3 to 5 p.m. look like?",
      options: [
        ["slump", "An energy drop"],
        ["sweet", "Coffee and something sweet"],
        ["steady", "I stay steady"],
        ["unsure", "I am not sure"],
      ],
    },
    {
      id: "breakfast",
      prompt: "Do you eat protein within an hour of waking?",
      options: [
        ["yes", "Yes"],
        ["sometimes", "Sometimes"],
        ["no", "No"],
        ["coffee", "Coffee only"],
      ],
    },
    {
      id: "late-dinner",
      prompt: "How many days a week is dinner after 8 p.m.?",
      options: [
        ["0", "0–1"],
        ["2", "2–3"],
        ["4", "4–5"],
        ["6", "Almost every day"],
      ],
    },
  ],
};

const SCORES = {
  evening: { "after-dinner": 2, late: 3, screen: 2, rarely: 0 },
  afternoon: { slump: 3, sweet: 2, steady: 0, unsure: 1 },
  breakfast: { yes: 0, sometimes: 1, no: 3, coffee: 3 },
  "late-dinner": { 0: 0, 2: 1, 4: 2, 6: 3 },
};

export function diagnose(answers, locale) {
  const cs = locale !== "en";
  const score = ["evening", "afternoon", "breakfast", "late-dinner"].reduce((sum, key) => {
    const value = answers?.[key];
    const table = SCORES[key];
    return sum + (table && Object.prototype.hasOwnProperty.call(table, value) ? table[value] : 0);
  }, 0);
  const band = score >= 8 ? "high" : score >= 4 ? "mid" : "low";
  const copy = cs
    ? {
        low: {
          title: "Večer drží, brzda se ozývá jen někdy",
          summary: "Lednice vás po večeři netáhne každý den. Plán proto hlídá snídani a jednu večerní pojistku, ne přísný zákaz.",
        },
        mid: {
          title: "Metabolická brzda se ozývá odpoledne a večer",
          summary: "Propad mezi třetí a pátou a druhá návštěva lednice patří k sobě. Plán staví bílkovinu ráno a klidnější večeři před obrazovkou.",
        },
        high: {
          title: "Brzda drží večer častěji než dopoledne",
          summary: "Pozdní večeře, káva místo snídaně a sladké u obrazovky se sčítají. Plán začíná u první hodiny po probuzení a u talíře před devátou.",
        },
      }
    : {
        low: {
          title: "Evenings mostly hold",
          summary: "The fridge is not a nightly stop. The plan keeps breakfast and one evening anchor, not a strict ban.",
        },
        mid: {
          title: "The metabolic brake shows up in the afternoon and evening",
          summary: "The 3–5 p.m. dip and a second trip to the fridge travel together. The plan puts protein in the morning and a calmer plate before the screen.",
        },
        high: {
          title: "The brake holds the evening more than the morning",
          summary: "Late dinners, coffee instead of breakfast, and something sweet by the screen add up. The plan starts in the first hour after waking.",
        },
      };
  const steps = cs
    ? [
        "Do hodiny po probuzení dejte na talíř bílkovinu, ne jen kávu.",
        "Mezi 15. a 17. hodinou svačina s bílkovinou, dřív než přijde sladké.",
        "Večeři zavřete před 20. hodinou a k obrazovce si nepřidávejte druhou porci.",
      ]
    : [
        "Within an hour of waking, put protein on the plate, not coffee alone.",
        "Between 3 and 5 p.m., eat a protein snack before the sweet craving.",
        "Close dinner before 8 p.m. and do not add a second plate in front of a screen.",
      ];
  const chosen = copy[band];
  return {
    ok: true,
    score,
    band,
    title: chosen.title,
    summary: chosen.summary,
    steps,
    offer: cs
      ? "Osobní plán otevře ViaLongeVita PRO: 14 dní za 49 Kč, poté 1 490 Kč za rok nebo 249 Kč za měsíc."
      : "The personal plan opens in ViaLongeVita PRO: 14 days for 49 CZK, then 1,490 CZK per year or 249 CZK per month.",
    bump: cs
      ? "PDF: 30 rychlých českých večeří do 15 minut za 149 Kč"
      : "PDF: 30 quick Czech dinners in 15 minutes for 149 CZK",
  };
}

export async function handleQuizDiagnosis(request) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: { allow: "POST, OPTIONS" } });
  }
  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const locale = body.locale === "en" ? "en" : "cs";
  const answers = body.answers && typeof body.answers === "object" ? body.answers : body;
  return Response.json(diagnose(answers, locale), {
    headers: { "cache-control": "no-store", "x-vlv-quiz": "1" },
  });
}

export function quizPage(locale) {
  const cs = locale !== "en";
  const lang = cs ? "cs" : "en";
  const title = cs
    ? "Diagnóza metabolické brzdy a večerních chutí"
    : "Metabolic-brake and evening-craving check";
  return new Response(
    `<!doctype html><html lang="${lang}" data-site="vialongevita"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${title} | ViaLongeVita</title>
<link rel="canonical" href="https://vialongevita.com/${lang}/kvizy"/>
<meta name="description" content="${cs ? "Čtyři otázky, osobní plán a 14 dní ViaLongeVita PRO za 49 Kč." : "Four questions, a personal plan, and 14 days of ViaLongeVita PRO for 49 CZK."}"/>
</head><body style="margin:0;background:#f6f1e7;color:#1c140c;font:18px/1.55 Georgia,serif">
<main style="max-width:40rem;margin:auto;padding:2rem 1.2rem 3rem">
<p style="font:.85rem/1.4 system-ui,sans-serif;color:#5c4d3a">ViaLongeVita</p>
<h1 style="font:600 1.8rem/1.2 Georgia,serif">${title}</h1>
<p>${cs ? "Čtyři otázky, asi minuta. Jde o orientaci v každodenním režimu, ne o vyšetření." : "Four questions, about a minute. This orients a daily pattern. It is not a medical exam."}</p>
${cravingQuizBlock(lang)}
<p style="margin-top:1.5rem;font:.9rem/1.45 system-ui,sans-serif"><a href="/${lang}">${cs ? "Zpět do magazínu" : "Back to the magazine"}</a> · <a href="/${lang}/predplatne">${cs ? "Předplatné" : "Subscribe"}</a></p>
</main></body></html>`,
    { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300", "x-vlv-quiz": "1" } }
  );
}

export function cravingQuizBlock(locale) {
  const cs = locale !== "en";
  const lang = cs ? "cs" : "en";
  const questions = QUESTIONS[lang];
  const payload = JSON.stringify(questions).replace(/</g, "\\u003c");
  const sample = diagnose(
    { evening: "rarely", afternoon: "steady", breakfast: "yes", "late-dinner": "0" },
    lang
  );
  const bands = {
    low: diagnose({ evening: "rarely", afternoon: "steady", breakfast: "yes", "late-dinner": "0" }, lang),
    mid: diagnose({ evening: "screen", afternoon: "sweet", breakfast: "sometimes", "late-dinner": "2" }, lang),
    high: diagnose({ evening: "late", afternoon: "slump", breakfast: "coffee", "late-dinner": "6" }, lang),
  };
  const copy = {
    low: { title: bands.low.title, summary: bands.low.summary },
    mid: { title: bands.mid.title, summary: bands.mid.summary },
    high: { title: bands.high.title, summary: bands.high.summary },
  };
  const scoresJson = JSON.stringify(SCORES).replace(/</g, "\\u003c");
  const copyJson = JSON.stringify(copy).replace(/</g, "\\u003c");
  const stepsJson = JSON.stringify(sample.steps).replace(/</g, "\\u003c");
  return `<section id="vlv-craving-quiz" data-vlv-craving-quiz="1" style="margin:1.25rem 0;padding:1.15rem 1.1rem;border:1px solid #d9cbb6;background:#fffdf8">
<p style="margin:0;font:.75rem/1.2 system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#8a6a2f">${cs ? "60 sekund" : "60 seconds"}</p>
<h2 style="margin:.35rem 0 .4rem;font:1.35rem/1.25 Georgia,serif">${cs ? "Diagnóza metabolické brzdy a večerních chutí" : "Metabolic-brake and evening-craving check"}</h2>
<p style="margin:0 0 .8rem;font:.95rem/1.45 Georgia,serif">${cs ? "Čtyři otázky. Na konci osobní plán, který otevře ViaLongeVita PRO na 14 dní za 49 Kč." : "Four questions. At the end, a personal plan that opens ViaLongeVita PRO for 14 days at 49 CZK."}</p>
<div data-vlv-quiz-mount="1"></div>
<noscript><p><a href="/${lang}/predplatne">${cs ? "Předplatné PRO" : "PRO subscription"}</a></p></noscript>
<script data-vlv-quiz="1">(function(){
var lang=${JSON.stringify(lang)};
var questions=${payload};
var SCORES=${scoresJson};
var COPY=${copyJson};
var STEPS=${stepsJson};
var OFFER=${JSON.stringify(sample.offer)};
var BUMP=${JSON.stringify(sample.bump)};
var root=document.currentScript.previousElementSibling;
while(root&&root.getAttribute("data-vlv-quiz-mount")!=="1") root=root.previousElementSibling;
if(!root) return;
var step=0, answers={};
function el(tag, text){var n=document.createElement(tag); if(text!=null) n.textContent=text; return n;}
function paint(){
  root.textContent="";
  if(step>=questions.length){return finish();}
  var q=questions[step];
  root.appendChild(el("p", (step+1)+" / "+questions.length));
  var h=el("p", q.prompt); h.style.fontWeight="700"; root.appendChild(h);
  q.options.forEach(function(opt){
    var b=el("button", opt[1]);
    b.type="button";
    b.style.cssText="display:block;width:100%;text-align:left;margin:.4rem 0;padding:.7rem .8rem;background:#1c140c;color:#fbf7ef;border:0;font:1rem/1.3 system-ui,sans-serif;cursor:pointer";
    b.addEventListener("click", function(){ answers[q.id]=opt[0]; step+=1; paint(); });
    root.appendChild(b);
  });
}
function scoreOf(){
  var keys=["evening","afternoon","breakfast","late-dinner"];
  var sum=0;
  keys.forEach(function(key){
    var table=SCORES[key]||{};
    var value=answers[key];
    if(Object.prototype.hasOwnProperty.call(table, value)) sum+=table[value];
  });
  var band=sum>=8?"high":sum>=4?"mid":"low";
  var chosen=COPY[band];
  return {ok:true,score:sum,band:band,title:chosen.title,summary:chosen.summary,steps:STEPS,offer:OFFER,bump:BUMP};
}
function finish(){
  render(scoreOf());
  fetch("/api/vlv/quiz-diagnosis",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({locale:lang,answers:answers})}).catch(function(){});
}
function render(data){
  root.textContent="";
  if(!data||!data.title){
    root.appendChild(el("p", lang==="en"?"The plan could not be prepared. Open the subscription page.":"Plán se nepodařilo připravit. Otevřete předplatné."));
    var a=el("a", lang==="en"?"Subscription":"Předplatné");
    a.href="/"+lang+"/predplatne";
    root.appendChild(a);
    return;
  }
  var h=el("h3", data.title); h.style.margin="0 0 .4rem"; root.appendChild(h);
  root.appendChild(el("p", data.summary));
  var list=document.createElement("ol");
  (data.steps||[]).forEach(function(stepText){ var li=el("li", stepText); li.style.margin=".35rem 0"; list.appendChild(li); });
  root.appendChild(list);
  root.appendChild(el("p", data.offer));
  var note=el("p", lang==="en"?"Educational orientation, not a medical exam.":"Jde o vzdělávací orientaci, ne o vyšetření.");
  note.style.cssText="font:.85rem/1.4 system-ui,sans-serif;color:#5c4d3a";
  root.appendChild(note);
  var label=el("label", "");
  label.style.cssText="display:flex;gap:.55rem;align-items:flex-start;font:.95rem/1.4 system-ui,sans-serif";
  var box=document.createElement("input"); box.type="checkbox"; box.style.width="auto"; box.style.marginTop=".25rem";
  label.appendChild(box);
  label.appendChild(document.createTextNode(data.bump||""));
  root.appendChild(label);
  var cta=el("a", lang==="en"?"Unlock my plan for 14 days at 49 CZK":"Odemknout plán na 14 dní za 49 Kč");
  cta.style.cssText="display:inline-block;margin-top:.8rem;background:#1c140c;color:#fbf7ef;text-decoration:none;padding:.85rem 1.1rem;font:700 .95rem/1.2 system-ui,sans-serif";
  function href(){
    var q="locale="+lang+"&interval=year&next=/"+lang+"/kvizy";
    if(box.checked) q+="&bump=vecere";
    cta.href="/api/vlv/checkout?"+q;
  }
  box.addEventListener("change", href);
  href();
  root.appendChild(cta);
}
paint();
})();</script>
</section>`;
}
