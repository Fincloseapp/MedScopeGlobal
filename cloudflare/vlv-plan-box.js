/**
 * Homepage / subscribe weight-plan box. Science-based intake in the browser
 * (~0.5 kg/week, energy floor 1200/1500 kcal). Visitor copy stays plain —
 * no formula names. Meal photos are absolute magazine URLs.
 */

const PLATE = "https://vialongevita.com/assets/covers/plate.webp";

/** Diary `Ud` — keep the rounding so a 6 kg gap lands on 13 weeks at ~0.5 kg/week. Self-contained so toString() runs in the browser. */
export function computePlan(state) {
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const sex = state.sex === "m" ? "m" : "f";
  const age = clamp(Math.round(Number(state.age)), 18, 90);
  const height = clamp(Number(state.height), 130, 220);
  const weight = clamp(Number(state.weight), 40, 250);
  const target = clamp(Number(state.target), 40, 250);
  const factors = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725 };
  const factor = factors[state.activity] || 1.55;
  const bmr = 10 * weight + 6.25 * height - 5 * age + (sex === "m" ? 5 : -161);
  const tdee = bmr * factor;
  const floor = sex === "f" ? 1200 : 1500;
  let kcal = tdee;
  if (state.goal === "lose") kcal = Math.max(floor, tdee - (0.5 * 7700) / 7);
  else if (state.goal === "gain") kcal = tdee + 250;
  kcal = Math.round(kcal);
  const pace = ((tdee - kcal) * 7) / 7700;
  let proteinPerKg = 1.6;
  if (state.goal === "lose") proteinPerKg = 2;
  else if (state.goal === "gain") proteinPerKg = 1.8;
  const protein = Math.round(proteinPerKg * weight);
  let fat = (state.goal === "lose" ? 0.8 : 1) * weight;
  const minFat = (kcal * 0.25) / 9;
  const maxFat = (kcal * 0.35) / 9;
  if (fat < minFat) fat = minFat;
  if (state.goal !== "gain" && fat > maxFat) fat = maxFat;
  fat = Math.round(fat);
  let carbs = Math.round((kcal - protein * 4 - fat * 9) / 4);
  if (carbs < 0) {
    const over = protein * 4 + fat * 9 - kcal;
    fat = Math.max(0, fat - Math.ceil(over / 9));
    carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  }
  const fiber = clamp(Math.round((kcal / 1000) * 14), 25, 35);
  const gap = weight - target;
  let weeks = null;
  if (state.goal === "lose" && gap > 0 && pace > 0.05) weeks = Math.ceil(gap / pace);
  if (state.goal === "gain" && gap < 0 && pace < -0.05) weeks = Math.ceil(Math.abs(gap / pace));
  return {
    kcal,
    protein,
    fat,
    carbs,
    fiber,
    tdee: Math.round(tdee),
    bmr: Math.round(bmr),
    pace,
    weeks,
    birthYear: new Date().getFullYear() - age,
    age,
    height,
    weight,
    target,
  };
}

function img(src, alt) {
  const abs = src.startsWith("https://") ? src : `https://vialongevita.com${src}`;
  return `<img src="${abs}" alt="${alt}" width="480" height="360" loading="lazy" decoding="async" data-vlv-plate-img="1" onerror="this.onerror=null;this.src='${PLATE}'"/>`;
}

function meal(id, photo, alt, title, detail, grams, kcal, protein, fiber, labels) {
  const pW = Math.min(100, Math.round((protein / 140) * 100));
  const fW = Math.min(100, Math.round((fiber / 30) * 100));
  return `<article class="vlv-talir-meal" data-meal="${id}" role="listitem">
${img(photo, alt)}
<div class="body">
<strong>${title}</strong>
<span>${detail}</span>
<span class="vlv-talir-meta">${grams}&nbsp;g · ${kcal}&nbsp;kcal</span>
<div class="vlv-talir-meters" aria-label="${labels}">
<div class="meter"><i style="width:${pW}%"></i><em>${labels.split(" · ")[0]} ${protein}&nbsp;g</em></div>
<div class="meter fiber"><i style="width:${fW}%"></i><em>${labels.split(" · ")[1]} ${fiber}&nbsp;g</em></div>
</div>
</div>
</article>`;
}

function copyFor(cs) {
  if (cs) {
    return {
      howTitle: "Jak s Talířem pracovat (1–2–3)",
      how: [
        [
          "Vědecký výpočet denního cíle",
          "Spočítáme příjem tak, abyste hubli asi 0,5 kg týdně — bez hladu a bez extrémů.",
        ],
        [
          "Jídlo z fotky za ~10 sekund",
          "Snídaně, oběd v restauraci nebo rohlík se šunkou — bez kuchyňské váhy.",
        ],
        [
          "Chytrý tip k večeři",
          "Jednoduchý tip, jak večer doplnit bílkoviny bez těžkého jídla.",
        ],
      ],
      demoTitle: "Talíř — jídla podle fotky",
      demoLead:
        "Běžná česká jídla: snídaně, oběd, večeře i svačina. Klepněte a uvidíte kcal a bílkoviny.",
      meters: "Bílkovina · Vláknina",
      tip: "<strong>Chytrý tip k večeři:</strong> chybí ještě asi 35 g bílkovin — sáhněte po tvarohu, vejcích nebo šunce, ne po těžké omáčce.",
      planTitle: "Spočítat můj plán zdarma",
      planLead:
        "Tři krátké kroky. Vědecký výpočet nastaví denní kcal a bílkoviny tak, abyste hubli asi 0,5 kg týdně bez hladu.",
      step1: "1. Cíl",
      goals: [
        ["lose", "Zhubnout"],
        ["maintain", "Udržet váhu a energii"],
        ["gain", "Nabrat svaly"],
      ],
      next: "Další krok",
      back: "Zpět",
      step2: "2. Míry a pohyb",
      sexLabel: "Pohlaví",
      woman: "Žena",
      man: "Muž",
      age: "Věk",
      height: "Výška (cm)",
      weight: "Současná váha (kg)",
      target: "Cílová váha (kg)",
      activity: "Jak vypadá váš běžný den?",
      acts: [
        ["sedentary", "Sedavý — většinu dne sezení, krátké cesty pěšky"],
        ["light", "Lehká — práce vsedě + krátké procházky nebo 1× týdně pohyb"],
        ["moderate", "Střední — kancelářská práce + 2–3× týdně svižná chůze nebo sport"],
        ["active", "Vysoká — fyzická práce nebo sport téměř každý den"],
      ],
      result: "Váš denní cíl (zdarma)",
      kcal: "kcal denně",
      protein: "bílkoviny",
      paceLose: "Tempo asi 0,5 kg týdně — k cílové váze zhruba za {w} týdnů, bez hladu.",
      paceGain: "Mírný přírůstek kolem {p} kg týdně — bez zbytečných extrémů.",
      paceKeep: "Držíte váhu a energii u svého běžného dne — bez drastických omezení.",
      unlockTitle: "Uložit plán a odemknout Talíř",
      unlockLead:
        "3 dny zdarma v aplikaci ViaLongeVita (Talíř + Deník). Pak 199 Kč/měsíc nebo 1 490 Kč/rok.",
      save: "Uložit plán a vyzkoušet 3 dny zdarma →",
      errGoal: "Nejdřív zvolte cíl.",
      errBody: "Doplňte pohlaví, věk, míry a aktivitu.",
      meals: [
        [
          "breakfast",
          "/assets/covers/food-2.webp",
          "Snídaně",
          "Snídaně",
          "Rohlík se šunkou, sýrem a okurkou",
          "280",
          "390",
          24,
          3,
        ],
        [
          "lunch",
          "/assets/covers/food-3.webp",
          "Oběd",
          "Oběd v restauraci",
          "Svíčková s knedlíkem — běžný český oběd",
          "520",
          "640",
          38,
          5,
        ],
        [
          "dinner",
          "/assets/covers/food-4.webp",
          "Večeře",
          "Večeře",
          "Tvaroh s ovocem — lehký tip k večeři",
          "280",
          "320",
          28,
          4,
        ],
        [
          "snack",
          "/assets/covers/produce.webp",
          "Svačina",
          "Svačina",
          "Jablko a hrst ořechů cestou z práce",
          "180",
          "220",
          6,
          5,
        ],
      ],
    };
  }
  return {
    howTitle: "How to use the Plate (1–2–3)",
    how: [
      [
        "A science-based daily target",
        "We set intake so you lose about 0.5 kg a week — without hunger or extremes.",
      ],
      [
        "Meals from a photo in ~10 seconds",
        "Breakfast, a restaurant lunch, or a ham roll — no kitchen scale.",
      ],
      [
        "Smart dinner tip",
        "A simple tip to hit protein in the evening without a heavy plate.",
      ],
    ],
    demoTitle: "Plate — meals from a photo",
    demoLead: "Everyday meals: breakfast, lunch, dinner, snack. Tap to see kcal and protein.",
    meters: "Protein · Fiber",
    tip: "<strong>Smart dinner tip:</strong> you still need about 35 g of protein — choose quark, eggs, or ham, not a heavy sauce.",
    planTitle: "Calculate my plan free",
    planLead:
      "Three short steps. A science-based calculation sets daily kcal and protein so you lose about 0.5 kg a week without hunger.",
    step1: "1. Goal",
    goals: [
      ["lose", "Lose weight"],
      ["maintain", "Keep weight & energy"],
      ["gain", "Build muscle"],
    ],
    next: "Next step",
    back: "Back",
    step2: "2. Measures and activity",
    sexLabel: "Sex",
    woman: "Female",
    man: "Male",
    age: "Age",
    height: "Height (cm)",
    weight: "Current weight (kg)",
    target: "Target weight (kg)",
    activity: "What does a normal day look like?",
    acts: [
      ["sedentary", "Sedentary — mostly sitting, short walks only"],
      ["light", "Light — desk work + short walks or movement 1× a week"],
      ["moderate", "Moderate — office work + brisk walking or sport 2–3× a week"],
      ["active", "High — physical work or sport almost every day"],
    ],
    result: "Your daily target (free)",
    kcal: "kcal / day",
    protein: "protein",
    paceLose: "About 0.5 kg a week — roughly {w} weeks to your target, without hunger.",
    paceGain: "A gentle gain of about {p} kg a week — no extremes.",
    paceKeep: "You hold weight and energy for a normal day — no harsh cuts.",
    unlockTitle: "Save the plan and unlock the Plate",
    unlockLead:
      "3 days free in the ViaLongeVita app (Plate + Journal). Then 199 CZK/month or 1,490 CZK/year.",
    save: "Save plan and try 3 days free →",
    errGoal: "Choose a goal first.",
    errBody: "Add sex, age, measures, and activity.",
    meals: [
      [
        "breakfast",
        "/assets/covers/food-2.webp",
        "Breakfast",
        "Breakfast",
        "Roll with ham, cheese, and cucumber",
        "280",
        "390",
        24,
        3,
      ],
      [
        "lunch",
        "/assets/covers/food-3.webp",
        "Lunch",
        "Restaurant lunch",
        "Czech svíčková with dumplings — an ordinary lunch",
        "520",
        "640",
        38,
        5,
      ],
      [
        "dinner",
        "/assets/covers/food-4.webp",
        "Dinner",
        "Dinner",
        "Quark with fruit — a light dinner tip",
        "280",
        "320",
        28,
        4,
      ],
      [
        "snack",
        "/assets/covers/produce.webp",
        "Snack",
        "Snack",
        "Apple and a handful of nuts on the way home",
        "180",
        "220",
        6,
        5,
      ],
    ],
  };
}

function planWizardScript(cs, diary) {
  const t = copyFor(cs);
  const text = {
    tip: t.tip,
    paceLose: t.paceLose,
    paceGain: t.paceGain,
    paceKeep: t.paceKeep,
    errGoal: t.errGoal,
    errBody: t.errBody,
    protein: t.protein,
    kcal: t.kcal,
  };
  return `<script>
(function(){
  var root=document.getElementById('vlv-plan-wizard');
  if(!root||root.getAttribute('data-bound')==='1') return;
  root.setAttribute('data-bound','1');
  var diary=${JSON.stringify(diary)};
  var cs=${cs ? "true" : "false"};
  var T=${JSON.stringify(text)};
  var compute=function(state){
    function clamp(n,a,b){return Math.min(b,Math.max(a,n));}
    var sex=state.sex==='m'?'m':'f';
    var age=clamp(Math.round(Number(state.age)),18,90);
    var height=clamp(Number(state.height),130,220);
    var weight=clamp(Number(state.weight),40,250);
    var target=clamp(Number(state.target),40,250);
    var factors={sedentary:1.2,light:1.375,moderate:1.55,active:1.725};
    var factor=factors[state.activity]||1.55;
    var bmr=10*weight+6.25*height-5*age+(sex==='m'?5:-161);
    var tdee=bmr*factor;
    var floor=sex==='f'?1200:1500;
    var kcal=tdee;
    if(state.goal==='lose') kcal=Math.max(floor,tdee-(0.5*7700)/7);
    else if(state.goal==='gain') kcal=tdee+250;
    kcal=Math.round(kcal);
    var pace=((tdee-kcal)*7)/7700;
    var proteinPerKg=1.6;
    if(state.goal==='lose') proteinPerKg=2;
    else if(state.goal==='gain') proteinPerKg=1.8;
    var protein=Math.round(proteinPerKg*weight);
    var fat=(state.goal==='lose'?0.8:1)*weight;
    var minFat=(kcal*0.25)/9;
    var maxFat=(kcal*0.35)/9;
    if(fat<minFat) fat=minFat;
    if(state.goal!=='gain' && fat>maxFat) fat=maxFat;
    fat=Math.round(fat);
    var carbs=Math.round((kcal-protein*4-fat*9)/4);
    if(carbs<0){
      var over=protein*4+fat*9-kcal;
      fat=Math.max(0,fat-Math.ceil(over/9));
      carbs=Math.max(0,Math.round((kcal-protein*4-fat*9)/4));
    }
    var fiber=clamp(Math.round((kcal/1000)*14),25,35);
    var gap=weight-target;
    var weeks=null;
    if(state.goal==='lose' && gap>0 && pace>0.05) weeks=Math.ceil(gap/pace);
    if(state.goal==='gain' && gap<0 && pace<-0.05) weeks=Math.ceil(Math.abs(gap/pace));
    return {kcal:kcal,protein:protein,fat:fat,carbs:carbs,fiber:fiber,tdee:Math.round(tdee),bmr:Math.round(bmr),pace:pace,weeks:weeks,birthYear:(new Date()).getFullYear()-age,age:age,height:height,weight:weight,target:target};
  };
  var state={goal:'',sex:'',activity:'',age:35,height:170,weight:78,target:72};
  var box=document.getElementById('vlv-talir-result');
  document.querySelectorAll('#talir-demo [data-meal]').forEach(function(btn){
    btn.addEventListener('click', function(){
      if(!box) return;
      box.className='vlv-talir-result is-on';
      box.innerHTML='<p style="margin:0;font:1.05rem/1.45 Georgia,serif">'+T.tip+'</p>';
    });
  });
  function showStep(n){
    root.querySelectorAll('.vlv-plan-step').forEach(function(el){
      el.classList.toggle('is-on', el.getAttribute('data-step')===String(n));
    });
  }
  function err(msg){
    var el=root.querySelector('[data-plan-err]');
    if(!el) return;
    if(!msg){ el.className='vlv-plan-err'; el.textContent=''; return; }
    el.className='vlv-plan-err is-on'; el.textContent=msg;
  }
  function mark(sel, key, val){
    root.querySelectorAll(sel).forEach(function(btn){
      btn.classList.toggle('is-on', btn.getAttribute(key)===val);
    });
  }
  root.querySelectorAll('[data-plan-goal]').forEach(function(btn){
    btn.addEventListener('click', function(){ state.goal=btn.getAttribute('data-plan-goal')||''; mark('[data-plan-goal]','data-plan-goal',state.goal); err(''); });
  });
  root.querySelectorAll('[data-plan-sex]').forEach(function(btn){
    btn.addEventListener('click', function(){ state.sex=btn.getAttribute('data-plan-sex')||''; mark('[data-plan-sex]','data-plan-sex',state.sex); err(''); });
  });
  root.querySelectorAll('[data-plan-act]').forEach(function(btn){
    btn.addEventListener('click', function(){ state.activity=btn.getAttribute('data-plan-act')||''; mark('[data-plan-act]','data-plan-act',state.activity); err(''); });
  });
  function num(sel, fallback){
    var el=root.querySelector(sel);
    var v=el?Number(String(el.value||'').replace(',','.')):NaN;
    return Number.isFinite(v)?v:fallback;
  }
  function fill(){
    state.age=num('[data-plan-age]', state.age);
    state.height=num('[data-plan-height]', state.height);
    state.weight=num('[data-plan-weight]', state.weight);
    state.target=num('[data-plan-target]', state.target);
  }
  function fmt(n){
    var s=Math.abs(Number(n)||0).toFixed(1);
    return cs?s.replace('.',','):s;
  }
  function render(r){
    var macros=root.querySelector('[data-plan-macros]');
    var paceEl=root.querySelector('[data-plan-pace]');
    var cta=root.querySelector('[data-plan-cta]');
    if(macros){
      macros.innerHTML=
        '<div class="vlv-plan-macro is-hero"><b>'+r.kcal+'</b><span>'+T.kcal+'</span></div>'+
        '<div class="vlv-plan-macro is-hero"><b>'+r.protein+' g</b><span>'+T.protein+'</span></div>';
    }
    if(paceEl){
      var p=fmt(Math.abs(r.pace));
      if(state.goal==='lose' && r.weeks) paceEl.textContent=T.paceLose.replace('{p}', p).replace('{w}', String(r.weeks));
      else if(state.goal==='gain' && r.weeks) paceEl.textContent=T.paceGain.replace('{p}', p);
      else paceEl.textContent=T.paceKeep;
    }
    if(cta){
      var q=new URLSearchParams({
        goal: state.goal,
        sex: state.sex,
        age: String(r.age),
        birthYear: String(r.birthYear),
        height: String(Math.round(r.height)),
        weight: String(Math.round(r.weight*10)/10),
        target: String(Math.round(r.target*10)/10),
        activity: state.activity,
        kcal: String(r.kcal),
        protein: String(r.protein),
        fat: String(r.fat),
        carbs: String(r.carbs),
        fiber: String(r.fiber),
        weeks: r.weeks!=null?String(r.weeks):'',
        trial: '1',
        openCheckout: '1',
        source: 'magazine'
      });
      cta.href=diary+(diary.indexOf('?')>=0?'&':'?')+q.toString();
    }
  }
  var next1=root.querySelector('[data-plan-next="1"]');
  var next2=root.querySelector('[data-plan-next="2"]');
  var back2=root.querySelector('[data-plan-back="2"]');
  var back3=root.querySelector('[data-plan-back="3"]');
  if(next1) next1.addEventListener('click', function(){
    if(!state.goal){ err(T.errGoal); return; }
    err(''); showStep(2);
  });
  if(next2) next2.addEventListener('click', function(){
    fill();
    if(!state.sex || !state.activity){ err(T.errBody); return; }
    var r=compute(state);
    if(!r || !Number.isFinite(r.kcal)){ err(T.errBody); return; }
    err(''); render(r); showStep(3);
  });
  if(back2) back2.addEventListener('click', function(){ err(''); showStep(1); });
  if(back3) back3.addEventListener('click', function(){ err(''); showStep(2); });
})();
</script>`;
}

const BOX_CSS = `<style>
.vlv-talir-how{display:grid;gap:.75rem;margin:1rem 0 0}
@media(min-width:720px){.vlv-talir-how{grid-template-columns:repeat(3,minmax(0,1fr))}}
.vlv-talir-how-card{padding:1rem 1.05rem;border:1px solid #d9cbb6;background:#fbf7ef}
.vlv-talir-how-card .n{display:inline-block;font:700 .78rem/1 Georgia,serif;letter-spacing:.06em;color:#8a6a2f;margin-bottom:.45rem}
.vlv-talir-how-card strong{display:block;font:700 1.02rem/1.3 Georgia,serif}
.vlv-talir-how-card p{margin:.45rem 0 0;font:.92rem/1.45 Georgia,serif;color:#3d3226}
.vlv-talir-grid{display:grid;gap:.85rem;margin:1rem 0 0}
@media(min-width:720px){.vlv-talir-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(min-width:980px){.vlv-talir-grid{grid-template-columns:repeat(4,minmax(0,1fr))}}
.vlv-talir-meal{display:block;width:100%;text-align:left;padding:0;border:1px solid #d9cbb6;background:#fbf7ef;color:inherit;font:inherit;cursor:pointer}
.vlv-talir-meal img{display:block;width:100%;height:auto;object-fit:cover;aspect-ratio:4/3;background:#efe6d6}
.vlv-talir-meal .body{padding:.85rem .9rem 1rem}
.vlv-talir-meal strong{display:block;font:700 1rem/1.25 Georgia,serif}
.vlv-talir-meal span{display:block;margin-top:.35rem;font:.88rem/1.4 system-ui,sans-serif;color:#5c4d3a}
.vlv-talir-meta{font:600 .82rem/1.3 system-ui,sans-serif!important;color:#1c140c!important}
.vlv-talir-meters{margin-top:.7rem;display:grid;gap:.4rem}
.vlv-talir-meters .meter{position:relative;height:1.55rem;border:1px solid #d9cbb6;background:#fff;overflow:hidden}
.vlv-talir-meters .meter i{display:block;height:100%;background:#c4a35a}
.vlv-talir-meters .meter.fiber i{background:#6f8f5c}
.vlv-talir-meters .meter em{position:absolute;inset:0;display:flex;align-items:center;padding:0 .45rem;font:600 .72rem/1 system-ui,sans-serif;letter-spacing:.02em;color:#1c140c}
.vlv-talir-result{margin:1.1rem 0 0;padding:1rem 1.05rem;border-left:3px solid #8a6a2f;background:#f3ecdf;display:none}
.vlv-talir-result.is-on{display:block}
.vlv-plan{margin:1.75rem 0 0;padding:1.15rem 1.05rem;border:1px solid #d9cbb6;background:#fbf7ef}
.vlv-plan h3{margin:0;font:1.28rem/1.25 Georgia,serif}
.vlv-plan .lead{margin:.45rem 0 0;font:.95rem/1.45 Georgia,serif;color:#3d3226}
.vlv-plan-step{display:none;margin-top:1rem}
.vlv-plan-step.is-on{display:block}
.vlv-plan-chips{display:flex;flex-wrap:wrap;gap:.45rem;margin-top:.65rem}
.vlv-plan-chip{appearance:none;border:1px solid #d9cbb6;background:#fffdf8;color:#1c140c;padding:.65rem .85rem;font:600 .88rem/1.35 system-ui,sans-serif;cursor:pointer;text-align:left;max-width:100%}
.vlv-plan-chip.is-on{border-color:#8a6a2f;background:#efe2c4}
.vlv-plan-chips[aria-label*="den"],.vlv-plan-chips[aria-label*="day"],.vlv-plan-chips[aria-label*="Aktivita"],.vlv-plan-chips[aria-label*="Activity"],.vlv-plan-chips[aria-label*="vypadá"],.vlv-plan-chips[aria-label*="look"]{display:grid;grid-template-columns:1fr;gap:.45rem}
@media(min-width:640px){.vlv-plan-chips[aria-label*="den"],.vlv-plan-chips[aria-label*="day"],.vlv-plan-chips[aria-label*="Aktivita"],.vlv-plan-chips[aria-label*="Activity"],.vlv-plan-chips[aria-label*="vypadá"],.vlv-plan-chips[aria-label*="look"]{grid-template-columns:1fr 1fr}}
.vlv-plan-fields{display:grid;gap:.7rem;margin-top:.75rem}
@media(min-width:640px){.vlv-plan-fields{grid-template-columns:repeat(2,minmax(0,1fr))}}
.vlv-plan-fields label{display:block;font:.82rem/1.3 system-ui,sans-serif;color:#5c4d3a}
.vlv-plan-fields input{display:block;width:100%;margin-top:.28rem;padding:.55rem .65rem;border:1px solid #d9cbb6;background:#fff;font:1rem/1.3 Georgia,serif;color:#1c140c;box-sizing:border-box}
.vlv-plan-nav{display:flex;flex-wrap:wrap;gap:.55rem;margin-top:1rem}
.vlv-plan .btn,.vlv-plan-nav .btn{display:inline-block;margin-top:0;background:#1c140c;color:#fbf7ef;border:0;padding:.75rem 1rem;font:700 .95rem/1.2 system-ui,sans-serif;text-decoration:none;cursor:pointer}
.vlv-plan-macros{display:grid;gap:.75rem;margin-top:.9rem;grid-template-columns:1fr 1fr}
.vlv-plan-macro{padding:1rem .85rem;border:1px solid #d9cbb6;background:#fffdf8;text-align:center}
.vlv-plan-macro.is-hero{background:#fff;border-color:#8a6a2f}
.vlv-plan-macro b{display:block;font:700 clamp(1.45rem,5vw,1.85rem)/1.15 Georgia,serif;color:#1c140c}
.vlv-plan-macro span{display:block;margin-top:.35rem;font:.78rem/1.25 system-ui,sans-serif;letter-spacing:.03em;text-transform:uppercase;color:#5c4d3a}
.vlv-plan-pace{margin:.85rem 0 0;font:1.02rem/1.5 Georgia,serif;color:#1c140c}
.vlv-plan-unlock{margin:1.15rem 0 0;padding:1.05rem 1rem;border:1px solid #c4a35a;background:#f3ecdf}
.vlv-plan-unlock strong{display:block;font:700 1.05rem/1.3 Georgia,serif}
.vlv-plan-unlock p{margin:.4rem 0 0;font:.92rem/1.45 Georgia,serif;color:#3d3226}
.vlv-plan-err{margin:.65rem 0 0;font:.9rem/1.4 system-ui,sans-serif;color:#8a3b2f;display:none}
.vlv-plan-err.is-on{display:block}
</style>`;

export function talirDemoHtml(locale, diary) {
  const cs = locale !== "en";
  const t = copyFor(cs);
  const href = String(diary || "https://jidlo.vialongevita.com");
  const how = t.how
    .map(
      (row, i) =>
        `<article class="vlv-talir-how-card"><span class="n">${i + 1}</span><strong>${row[0]}</strong><p>${row[1]}</p></article>`
    )
    .join("");
  const meals = t.meals
    .map((m) => meal(m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], m[8], t.meters))
    .join("");
  const goals = t.goals
    .map(([id, label]) => `<button type="button" class="vlv-plan-chip" data-plan-goal="${id}">${label}</button>`)
    .join("");
  const acts = t.acts
    .map(([id, label]) => `<button type="button" class="vlv-plan-chip" data-plan-act="${id}">${label}</button>`)
    .join("");
  return `<section id="talir-demo" data-vlv-talir-demo="1" style="margin:2rem 0;padding:1.35rem 1.2rem;border:1px solid #d9cbb6;background:#fffdf8;color:#1c140c">
${BOX_CSS}
<div class="vlv-talir-block">
<h2 style="margin:0;font:1.45rem/1.25 Georgia,serif">${t.howTitle}</h2>
<div class="vlv-talir-how">${how}</div>
</div>
<div class="vlv-talir-block" style="margin-top:1.6rem">
<h2 style="margin:0;font:1.45rem/1.25 Georgia,serif">${t.demoTitle}</h2>
<p style="margin:.55rem 0 0;font:1rem/1.5 Georgia,serif;color:#3d3226">${t.demoLead}</p>
<div class="vlv-talir-grid" role="list">${meals}</div>
<div class="vlv-talir-result" id="vlv-talir-result" role="status" aria-live="polite"></div>
</div>
<div class="vlv-plan" id="vlv-plan-wizard" data-vlv-plan-wizard="1">
<h3>${t.planTitle}</h3>
<p class="lead">${t.planLead}</p>
<div class="vlv-plan-step is-on" data-step="1">
<p style="margin:0;font:700 .95rem/1.3 Georgia,serif">${t.step1}</p>
<div class="vlv-plan-chips" role="group" aria-label="${t.step1}">${goals}</div>
<div class="vlv-plan-nav"><button type="button" class="btn" data-plan-next="1">${t.next}</button></div>
</div>
<div class="vlv-plan-step" data-step="2">
<p style="margin:0;font:700 .95rem/1.3 Georgia,serif">${t.step2}</p>
<div class="vlv-plan-chips" role="group" aria-label="${t.sexLabel}">
<button type="button" class="vlv-plan-chip" data-plan-sex="f">${t.woman}</button>
<button type="button" class="vlv-plan-chip" data-plan-sex="m">${t.man}</button>
</div>
<div class="vlv-plan-fields">
<label>${t.age}<input type="number" inputmode="numeric" min="18" max="90" data-plan-age value="40"/></label>
<label>${t.height}<input type="number" inputmode="decimal" min="130" max="220" data-plan-height value="170"/></label>
<label>${t.weight}<input type="number" inputmode="decimal" min="40" max="250" step="0.1" data-plan-weight value="80"/></label>
<label>${t.target}<input type="number" inputmode="decimal" min="40" max="250" step="0.1" data-plan-target value="74"/></label>
</div>
<p style="margin:.85rem 0 0;font:700 .9rem/1.3 Georgia,serif">${t.activity}</p>
<div class="vlv-plan-chips" role="group" aria-label="${t.activity}">${acts}</div>
<div class="vlv-plan-nav">
<button type="button" class="btn" style="background:#fffdf8;color:#1c140c;border:1px solid #1c140c" data-plan-back="2">${t.back}</button>
<button type="button" class="btn" data-plan-next="2">${t.next}</button>
</div>
</div>
<div class="vlv-plan-step" data-step="3">
<p style="margin:0;font:700 .95rem/1.3 Georgia,serif">${t.result}</p>
<div class="vlv-plan-macros" data-plan-macros></div>
<p class="vlv-plan-pace" data-plan-pace></p>
<div class="vlv-plan-unlock">
<strong>${t.unlockTitle}</strong>
<p>${t.unlockLead}</p>
<div class="vlv-plan-nav" style="margin-top:.85rem">
<button type="button" class="btn" style="background:#fffdf8;color:#1c140c;border:1px solid #1c140c" data-plan-back="3">${t.back}</button>
<a class="btn" data-plan-cta href="${href}">${t.save}</a>
</div>
</div>
</div>
<p class="vlv-plan-err" data-plan-err role="alert"></p>
</div>
${planWizardScript(cs, href)}
</section>`;
}
