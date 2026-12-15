/**
 * Homepage / subscribe weight-plan box. Pure Mifflin–St Jeor in the browser.
 * Same pace as the diary: about 0.5 kg/week, energy floor 1200/1500 kcal.
 * No network call. Meal photos are absolute magazine URLs.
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
      howTitle: "Jak s talířem pracovat (1–2–3)",
      how: [
        ["Cíl nastaví kcal a bílkoviny", "Bez hladovění: Mifflin–St Jeor drží tempo kolem 0,5 kg týdně a drží spodní hranici energie."],
        ["Klepněte na česká jídla s fotkou", "Uvidíte gramy, kcal a co ještě zbývá do denního talíře — bílkovina i vláknina."],
        ["Křivka váhy + tip k večeři", "Jednoduchý graf tempa a tip z protokolu, ať večer držíte bílkovinu bez těžkého jídla."],
      ],
      demoTitle: "Jak funguje Talíř dlouhověkosti (za 10 sekund denně)",
      demoLead: "Čtyři ukázková jídla — ostrá fotka, gramy, kcal a měřiče bílkovin i vlákniny.",
      meters: "Bílkovina · Vláknina",
      tip: "<strong>Skvělý start!</strong> Chybí už jen 35 g bílkovin pro dnešní den.",
      planTitle: "Vytvoř svůj plán na hubnutí",
      planLead: "Tři stejné kroky jako v Talíři — cíl, míry, doporučený denní příjem.",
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
      activity: "Aktivita",
      acts: [
        ["sedentary", "Sedavý"],
        ["light", "Lehký"],
        ["moderate", "Střední"],
        ["active", "Aktivní"],
      ],
      result: "Tvůj doporučený denní příjem",
      kcal: "kcal",
      protein: "Bílkoviny",
      fat: "Tuky",
      carbs: "Sacharidy",
      fiber: "Vláknina",
      paceLose: "Zhubneš 0,5 kg týdně — cílové váhy dosáhneš přibližně za {w} týdnů",
      paceGain: "Nabereš přibližně {p} kg týdně. Přírůstek je mírný, ne náraz.",
      paceKeep: "Váhu a energii držíš u svého výdeje. Žádný tvrdý deficit.",
      curve: "Křivka tempa",
      save: "Uložit můj plán a otevřít Talíř (3 dny zdarma) →",
      errGoal: "Nejdřív zvol cíl.",
      errBody: "Doplň pohlaví, věk, míry a aktivitu.",
      meals: [
        ["breakfast", "/assets/covers/food-2.webp", "Snídaně", "Snídaně", "Vejce, kváskový chléb a zelenina", "320", "420", 28, 8],
        ["lunch", "/assets/covers/food-3.webp", "Oběd", "Oběd", "Losos nebo kuře se středomořskou zeleninou", "450", "520", 42, 9],
        ["dinner", "/assets/covers/food-4.webp", "Večeře", "Večeře", "Tvaroh s ořechy — lehký večerní talíř", "280", "380", 32, 4],
        ["snack", "/assets/covers/produce.webp", "Svačina", "Svačina", "Jablko, řecký jogurt a hrst ořechů", "220", "260", 14, 6],
      ],
    };
  }
  return {
    howTitle: "How to use the plate (1–2–3)",
    how: [
      ["Goal sets kcal and protein", "No crash diet: Mifflin–St Jeor keeps pace near 0.5 kg/week and respects a safe energy floor."],
      ["Tap meals with photos", "See grams, kcal, and what remains on today's plate — protein and fiber included."],
      ["Weight curve + dinner tip", "A simple pace chart plus a protocol tip so dinner keeps protein without a heavy plate."],
    ],
    demoTitle: "How Longevity Plate works (10 seconds a day)",
    demoLead: "Four sample meals — sharp photo, grams, kcal, and protein/fiber meters.",
    meters: "Protein · Fiber",
    tip: "<strong>Great start!</strong> You still need about 35 g of protein today.",
      planTitle: "Build your weight-loss plan",
      planLead: "The same three diary steps — goal, measures, recommended daily intake.",
      step1: "1. Goal",
      goals: [
        ["lose", "Lose weight"],
        ["maintain", "Maintain weight & energy"],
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
    activity: "Activity",
    acts: [
      ["sedentary", "Sedentary"],
      ["light", "Light"],
      ["moderate", "Moderate"],
      ["active", "Active"],
    ],
    result: "Your recommended daily intake",
    kcal: "kcal",
    protein: "Protein",
    fat: "Fat",
    carbs: "Carbs",
    fiber: "Fiber",
    paceLose: "You'll lose about 0.5 kg a week — roughly {w} weeks to your target",
    paceGain: "You'll gain about {p} kg a week. The surplus stays gentle.",
    paceKeep: "You keep weight and energy at your expenditure. No hard deficit.",
    curve: "Pace curve",
    save: "Save my plan and open the Plate (3 days free) →",
    errGoal: "Choose a goal first.",
    errBody: "Add sex, age, measures, and activity.",
    meals: [
      ["breakfast", "/assets/covers/food-2.webp", "Breakfast", "Breakfast", "Eggs, sourdough, and vegetables", "320", "420", 28, 8],
      ["lunch", "/assets/covers/food-3.webp", "Lunch", "Lunch", "Salmon or chicken with Mediterranean vegetables", "450", "520", 42, 9],
      ["dinner", "/assets/covers/food-4.webp", "Dinner", "Dinner", "Quark with nuts — a light evening plate", "280", "380", 32, 4],
      ["snack", "/assets/covers/produce.webp", "Snack", "Snack", "Apple, Greek yogurt, and a handful of nuts", "220", "260", 14, 6],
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
    fat: t.fat,
    carbs: t.carbs,
    fiber: t.fiber,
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
  // Plain function body — never computePlan.toString() (Workers/esbuild injects __name).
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
    var meters=root.querySelector('[data-plan-meters]');
    var paceEl=root.querySelector('[data-plan-pace]');
    var curve=root.querySelector('[data-plan-curve]');
    var cta=root.querySelector('[data-plan-cta]');
    if(macros){
      macros.innerHTML=
        '<div class="vlv-plan-macro"><b>'+r.kcal+'</b><span>'+T.kcal+'</span></div>'+
        '<div class="vlv-plan-macro"><b>'+r.protein+' g</b><span>'+T.protein+'</span></div>'+
        '<div class="vlv-plan-macro"><b>'+r.fat+' g</b><span>'+T.fat+'</span></div>'+
        '<div class="vlv-plan-macro"><b>'+r.carbs+' g</b><span>'+T.carbs+'</span></div>'+
        '<div class="vlv-plan-macro"><b>'+r.fiber+' g</b><span>'+T.fiber+'</span></div>';
    }
    if(meters){
      var maxK=Math.max(r.tdee, r.kcal, 1);
      meters.innerHTML=
        '<div class="meter"><i style="width:'+Math.round((r.kcal/maxK)*100)+'%"></i><em>'+T.kcal+' '+r.kcal+'</em></div>'+
        '<div class="meter p"><i style="width:'+Math.min(100, Math.round((r.protein/180)*100))+'%"></i><em>'+T.protein+' '+r.protein+' g</em></div>'+
        '<div class="meter f"><i style="width:'+Math.min(100, Math.round((r.fat/100)*100))+'%"></i><em>'+T.fat+' '+r.fat+' g</em></div>'+
        '<div class="meter c"><i style="width:'+Math.min(100, Math.round((r.carbs/350)*100))+'%"></i><em>'+T.carbs+' '+r.carbs+' g</em></div>'+
        '<div class="meter fi"><i style="width:'+Math.min(100, Math.round((r.fiber/35)*100))+'%"></i><em>'+T.fiber+' '+r.fiber+' g</em></div>';
    }
    if(paceEl){
      var p=fmt(r.pace);
      if(state.goal==='lose' && r.weeks) paceEl.textContent=T.paceLose.replace('{p}', p).replace('{w}', String(r.weeks));
      else if(state.goal==='gain' && r.weeks) paceEl.textContent=T.paceGain.replace('{p}', p);
      else paceEl.textContent=T.paceKeep;
    }
    if(curve){
      var start=r.weight, end=state.goal==='maintain'?start:r.target;
      var pts=[];
      for(var i=0;i<=12;i++){
        var w=start+(end-start)*(i/12);
        var x=16+(288*(i/12));
        var minY=Math.min(start,end)-2, maxY=Math.max(start,end)+2;
        var y=100-((w-minY)/((maxY-minY)||1))*80;
        pts.push(x.toFixed(1)+','+y.toFixed(1));
      }
      var goalY=100-((end-(Math.min(start,end)-2))/(((Math.max(start,end)+2)-(Math.min(start,end)-2))||1))*80;
      curve.innerHTML='<line x1="16" y1="'+goalY.toFixed(1)+'" x2="304" y2="'+goalY.toFixed(1)+'" stroke="#d9cbb6" stroke-dasharray="4 4"/><polyline fill="none" stroke="#8a6a2f" stroke-width="2.5" points="'+pts.join(' ')+'"/><circle cx="16" cy="'+pts[0].split(',')[1]+'" r="3.5" fill="#8a6a2f"/><circle cx="304" cy="'+pts[pts.length-1].split(',')[1]+'" r="3.5" fill="#8a6a2f"/>';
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
.vlv-plan-chip{appearance:none;border:1px solid #d9cbb6;background:#fffdf8;color:#1c140c;padding:.55rem .75rem;font:600 .88rem/1.2 system-ui,sans-serif;cursor:pointer}
.vlv-plan-chip.is-on{border-color:#8a6a2f;background:#efe2c4}
.vlv-plan-fields{display:grid;gap:.7rem;margin-top:.75rem}
@media(min-width:640px){.vlv-plan-fields{grid-template-columns:repeat(2,minmax(0,1fr))}}
.vlv-plan-fields label{display:block;font:.82rem/1.3 system-ui,sans-serif;color:#5c4d3a}
.vlv-plan-fields input{display:block;width:100%;margin-top:.28rem;padding:.55rem .65rem;border:1px solid #d9cbb6;background:#fff;font:1rem/1.3 Georgia,serif;color:#1c140c;box-sizing:border-box}
.vlv-plan-nav{display:flex;flex-wrap:wrap;gap:.55rem;margin-top:1rem}
.vlv-plan .btn,.vlv-plan-nav .btn{display:inline-block;margin-top:0;background:#1c140c;color:#fbf7ef;border:0;padding:.75rem 1rem;font:700 .95rem/1.2 system-ui,sans-serif;text-decoration:none;cursor:pointer}
.vlv-plan-macros{display:grid;gap:.55rem;margin-top:.9rem}
@media(min-width:640px){.vlv-plan-macros{grid-template-columns:repeat(5,minmax(0,1fr))}}
.vlv-plan-macro{padding:.7rem .65rem;border:1px solid #d9cbb6;background:#fffdf8;text-align:center}
.vlv-plan-macro b{display:block;font:700 1.15rem/1.2 Georgia,serif}
.vlv-plan-macro span{display:block;margin-top:.25rem;font:.72rem/1.2 system-ui,sans-serif;letter-spacing:.04em;text-transform:uppercase;color:#5c4d3a}
.vlv-plan-meters{margin-top:.85rem;display:grid;gap:.4rem}
.vlv-plan-meters .meter{position:relative;height:1.45rem;border:1px solid #d9cbb6;background:#fff;overflow:hidden}
.vlv-plan-meters .meter i{display:block;height:100%;background:#c4a35a}
.vlv-plan-meters .meter.p i{background:#8a6a2f}
.vlv-plan-meters .meter.f i{background:#b07a3a}
.vlv-plan-meters .meter.c i{background:#9a8a4a}
.vlv-plan-meters .meter.fi i{background:#6f8f5c}
.vlv-plan-meters .meter em{position:absolute;inset:0;display:flex;align-items:center;padding:0 .45rem;font:600 .72rem/1 system-ui,sans-serif;color:#1c140c}
.vlv-plan-pace{margin:.85rem 0 0;font:1rem/1.45 Georgia,serif;color:#1c140c}
.vlv-plan-curve{display:block;width:100%;max-width:28rem;height:auto;margin:.75rem 0 0;border:1px solid #d9cbb6;background:#fff}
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
<div class="vlv-plan-meters" data-plan-meters aria-hidden="true"></div>
<p class="vlv-plan-pace" data-plan-pace></p>
<svg class="vlv-plan-curve" viewBox="0 0 320 120" role="img" aria-label="${t.curve}" data-plan-curve></svg>
<div class="vlv-plan-nav">
<button type="button" class="btn" style="background:#fffdf8;color:#1c140c;border:1px solid #1c140c" data-plan-back="3">${t.back}</button>
<a class="btn" data-plan-cta href="${href}">${t.save}</a>
</div>
</div>
<p class="vlv-plan-err" data-plan-err role="alert"></p>
</div>
${planWizardScript(cs, href)}
</section>`;
}
