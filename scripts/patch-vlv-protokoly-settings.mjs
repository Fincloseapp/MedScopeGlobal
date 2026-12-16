/**
 * Inject interactive personal-settings + dose logic into static VLV protokoly shells.
 * Live Free Workers serve frozen HTML (no React) — without this boot the dossier form is dead.
 * Supports CS + EN shells (label maps + COPY switch on document.lang / path).
 *
 * Usage: node scripts/patch-vlv-protokoly-settings.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const targets = [
  "cloudflare/vlv-static/public/_vlv/cs/vialongevita/protokoly.html",
  "cloudflare/vlv-static/public/_vlv/cs/vialongevita/protokoly/index.html",
  "cloudflare/vlv-static/public/_vlv/en/vialongevita/protokoly.html",
  "cloudflare/vlv-static/public/cs/vialongevita/protokoly.html",
  "cloudflare/vlv-static/public/cs/vialongevita/protokoly/index.html",
  "cloudflare/vlv-static/public/cs/protokoly.html",
  "cloudflare/vlv-static/public/cs/protokoly/index.html",
  "cloudflare/vlv-static/public/cs/vlv-protokoly.html",
  "cloudflare/vlv-static/public/cs/vlv-protokoly/index.html",
  "cloudflare/vlv-static/public/protokoly.html",
  "cloudflare/vlv-static/public/en/vialongevita/protokoly.html",
  "cloudflare/vlv-static/public/en/vlv-protokoly.html",
  "public/_vlv/cs/vialongevita/protokoly.html",
  "public/_vlv/en/vialongevita/protokoly.html",
];

const STYLE_ID = "vlv-protocol-readable-gender";
const GENDER_ID = "vlv-protocol-gender-boot";
const SETTINGS_ID = "vlv-protocol-settings-boot";
const QA_MARKER = "sheet-uniform-2026-12-05";

const STYLE = `<style id="${STYLE_ID}">
.vlv-exercise-copy h4{font-size:clamp(1.4rem,2.5vw,1.8rem)!important;line-height:1.2!important;color:#0f1419!important;font-weight:700!important}
.vlv-exercise-copy p,.vlv-sheet-caption{font-size:clamp(1.1rem,2.1vw,1.28rem)!important;line-height:1.55!important;color:#121820!important;font-weight:600!important}
.vlv-exercise-copy dt{color:#1a222b!important;font-size:.8rem!important;font-weight:700!important}
.vlv-exercise-copy dd{font-size:1.08rem!important;color:#0f1419!important;font-weight:650!important}
.vlv-exercise-media .vlv-sheet-steps{display:grid!important;grid-template-columns:1fr 1fr!important;gap:.65rem!important;align-items:stretch!important}
@media (min-width:720px){.vlv-exercise-media .vlv-sheet-steps{grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:.72rem!important}}
.vlv-exercise-media .vlv-sheet-step{min-width:0!important;display:flex!important;flex-direction:column!important}
.vlv-exercise-media .vlv-sheet-frame{aspect-ratio:520/560!important;width:100%!important;height:auto!important;min-height:0!important;max-height:none!important;border-radius:12px!important;overflow:hidden!important;background:linear-gradient(180deg,#fbf8f2 0%,#efe8dc 100%)!important;border:1px solid rgba(28,20,12,.12)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.75),0 10px 22px rgba(28,20,12,.07)!important}
.vlv-exercise-media .vlv-sheet-frame.is-hero{max-width:min(100%,320px)!important;margin-inline:0!important}
.vlv-exercise-media .vlv-sheet-img{display:block!important;width:100%!important;height:100%!important;object-fit:contain!important;object-position:center bottom!important;transform:none!important}
.vlv-exercise-media .vlv-sheet-step-num{top:.45rem!important;left:.45rem!important;min-width:1.6rem!important;height:1.6rem!important;border-radius:.4rem!important;background:#1c140c!important;color:#f6f1e7!important;font-size:.88rem!important;font-weight:800!important;box-shadow:0 1px 2px rgba(0,0,0,.18)!important}
.vlv-look-preview .vlv-sheet-frame,.vlv-look.is-collapsed .vlv-sheet-frame{max-width:11rem!important;min-height:0!important;aspect-ratio:520/560!important}
.vlv-look-preview .vlv-sheet-img{transform:none!important}
.vlv-dossier-photo-img{width:min(100%,280px)!important;height:auto!important;min-height:240px!important;object-fit:contain!important}
html[data-vlv-gender="female"] .vlv-look-preview img{content:url("/assets/vialongevita/protocols/exercises/female/squat-panel.jpg")}
.vlv-adjust{margin:.35rem 0 0;font:.9rem/1.4 system-ui,sans-serif;color:#5c4a32}
.vlv-settings-live{margin:.75rem 0 0;padding:.65rem .75rem;border-left:3px solid #c9a227;background:#fbf7ef;font:.92rem/1.45 system-ui,sans-serif;color:#5c4a32}
.vlv-dossier-sheet{margin-top:1.25rem}
@media (max-width:640px){
  .vlv-exercise-copy h4{font-size:1.35rem!important}
  .vlv-exercise-copy p,.vlv-sheet-caption{font-size:1.08rem!important}
  .vlv-exercise-media .vlv-sheet-steps{gap:.55rem!important}
}
</style>`;

const SCRIPT = `<script id="${SETTINGS_ID}">
(function(){
  var PROFILE_KEY="vlv_body_profile_v1";
  var AVATAR_KEY="vlv_flow_avatar_v2";
  var GENDER_KEY="vlv-protocol-gender";
  var MALE="/assets/vialongevita/protocols/exercises/";
  var FEMALE="/assets/vialongevita/protocols/exercises/female/";
  function isEn(){
    try{
      var lang=(document.documentElement.getAttribute("lang")||"").toLowerCase();
      if(lang.indexOf("en")===0) return true;
      if((location.pathname||"").indexOf("/en")===0) return true;
    }catch(e){}
    return false;
  }
  var EN=isEn();
  var COPY=EN?{
    ageTitle:{"18-39":"Strength and fitness in reserve","40-59":"Muscle, steady bones and a calm back","60+":"Sure steps and balance"},
    ageLabel:{"18-39":"18–39","40-59":"40–59","60+":"60+"},
    notes:{
      female:"For women we keep the knee in line. After forty we add moves that suit the bones of the hip and back.",
      male:"For men we add grip and short efforts for breath and heart, when age allows. Pressure in the chest means stop, not another round.",
      "18-39":"You build strength, longer easy movement and short faster pieces. Desk posture comes back with a move at the wall.",
      "40-59":"We look after muscle, hips and the back. The pace is one you can repeat next week.",
      "60+":"Standing up from a chair, balance on one leg and a brisk walk. A hand on the wall is welcome.",
      bodyweight:"A floor, a chair and a wall are enough. A towel in a doorway stands in for a machine.",
      dumbbells:"The dumbbell should be light enough for eight clean reps. If your back rounds, it is heavy.",
      gym:"Machines guide the movement. A big barbell is not required. Your back has support.",
      longevity:"The week puts strength, heart, grip and the back together. No day should feel like a punishment.",
      spine:"The focus is hips, chest and a calm breath. Hard fast intervals are not in this plan.",
      vo2:"Day 2 is for the heart: longer easy movement and short faster pieces, matched to age. Sharp chest pain ends the session."
    },
    note:{
      desk:"Desk work: the wall and chest day stays in the protocol even when the main aim is fitness.",
      mixed:"Mixed work: the table of sets stays. Do not let an interval day repeat the hardest hour of the job.",
      physical:"Physical work already carries part of the load. The protocol does not add another hard day on top.",
      sleepLow:"Sleep under 7 hours: the RPE in the table is one step lower. Do not add extra intervals.",
      sleepOk:"Sleep of 7 hours or more: the RPE in the table stands as written.",
      bmiUnder:"BMI under 18.5: no calorie cut. If the target weight is lower, the plan does not follow it.",
      bmiRange:"BMI 18.5–24.9: energy follows the target weight, training follows the age group.",
      bmiOver:"BMI 25–29.9: walking and a range that does not hurt come before jumps. This protocol has no jumps.",
      bmiHigh:"BMI 30 and above: the rest in the table is 30 seconds longer. A hand on the wall for balance is fine.",
      shapeNarrow:"A narrower build: the emphasis on strength and grip is a reserve, not a remark about appearance.",
      shapeBalanced:"A balanced build: shape alone does not change the dose.",
      shapeWider:"A wider waist: walking and hip stability have a place in the week. It is not a fault.",
      lowBmiNoCut:"A lower target weight is not written into the energy figure when BMI is under 18.5."
    },
    bands:{under:"under 18.5",range:"18.5–24.9",over:"25–29.9",high:"30 and above"},
    directionLose:"The target weight is lower. The plan takes at most 400 kcal off the estimate and does not go under the floor we show here only as a caution.",
    directionGain:"The target weight is higher. The plan adds about 250 kcal. Strength in the protocol comes before the size of the plate.",
    directionHold:"The target is close to the current weight, or a cut would not be appropriate. Intake stays near the estimate.",
    adjustSleep:"RPE is one step lower because sleep is under 7 hours.",
    adjustBmi:"Rest is 30 seconds longer because BMI is 30 or above.",
    invalid:"Height 140–220 cm, weight and target 40–220 kg, age 18–90, sleep 4–12 hours.",
    awaiting:"The plan is calculated only from your figures. Until then the sessions are a general frame for the group you selected.",
    liveHint:"Dose and energy update right after you save. Open days rewrite to your setting and goal; weeks 2–4 stay behind the protocol pass.",
    filterAge:"Age group",
    planKicker:"A plan for these figures",
    planBody:"Code {code} belongs to the height, weight, age, sleep, work and aim you entered.",
    spend:"Estimated use",
    intake:"Orienting intake",
    energyTitle:"Daily energy",
    energyBody:"Use is an estimate from height, weight, age and how you move.",
    notesTitle:"What changes for you",
    plateTitle:"A sample plate",
    plateBody:"Half vegetables, a quarter protein, a quarter starch.",
    protein:"Protein, as an orientation, {n} g a day.",
    aimLine:"The other aim you wrote sits on the plan: {aim}",
    bmiNote:"BMI is weight relative to height. It does not say how much of that weight is muscle, and it is not a diagnosis.",
    daysBase:"Your training days",
    femaleLabel:"Female",
    maleLabel:"Male"
  }:{
    ageTitle:{"18-39":"Síla a kondice do zásoby","40-59":"Svaly, pevné kosti a klidná záda","60+":"Jistá chůze a rovnováha"},
    ageLabel:{"18-39":"18–39","40-59":"40–59","60+":"60+"},
    notes:{
      female:"U žen hlídáme, aby koleno jelo v ose. Po čtyřicítce přidáváme cviky, které kostem v kyčli a zádech svědčí.",
      male:"U mužů přidáváme sílu úchopu a krátké úseky pro dech a srdce, když to věk dovolí. Tlak na hrudi znamená konec, ne další kolo.",
      "18-39":"Budujete sílu, klidnější delší pohyb a krátké rychlejší úseky. Držení od stolu vracíme cvikem u zdi.",
      "40-59":"Držíme svaly, kyčle a záda. Tempo je takové, abyste ho příští týden zopakovali.",
      "60+":"Vstávání ze židle, stoj na jedné noze a svižná chůze. Ruka na zdi je v pořádku.",
      bodyweight:"Stačí podlaha, židle a zeď. Ručník ve dveřích zastoupí stroj.",
      dumbbells:"Činka má být tak lehká, že osm opakování uděláte čistě. Když se při tom kulatí záda, je těžká.",
      gym:"Stroje drží dráhu pohybu. Velká činka není potřeba. Záda mají oporu.",
      longevity:"Týden skládá síla, srdce, úchop a záda. Žádný den nemá bolet jako trest.",
      spine:"Důraz je na kyčle, hrudník a klidný dech. Tvrdé rychlé úseky tu nejsou.",
      vo2:"Druhý den je pro srdce: delší klidný pohyb a krátké rychlejší úseky podle věku. Ostrá bolest na hrudi trénink končí."
    },
    note:{
      desk:"Sedíte u stolu, proto v týdnu zůstává den pro záda a hrudník.",
      mixed:"Práce se střídá. Trénink k ní nepřidává druhý stejně těžký den.",
      physical:"V práci se hýbete. Plán proto nepřidává další tvrdý den navíc.",
      sleepLow:"Spíte méně než 7 hodin, proto je námaha v tabulce o stupeň nižší. Rychlé úseky navíc nepřidávejte.",
      sleepOk:"Spíte 7 hodin a víc. Námaha v tabulce platí tak, jak je napsaná.",
      bmiUnder:"BMI je pod 18,5. Kalorie proto neubíráme, ani když je cílová váha nižší.",
      bmiRange:"BMI je v běžném pásmu. Jídlo se řídí cílovou váhou, trénink věkem.",
      bmiOver:"Při vyšším BMI dáváme přednost chůzi a pohybu, který nebolí. Skoky v plánu nejsou.",
      bmiHigh:"BMI je 30 a víc, proto je odpočinek o půl minuty delší. Ruka na zdi při rovnováze je v pořádku.",
      shapeNarrow:"Užší postava: síla a úchop jsou rezerva do života, ne poznámka k vzhledu.",
      shapeBalanced:"Tvar postavy sám o sobě dávku nemění.",
      shapeWider:"Širší pas: chůze a pevné kyčle mají v týdnu své místo. Není to vada.",
      lowBmiNoCut:"Při nízkém BMI plán nižší cílovou váhu do jídla nepropisuje."
    },
    bands:{under:"pod 18,5",range:"18,5–24,9",over:"25–29,9",high:"30 a víc"},
    directionLose:"Chcete vážit méně. Plán ubere nejvýš 400 kcal a nejde pod hranici, pod kterou už by to nebylo rozumné.",
    directionGain:"Chcete vážit víc. Plán přidá asi 250 kcal. Síla v tréninku je důležitější než velký talíř.",
    directionHold:"Cíl je blízko dnešní váhy, nebo by ubírání nebylo vhodné. Jídlo necháme u odhadu spotřeby.",
    adjustSleep:"Námaha je o stupeň nižší, protože spíte méně než 7 hodin.",
    adjustBmi:"Odpočinek je o půl minuty delší, protože BMI je 30 nebo víc.",
    invalid:"Výška 140–220 cm, váha i cíl 40–220 kg, věk 18–90 let, spánek 4–12 hodin.",
    awaiting:"Až doplníte svá čísla, plán se k nim přizpůsobí. Do té doby vidíte obecný rámec pro vybranou skupinu.",
    liveHint:"Úpravy dávek a energie platí hned po uložení. Otevřené dny se přepíší podle prostředí a cíle; týdny 2–4 zůstávají u předplatného protokolu.",
    filterAge:"Věková kategorie",
    planKicker:"Tento plán patří k vašim číslům",
    planBody:"Kód {code} vznikl z výšky, váhy, věku, spánku a práce, které jste zadali.",
    spend:"Kolik zhruba spálíte",
    intake:"Kolik zhruba jíst",
    energyTitle:"Energie na den",
    energyBody:"Je to odhad z výšky, váhy, věku a toho, jak se hýbete.",
    notesTitle:"Co je v plánu právě kvůli vám",
    plateTitle:"Jak může vypadat talíř",
    plateBody:"Půl talíře zelenina, čtvrtina bílkovina, čtvrtina příloha.",
    protein:"Bílkovina zhruba {n} g za den.",
    aimLine:"Váš další cíl bereme vážně: {aim}",
    bmiNote:"BMI jen srovná váhu a výšku. Neříká, kolik z toho je sval, a není to diagnóza.",
    daysBase:"Vaše tréninkové dny",
    femaleLabel:"Žena",
    maleLabel:"Muž"
  };

  var ENV_LABEL={
    "Doma bez pomůcek":"bodyweight","Doma s činkami":"dumbbells","V posilovně":"gym",
    "At home, no equipment":"bodyweight","At home, with dumbbells":"dumbbells","At the gym":"gym",
    "Bodyweight":"bodyweight","Dumbbells":"dumbbells","Gym":"gym"
  };
  var GOAL_LABEL={
    "Celkově víc zdraví":"longevity","Záda a volný pohyb":"spine","Dech a srdce":"vo2",
    "More health, overall":"longevity","Back and easy movement":"spine","Breath and heart":"vo2",
    "Longevity":"longevity","Spine":"spine","VO2":"vo2"
  };
  var ACT_LABEL={
    "Málo pohybu":"low","Pravidelný pohyb":"moderate","Hodně pohybu":"high",
    "Little movement":"low","Regular movement":"moderate","A lot of movement":"high"
  };
  var SHAPE_LABEL={
    "Užší":"narrow","Vyvážená":"balanced","Širší v pase":"wider",
    "Narrower":"narrow","Balanced":"balanced","Wider at the waist":"wider"
  };
  var WORK_LABEL={
    "Sezení u stolu":"desk","Střídání":"mixed","Fyzická práce":"physical",
    "Desk":"desk","Mixed":"mixed","Physical work":"physical"
  };
  var LABEL={
    height: EN?["Height"]:["Výška"],
    weight: EN?["Weight","Hmotnost"]:["Hmotnost","Weight"],
    target: EN?["Target"]:["Cílová","Target"],
    age: EN?["Age","Věk"]:["Věk","Age"],
    sleep: EN?["Sleep","Spánek"]:["Spánek","Sleep"],
    sex: EN?["Sex","Pohlaví","Gender"]:["Pohlaví","Sex","Gender"],
    env: EN?["Setting","Environment","Prostředí"]:["Prostředí","Setting","Environment"],
    goal: EN?["Goal","Cíl"]:["Cíl","Goal"],
    activity: EN?["Activity","Aktivita"]:["Aktivita","Activity"],
    shape: EN?["Body shape","Tvar"]:["Tvar","Body shape"],
    work: EN?["Type of work","Typ práce","Práce"]:["Typ práce","Práce","Type of work"]
  };

  function num(v){ var n=Number(String(v==null?"":v).replace(",",".").trim()); return Number.isFinite(n)?n:NaN; }
  function ageBand(y){ if(!Number.isFinite(y)||y<18) return null; if(y<=39) return "18-39"; if(y<=59) return "40-59"; return "60+"; }
  function bmiOf(w,h){ var m=h/100; return w/(m*m); }
  function bmiBand(b){ if(b<18.5) return "under"; if(b<25) return "range"; if(b<30) return "over"; return "high"; }
  function bmrMifflin(p){ return 10*p.weightKg+6.25*p.heightCm-5*p.ageYears+(p.sex==="male"?5:-161); }
  function activityFactor(a,w){ var base=a==="low"?1.35:a==="high"?1.72:1.55; var shift=w==="desk"?-0.05:w==="physical"?0.08:0; return Math.min(1.9,Math.max(1.2,base+shift)); }
  function planCode(p){
    var raw=[Math.round(p.heightCm),Math.round(p.weightKg*10),Math.round(p.targetKg*10),p.ageYears,Math.round(p.sleepHours*10),p.sex,p.activity,p.shape,p.work].join("|");
    var hash=2166136261;
    for(var i=0;i<raw.length;i++){ hash^=raw.charCodeAt(i); hash=Math.imul(hash,16777619); }
    return "VL-"+(hash>>>0).toString(36).toUpperCase().padStart(6,"0").slice(-6);
  }
  function inRange(p){
    return p.heightCm>=140&&p.heightCm<=220&&p.weightKg>=40&&p.weightKg<=220&&p.targetKg>=40&&p.targetKg<=220&&
      p.ageYears>=18&&p.ageYears<=90&&p.sleepHours>=4&&p.sleepHours<=12;
  }
  function buildDossier(p){
    if(!inRange(p)) return null;
    var bmi=bmiOf(p.weightKg,p.heightCm), band=bmiBand(bmi), bmr=bmrMifflin(p), factor=activityFactor(p.activity,p.work), tdee=bmr*factor;
    var floor=p.sex==="female"?1500:1700, gap=p.weightKg-p.targetKg, direction="hold", suggested=tdee;
    var notes=[p.work, p.sleepHours<7?"sleepLow":"sleepOk"];
    notes.push(band==="under"?"bmiUnder":band==="over"?"bmiOver":band==="high"?"bmiHigh":"bmiRange");
    notes.push(p.shape==="narrow"?"shapeNarrow":p.shape==="wider"?"shapeWider":"shapeBalanced");
    if(band==="under"&&gap>1){ notes.push("lowBmiNoCut"); suggested=tdee; direction="hold"; }
    else if(gap>1){ direction="lose"; suggested=Math.max(floor,tdee-400,bmr); }
    else if(gap<-1){ direction="gain"; suggested=tdee+250; }
    var protein=p.weightKg*(band==="under"?1.6:band==="high"?1.4:1.5);
    return { profile:p, bmi:bmi, band:band, bmr:Math.round(bmr), tdee:Math.round(tdee), suggested:Math.round(suggested),
      proteinG:Math.round(protein), direction:direction, code:planCode(p), age:ageBand(p.ageYears), notes:notes };
  }

  function readJson(key){ try{ var raw=localStorage.getItem(key); return raw?JSON.parse(raw):null; }catch(e){ return null; } }
  function writeJson(key,val){ try{ localStorage.setItem(key,JSON.stringify(val)); }catch(e){} }
  function readGender(){
    try{
      var q=new URLSearchParams(location.search).get("gender");
      if(q==="female"||q==="male") return q;
      var av=readJson(AVATAR_KEY); if(av&&(av.gender==="female"||av.gender==="male")) return av.gender;
      var pr=readJson(PROFILE_KEY); if(pr&&(pr.sex==="female"||pr.sex==="male")) return pr.sex;
      var g=localStorage.getItem(GENDER_KEY); if(g==="female"||g==="male") return g;
    }catch(e){}
    return "male";
  }
  function writeUrl(patch){
    try{
      var u=new URL(location.href);
      Object.keys(patch).forEach(function(k){ if(patch[k]==null||patch[k]==="") u.searchParams.delete(k); else u.searchParams.set(k,patch[k]); });
      history.replaceState(null,"",u.pathname+u.search+u.hash);
    }catch(e){}
  }
  function isGenderLabel(t){ return t==="Žena"||t==="Muž"||t==="Woman"||t==="Man"||t==="Female"||t==="Male"; }
  function genderFromLabel(t){ return (t==="Žena"||t==="Woman"||t==="Female")?"female":"male"; }
  function labelOfGender(g){ return g==="female"?COPY.femaleLabel:COPY.maleLabel; }

  function swapImages(g){
    var imgs=document.querySelectorAll('img[src*="/assets/vialongevita/protocols/exercises/"]');
    for(var i=0;i<imgs.length;i++){
      var img=imgs[i], src=img.getAttribute("src")||"";
      var file=src.replace(/^.*\\/exercises\\/(?:female\\/)?/,"");
      if(!file) continue;
      img.setAttribute("src",(g==="female"?FEMALE:MALE)+file);
    }
    document.documentElement.setAttribute("data-vlv-gender",g);
  }

  function setChoicePressed(fieldset, predicate){
    if(!fieldset) return;
    var buttons=fieldset.querySelectorAll("button");
    for(var i=0;i<buttons.length;i++){
      var t=(buttons[i].textContent||"").replace(/\\s+/g," ").trim();
      buttons[i].setAttribute("aria-pressed", predicate(t)?"true":"false");
    }
  }

  function findFieldset(keys){
    var list=Array.isArray(keys)?keys:[keys];
    var sets=document.querySelectorAll("fieldset");
    for(var i=0;i<sets.length;i++){
      var leg=sets[i].querySelector("legend");
      var t=leg? (leg.textContent||"").replace(/\\s+/g," ").trim() : "";
      for(var k=0;k<list.length;k++){
        if(t===list[k] || t.indexOf(list[k])===0) return sets[i];
      }
    }
    return null;
  }

  function inputByLabel(prefixes){
    var list=Array.isArray(prefixes)?prefixes:[prefixes];
    var labels=document.querySelectorAll(".vlv-dossier-form label");
    for(var i=0;i<labels.length;i++){
      var txt=(labels[i].childNodes[0]&&labels[i].childNodes[0].textContent)||(labels[i].textContent||"");
      txt=txt.replace(/\\s+/g," ").trim();
      for(var k=0;k<list.length;k++){
        if(txt.indexOf(list[k])===0) return labels[i].querySelector("input");
      }
    }
    return null;
  }

  function readForm(){
    var h=inputByLabel(LABEL.height), w=inputByLabel(LABEL.weight), t=inputByLabel(LABEL.target), a=inputByLabel(LABEL.age), s=inputByLabel(LABEL.sleep);
    var sexFs=findFieldset(LABEL.sex);
    var sex="male";
    if(sexFs){
      var on=sexFs.querySelector('button[aria-pressed="true"]');
      sex=genderFromLabel(on?(on.textContent||"").replace(/\\s+/g," ").trim():COPY.maleLabel);
    }
    var activity="moderate", shape="balanced", work="desk";
    var actFs=findFieldset(LABEL.activity); if(actFs){ var ab=actFs.querySelector('button[aria-pressed="true"]'); var at=ab?(ab.textContent||"").trim():""; if(ACT_LABEL[at]) activity=ACT_LABEL[at]; }
    var shFs=findFieldset(LABEL.shape); if(shFs){ var sb=shFs.querySelector('button[aria-pressed="true"]'); var st=(sb?(sb.textContent||"").trim():""); if(SHAPE_LABEL[st]) shape=SHAPE_LABEL[st]; }
    var wkFs=findFieldset(LABEL.work); if(wkFs){ var wb=wkFs.querySelector('button[aria-pressed="true"]'); var wt=(wb?(wb.textContent||"").trim():""); if(WORK_LABEL[wt]) work=WORK_LABEL[wt]; }
    var aimInput=document.querySelector(".vlv-dossier-aim input");
    return {
      heightCm:num(h&&h.value), weightKg:num(w&&w.value), targetKg:num(t&&t.value), ageYears:num(a&&a.value),
      sleepHours:num(s&&s.value), sex:sex, activity:activity, shape:shape, work:work,
      aim:aimInput?String(aimInput.value||"").trim().slice(0,160):""
    };
  }

  function fillForm(p){
    if(!p) return;
    var map=[[LABEL.height,p.heightCm],[LABEL.weight,p.weightKg],[LABEL.target,p.targetKg],[LABEL.age,p.ageYears],[LABEL.sleep,p.sleepHours]];
    for(var i=0;i<map.length;i++){ var el=inputByLabel(map[i][0]); if(el&&Number.isFinite(map[i][1])) el.value=String(map[i][1]); }
    var sexFs=findFieldset(LABEL.sex); if(sexFs) setChoicePressed(sexFs, function(t){ return genderFromLabel(t)===p.sex; });
    var actFs=findFieldset(LABEL.activity); if(actFs) setChoicePressed(actFs, function(t){ return ACT_LABEL[t]===p.activity; });
    var shFs=findFieldset(LABEL.shape); if(shFs) setChoicePressed(shFs, function(t){ return SHAPE_LABEL[t]===p.shape; });
    var wkFs=findFieldset(LABEL.work); if(wkFs) setChoicePressed(wkFs, function(t){ return WORK_LABEL[t]===p.work; });
    var aimInput=document.querySelector(".vlv-dossier-aim input"); if(aimInput) aimInput.value=p.aim||"";
    updateAgeLock(p.ageYears);
  }

  function updateAgeLock(years){
    var band=ageBand(years);
    var lock=document.querySelector(".vlv-age-lock");
    if(!lock) return;
    if(!band){ lock.hidden=true; return; }
    lock.hidden=false;
    lock.textContent=COPY.filterAge+": "+COPY.ageLabel[band]+" — "+COPY.ageTitle[band];
  }

  function updateNotes(sel){
    var section=document.querySelector(".vlv-protocol-notes");
    if(!section) return;
    var h2=section.querySelector("h2");
    if(h2&&sel.age&&COPY.ageTitle[sel.age]) h2.textContent=COPY.ageTitle[sel.age];
    var ul=section.querySelector("ul");
    if(!ul) return;
    var rows=[COPY.notes[sel.gender||"male"], COPY.notes[sel.age||"40-59"], COPY.notes[sel.env||"bodyweight"], COPY.notes[sel.goal||"longevity"]];
    ul.innerHTML=rows.map(function(r){ return "<li>"+r+"</li>"; }).join("");
  }

  function ensureDoseBaseline(){
    var dds=document.querySelectorAll(".vlv-exercise-copy dl dd");
    for(var i=0;i<dds.length;i++){
      if(!dds[i].getAttribute("data-vlv-base")) dds[i].setAttribute("data-vlv-base", dds[i].textContent||"");
    }
  }

  function applyDoses(dossier){
    ensureDoseBaseline();
    var cards=document.querySelectorAll(".vlv-exercise-copy");
    for(var i=0;i<cards.length;i++){
      var card=cards[i];
      var dds=card.querySelectorAll("dl dd");
      if(dds.length<3) continue;
      var rpe=dds[1].getAttribute("data-vlv-base")||dds[1].textContent||"";
      var rest=dds[2].getAttribute("data-vlv-base")||dds[2].textContent||"";
      var reasons=[];
      if(dossier&&dossier.profile.sleepHours<7){
        rpe=rpe.replace(/\\d+(?:[.,]\\d+)?/g,function(tok){ var v=Number(tok.replace(",",".")); return Number.isFinite(v)?String(Math.max(3,v-1)):tok; });
        reasons.push("sleep");
      }
      if(dossier&&dossier.band==="high"&&/\\d/.test(rest)){
        rest=rest.replace(/(\\d+)/,function(tok){ return String(Number(tok)+30); });
        reasons.push("bmi");
      }
      dds[1].textContent=rpe;
      dds[2].textContent=rest;
      var old=card.querySelectorAll(".vlv-adjust");
      for(var j=0;j<old.length;j++) old[j].remove();
      if(reasons.indexOf("sleep")>=0){ var p=document.createElement("p"); p.className="vlv-adjust"; p.textContent=COPY.adjustSleep; card.appendChild(p); }
      if(reasons.indexOf("bmi")>=0){ var p2=document.createElement("p"); p2.className="vlv-adjust"; p2.textContent=COPY.adjustBmi; card.appendChild(p2); }
    }
  }

  function renderSheet(dossier){
    var wait=document.querySelector(".vlv-dossier-wait");
    var host=document.querySelector(".vlv-dossier-sheet");
    if(!dossier){
      if(host) host.remove();
      if(wait){ wait.hidden=false; wait.textContent=COPY.awaiting; }
      applyDoses(null);
      return;
    }
    if(wait) wait.hidden=true;
    if(!host){
      host=document.createElement("article");
      host.className="vlv-dossier-sheet";
      var form=document.querySelector(".vlv-dossier-form");
      if(form&&form.parentNode) form.parentNode.insertBefore(host, form.nextSibling);
      else if(wait&&wait.parentNode) wait.parentNode.insertBefore(host, wait.nextSibling);
    }
    var band=COPY.bands[dossier.band]||dossier.band;
    var direction=dossier.direction==="lose"?COPY.directionLose:dossier.direction==="gain"?COPY.directionGain:COPY.directionHold;
    var marker=Math.min(100,Math.max(0,((dossier.bmi-15)/25)*100));
    var maxK=Math.max(dossier.tdee,dossier.suggested,1);
    var notes=dossier.notes.map(function(id){ return COPY.note[id]; }).filter(Boolean);
    if(dossier.profile.aim) notes.push(COPY.aimLine.replace("{aim}", dossier.profile.aim));
    var img=dossier.profile.sex==="female"?FEMALE+"squat-panel.jpg":MALE+"squat-panel.jpg";
    host.innerHTML=
      '<header><p class="vlv-kicker">'+COPY.planKicker+'</p><h3>'+dossier.code+'</h3>'+
      '<p>'+COPY.planBody.replace(/\\{code\\}/g, dossier.code)+'</p></header>'+
      '<div class="vlv-dossier-visual"><figure class="vlv-dossier-photo"><img class="vlv-dossier-photo-img" alt="" width="280" height="300" src="'+img+'"/>'+
      '<figcaption>'+dossier.bmi.toFixed(1)+'</figcaption></figure><div>'+
      '<dl><div><dt>BMI</dt><dd>'+dossier.bmi.toFixed(1)+' · '+band+'</dd></div>'+
      '<div><dt>'+COPY.spend+'</dt><dd>'+dossier.tdee+' kcal</dd></div>'+
      '<div><dt>'+COPY.intake+'</dt><dd>'+dossier.suggested+' kcal</dd></div></dl>'+
      '<div class="vlv-bmi-track" aria-hidden="true"><span style="left:'+marker+'%"></span></div>'+
      '<div class="vlv-kcal-bars" aria-hidden="true"><span style="width:'+(dossier.tdee/maxK*100)+'%"></span><span style="width:'+(dossier.suggested/maxK*100)+'%"></span></div>'+
      '</div></div><p>'+COPY.bmiNote+'</p>'+
      '<h4>'+COPY.energyTitle+'</h4><p>'+COPY.energyBody+'</p><p>'+direction+'</p>'+
      '<h4>'+COPY.notesTitle+'</h4><ul>'+notes.map(function(n){return '<li>'+n+'</li>';}).join('')+'</ul>'+
      '<h4>'+COPY.plateTitle+'</h4><p>'+COPY.plateBody+'</p>'+
      '<p>'+COPY.protein.replace("{n}", String(dossier.proteinG))+'</p>';
    applyDoses(dossier);
    var days=document.querySelector(".vlv-plan-days");
    if(days){
      var base=(days.getAttribute("data-vlv-days-base")||days.textContent||COPY.daysBase).split(" · ")[0];
      days.setAttribute("data-vlv-days-base", base);
      days.textContent=base+" · "+dossier.code;
    }
  }

  function currentSelection(){
    var q=new URLSearchParams(location.search);
    var envFs=findFieldset(LABEL.env);
    var goalFs=findFieldset(LABEL.goal);
    var env="bodyweight", goal="longevity";
    if(envFs){ var eb=envFs.querySelector('button[aria-pressed="true"]'); var et=eb?(eb.textContent||"").trim():""; if(ENV_LABEL[et]) env=ENV_LABEL[et]; }
    if(goalFs){ var gb=goalFs.querySelector('button[aria-pressed="true"]'); var gt=gb?(gb.textContent||"").trim():""; if(GOAL_LABEL[gt]) goal=GOAL_LABEL[gt]; }
    var age=q.get("age"); if(age!=="18-39"&&age!=="40-59"&&age!=="60+") age="40-59";
    var gender=q.get("gender"); if(gender!=="female"&&gender!=="male") gender=readGender();
    if(q.get("env")==="bodyweight"||q.get("env")==="dumbbells"||q.get("env")==="gym") env=q.get("env");
    if(q.get("goal")==="longevity"||q.get("goal")==="spine"||q.get("goal")==="vo2") goal=q.get("goal");
    return { gender:gender, age:age, env:env, goal:goal };
  }

  function applyGender(g, persist){
    if(g!=="female"&&g!=="male") g="male";
    swapImages(g);
    var sexFs=findFieldset(LABEL.sex); if(sexFs) setChoicePressed(sexFs, function(t){ return genderFromLabel(t)===g; });
    var buttons=document.querySelectorAll("button");
    for(var i=0;i<buttons.length;i++){
      var t=(buttons[i].textContent||"").replace(/\\s+/g," ").trim();
      if(!isGenderLabel(t)) continue;
      buttons[i].setAttribute("aria-pressed", genderFromLabel(t)===g?"true":"false");
    }
    if(persist){
      try{ localStorage.setItem(GENDER_KEY,g); }catch(e){}
      var av=readJson(AVATAR_KEY)||{ skin:"warm", hair:g==="male"?"silver":"brown", outfit:g==="male"?"slate":"sage", ready:false };
      av.gender=g; writeJson(AVATAR_KEY, av);
      var pr=readJson(PROFILE_KEY); if(pr){ pr.sex=g; writeJson(PROFILE_KEY, pr); }
      writeUrl({ gender:g });
    }
  }

  function bindChoices(){
    function wire(fs, map, key){
      if(!fs) return;
      var buttons=fs.querySelectorAll("button");
      for(var i=0;i<buttons.length;i++){
        if(buttons[i].getAttribute("data-vlv-settings-bound")) continue;
        buttons[i].setAttribute("data-vlv-settings-bound","1");
        buttons[i].addEventListener("click", function(ev){
          ev.preventDefault();
          var label=(this.textContent||"").replace(/\\s+/g," ").trim();
          var value=map[label];
          if(!value) return;
          setChoicePressed(fs, function(t){ return t===label; });
          var patch={}; patch[key]=value; writeUrl(patch);
          var sel=currentSelection(); sel[key]=value; updateNotes(sel);
          if((key==="env"||key==="goal") && typeof window.vlvApplyPlanMatrix==="function"){
            try{ window.vlvApplyPlanMatrix(sel, { scroll:false }); }catch(e){}
          }
          var hint=document.querySelector(".vlv-settings-live");
          if(!hint){
            hint=document.createElement("p");
            hint.className="vlv-settings-live";
            var form=document.querySelector(".vlv-dossier-form");
            if(form) form.appendChild(hint);
          }
          hint.textContent=COPY.liveHint;
        });
      }
    }
    wire(findFieldset(LABEL.env), ENV_LABEL, "env");
    wire(findFieldset(LABEL.goal), GOAL_LABEL, "goal");
    wire(findFieldset(LABEL.activity), ACT_LABEL, "activity");
    wire(findFieldset(LABEL.shape), SHAPE_LABEL, "shape");
    wire(findFieldset(LABEL.work), WORK_LABEL, "work");

    var sexFs=findFieldset(LABEL.sex);
    if(sexFs){
      var buttons=sexFs.querySelectorAll("button");
      for(var i=0;i<buttons.length;i++){
        if(buttons[i].getAttribute("data-vlv-settings-bound")) continue;
        buttons[i].setAttribute("data-vlv-settings-bound","1");
        buttons[i].addEventListener("click", function(ev){
          ev.preventDefault();
          var label=(this.textContent||"").replace(/\\s+/g," ").trim();
          applyGender(genderFromLabel(label), true);
          updateNotes(currentSelection());
        });
      }
    }
    var all=document.querySelectorAll("button");
    for(var j=0;j<all.length;j++){
      var t=(all[j].textContent||"").replace(/\\s+/g," ").trim();
      if(!isGenderLabel(t) || all[j].getAttribute("data-vlv-settings-bound")) continue;
      all[j].setAttribute("data-vlv-settings-bound","1");
      all[j].addEventListener("click", function(ev){
        ev.preventDefault();
        var label=(this.textContent||"").replace(/\\s+/g," ").trim();
        applyGender(genderFromLabel(label), true);
        updateNotes(currentSelection());
      });
    }
  }

  function bindForm(){
    var form=document.querySelector(".vlv-dossier-form");
    if(!form || form.getAttribute("data-vlv-settings-bound")) return;
    form.setAttribute("data-vlv-settings-bound","1");
    var ageInput=inputByLabel(LABEL.age);
    if(ageInput){
      ageInput.addEventListener("input", function(){ updateAgeLock(num(ageInput.value)); });
      ageInput.addEventListener("change", function(){
        var band=ageBand(num(ageInput.value));
        if(band){ writeUrl({ age:band }); updateNotes(currentSelection()); }
      });
    }
    form.addEventListener("submit", function(ev){
      ev.preventDefault();
      var profile=readForm();
      var dossier=buildDossier(profile);
      var err=form.querySelector("[role='alert']");
      if(!dossier){
        if(!err){ err=document.createElement("p"); err.setAttribute("role","alert"); form.appendChild(err); }
        err.textContent=COPY.invalid;
        renderSheet(null);
        return;
      }
      if(err) err.remove();
      writeJson(PROFILE_KEY, profile);
      applyGender(profile.sex, true);
      if(dossier.age) writeUrl({ age:dossier.age, gender:profile.sex, env:currentSelection().env, goal:currentSelection().goal });
      updateNotes({ gender:profile.sex, age:dossier.age, env:currentSelection().env, goal:currentSelection().goal });
      renderSheet(dossier);
      if(typeof window.vlvApplyPlanMatrix==="function"){
        try{ window.vlvApplyPlanMatrix({ gender:profile.sex, age:dossier.age, env:currentSelection().env, goal:currentSelection().goal }, { scroll:true }); }catch(e){}
      }
      // Matrix rebuild replaces day HTML — re-apply BMI/sleep dose tweaks on the new nodes.
      applyDoses(dossier);
      var hint=form.querySelector(".vlv-settings-live");
      if(!hint){ hint=document.createElement("p"); hint.className="vlv-settings-live"; form.appendChild(hint); }
      hint.textContent=COPY.liveHint;
    });
  }

  function boot(){
    ensureDoseBaseline();
    bindChoices();
    bindForm();
    var stored=readJson(PROFILE_KEY);
    var g=readGender();
    if(stored && stored.sex) g=stored.sex;
    applyGender(g, true);
    if(stored && inRange(stored)){
      fillForm(stored);
      var dossier=buildDossier(stored);
      if(dossier){
        if(dossier.age) writeUrl({ age:dossier.age, gender:stored.sex });
        renderSheet(dossier);
      }
    } else {
      var q=new URLSearchParams(location.search);
      var age=q.get("age");
      var years=age==="18-39"?30:age==="60+"?65:45;
      var ageInput=inputByLabel(LABEL.age); if(ageInput && !stored) ageInput.value=String(years);
      updateAgeLock(years);
    }
    updateNotes(currentSelection());
    var sel=currentSelection();
    var envFs=findFieldset(LABEL.env);
    if(envFs) setChoicePressed(envFs, function(t){ return ENV_LABEL[t]===sel.env; });
    var goalFs=findFieldset(LABEL.goal);
    if(goalFs) setChoicePressed(goalFs, function(t){ return GOAL_LABEL[t]===sel.goal; });
  }

  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
</script>`;

function patch(html) {
  let out = html;
  out = out.replace(new RegExp(`<style id="${STYLE_ID}"[\\s\\S]*?<\\/style>`, "g"), "");
  out = out.replace(new RegExp(`<script id="${GENDER_ID}"[\\s\\S]*?<\\/script>`, "g"), "");
  out = out.replace(new RegExp(`<script id="${SETTINGS_ID}"[\\s\\S]*?<\\/script>`, "g"), "");
  out = out.replace(/<meta name="vlv-qa" content="settings-boot[^"]*"\s*\/?>/gi, "");
  if (out.includes("</head>")) out = out.replace("</head>", `${STYLE}<meta name="vlv-qa" content="${QA_MARKER}"/></head>`);
  else out = STYLE + out;
  if (out.includes("</body>")) out = out.replace("</body>", `${SCRIPT}</body>`);
  else out += SCRIPT;
  return out;
}

let n = 0;
for (const rel of targets) {
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) {
    console.log("skip", rel);
    continue;
  }
  const before = fs.readFileSync(abs, "utf8");
  const after = patch(before);
  if (after !== before) {
    fs.writeFileSync(abs, after);
    console.log("patched", rel, after.length);
    n += 1;
  } else {
    console.log("unchanged", rel);
  }
}
console.log("done", n);
