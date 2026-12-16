/**
 * Free Workers static protokoly shells bake one exercise matrix.
 * Inject client rebuild so env/goal/age/gender change the day list (especially after
 * "Ukažte mi můj plán" / "Show me my plan"), matching lib/protocols/build.ts dayKeys.
 *
 * Usage: node scripts/patch-vlv-protokoly-plan-matrix.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT_ID = "vlv-protocol-plan-matrix";
const QA = "plan-matrix-2026-12-09";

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

const cs = JSON.parse(fs.readFileSync(path.join(root, "locales/cs.json"), "utf8"));
const en = JSON.parse(fs.readFileSync(path.join(root, "locales/en.json"), "utf8"));

function packExercises(localePack) {
  const out = {};
  for (const [id, row] of Object.entries(localePack.exercises || {})) {
    out[id] = { name: row.name, cue: row.cue };
  }
  return out;
}

const CATALOG = {
  cs: {
    days: cs.days,
    sets: cs.sets,
    rpe: cs.rpe,
    rest: cs.rest,
    done: cs.done || "Hotovo",
    diagram: "Anatomické schéma",
    stepHint: "Kroky 1–4: sledujte postavení nohou, kolen a trupu.",
    walkHint: "Držte tempo, ve kterém ještě dokážete mluvit.",
    bikeHint: "Kolo je v pořádku, když klouby chtějí méně nárazů.",
    liveHint:
      "Po uložení se otevřené dny přepíší podle prostředí a cíle. BMI a energie platí hned. Zámky týdnů 2–4 zůstávají u předplatného protokolu.",
    wait:
      "Až doplníte svá čísla a zvolíte prostředí s cílem, otevřené dny se k nim přizpůsobí.",
    side: "strana",
    exercises: packExercises(cs),
  },
  en: {
    days: en.days,
    sets: en.sets,
    rpe: en.rpe,
    rest: en.rest,
    done: en.done || "Done",
    diagram: "Anatomy sheet",
    stepHint: "Steps 1–4: watch feet, knees, and torso.",
    walkHint: "Keep a pace where you can still talk.",
    bikeHint: "A bike is fine when joints want less impact.",
    liveHint:
      "After you save, the open days rewrite to your setting and goal. BMI and energy update immediately. Weeks 2–4 stay behind the protocol pass.",
    wait: "Once your numbers, setting, and goal are in, the open days follow them.",
    side: "side",
    exercises: packExercises(en),
  },
};

const SCRIPT = `<script id="${SCRIPT_ID}">
(function(){
  if(window.__vlvPlanMatrix) return; window.__vlvPlanMatrix=1;
  var EN=/^\\/en(\\/|$)/.test(location.pathname)||(document.documentElement.lang||"").toLowerCase().indexOf("en")===0;
  var COPY=${JSON.stringify(CATALOG)}.cs;
  if(EN) COPY=${JSON.stringify(CATALOG)}.en;
  var BASE="/assets/vialongevita/protocols/exercises";
  var DIAGRAM={squat:"squat",hinge:"hinge",press:"press",row:"row",carry:"carry",bridge:"bridge",calf:"calf",abduct:"abduct",wallslide:"wallslide",zone2:"zone2",intervals:"interval","intervals-gentle":"interval",walk:"walk",thoracic:"thoracic",birddog:"bird",deadbug:"deadbug",balance:"balance",sitstand:"squat",ankle:"calf",grip:"grip",catcamel:"catcamel"};
  var ENV_PREFIX={bodyweight:"bw",dumbbells:"db",gym:"gym"};

  function esc(s){ return String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
  function kindOf(id){
    if(id==="sitstand") return "power";
    if(id==="zone2") return "zone";
    if(id==="intervals") return "interval";
    if(id==="intervals-gentle") return "gentle";
    if(id==="walk") return "walk";
    if(id==="balance") return "balance";
    if(id==="thoracic"||id==="birddog"||id==="deadbug"||id==="catcamel"||id==="ankle"||id==="wallslide") return "mobility";
    return "strength";
  }
  function diagramOf(id){
    var stem=id.indexOf("-")>=0?id.slice(id.indexOf("-")+1):id;
    return DIAGRAM[stem]||DIAGRAM[id]||"squat";
  }
  function dose(week, age, kind, side){
    var older=age==="60+", mid=age==="40-59";
    if(kind==="zone"){ var minutes=older?[20,25,25,20]:mid?[25,30,35,30]:[25,35,40,30]; return {sets:"1 × "+minutes[week-1]+" min", rpe:older?"4":"4–5", rest:"—"}; }
    if(kind==="interval"){ var work=[2,3,4,3][week-1]; return {sets:"4 × "+work+" min", rpe:week===3?"8":"7–8", rest:"3 min"}; }
    if(kind==="gentle"){ var rounds=[6,8,8,6][week-1]; return {sets:rounds+" × 1 min", rpe:"6", rest:"2 min"}; }
    if(kind==="walk"){ var m=[10,12,15,12][week-1]; return {sets:"1 × "+m+" min", rpe:"3–4", rest:"—"}; }
    if(kind==="balance"){ var seconds=older?[20,25,30,25][week-1]:[20,30,40,30][week-1]; return {sets:"3 × "+seconds+" s / "+side, rpe:"5", rest:"30 s"}; }
    if(kind==="mobility"){ var reps=week===3?8:6; return {sets:"2 × "+reps, rpe:"3–4", rest:"30 s"}; }
    if(kind==="power"){ var pr=older?[6,8,8,6][week-1]:[8,10,8,8][week-1]; return {sets:(older?2:3)+" × "+pr, rpe:older?"5–6":"6–7", rest:"90 s"}; }
    if(older){ var or=[8,8,8,6][week-1]; var os=(week===2||week===3)?3:2; return {sets:os+" × "+or, rpe:week===3?"6":"5–6", rest:"120 s"}; }
    if(mid){ return [{sets:"3 × 8",rpe:"5–6",rest:"90 s"},{sets:"3 × 10",rpe:"6",rest:"90 s"},{sets:"4 × 8",rpe:"6–7",rest:"120 s"},{sets:"3 × 8",rpe:"6",rest:"90 s"}][week-1]; }
    return [{sets:"3 × 8",rpe:"6",rest:"90 s"},{sets:"4 × 8",rpe:"6–7",rest:"90 s"},{sets:"4 × 6",rpe:"7–8",rest:"120 s"},{sets:"3 × 6",rpe:"7",rest:"90 s"}][week-1];
  }
  function dayKeys(day, sel){
    var prefix=ENV_PREFIX[sel.env]||"bw";
    var longevity60=sel.age==="60+"&&sel.goal==="longevity";
    if(day===1){
      if(longevity60) return [prefix+"-squat",prefix+"-hinge","bridge","calf","abduct"];
      var keys=[prefix+"-squat",prefix+"-hinge","bridge","calf"];
      if(sel.age==="60+") keys.unshift("sitstand");
      if(sel.gender==="female"&&sel.age!=="18-39") keys.push("abduct");
      return keys;
    }
    if(day===2){
      if(sel.goal==="spine") return ["walk","thoracic","catcamel","birddog"];
      if(longevity60) return ["zone2","walk","thoracic","calf","abduct"];
      if(sel.age==="60+") return ["zone2","intervals-gentle","ankle","balance"];
      if(sel.goal==="vo2"||sel.age==="18-39") return ["zone2","intervals","calf","walk"];
      return ["zone2","walk","thoracic","calf"];
    }
    if(day===3){
      var k=[prefix+"-press",prefix+"-row","wallslide"];
      if(sel.gender==="male"||sel.age!=="18-39") k.push("grip");
      k.push(prefix+"-carry");
      return k;
    }
    if(longevity60) return ["catcamel","birddog","deadbug","balance"];
    var d=["catcamel","thoracic","birddog","deadbug","balance"];
    if(sel.age==="60+") d.push("ankle","sitstand");
    if(sel.goal==="spine"||sel.goal==="longevity") d.push("walk");
    return d;
  }
  function mediaBase(gender){ return gender==="female"?BASE+"/female":BASE; }
  function phaseStem(diagram){
    if(diagram==="interval") return "walk";
    if(diagram==="bird") return "bird";
    if(diagram==="zone2") return "zone2-walk";
    return diagram;
  }
  function renderMedia(diagram, name, gender){
    var stem=phaseStem(diagram);
    var root=mediaBase(gender);
    var label=COPY.diagram+": "+name;
    var hint=(diagram==="zone2"||diagram==="walk"||diagram==="interval"||diagram==="carry")?COPY.walkHint:COPY.stepHint;
    var steps="";
    for(var i=1;i<=4;i++){
      steps+='<div class="vlv-sheet-step"><span class="vlv-sheet-step-num" aria-hidden="true">'+i+'</span><div class="vlv-sheet-frame"><img alt="'+esc(label)+' — '+(EN?"step":"krok")+' '+i+'" loading="lazy" width="520" height="560" decoding="async" class="vlv-sheet-img" src="'+root+'/'+stem+'-'+i+'.jpg"/></div></div>';
    }
    var html='<div class="vlv-exercise-media"><figure class="vlv-sheet-figure" data-diagram-sheet="1"><div class="vlv-sheet-steps" role="group" aria-label="'+esc(label)+'">'+steps+'</div><figcaption class="vlv-sheet-caption">'+esc(hint)+'</figcaption></figure>';
    if(diagram==="zone2"){
      html+='<figure class="vlv-sheet-figure is-single" data-diagram-sheet="1"><div class="vlv-sheet-frame is-hero"><img alt="'+esc(label)+'" loading="lazy" width="520" height="560" decoding="async" class="vlv-sheet-img" src="'+root+'/zone2-bike.jpg"/></div><figcaption class="vlv-sheet-caption">'+esc(COPY.bikeHint)+'</figcaption></figure>';
    }
    return html+"</div>";
  }
  function renderExercise(id, week, sel){
    var text=COPY.exercises[id]||{name:id,cue:""};
    var prescribed=dose(week, sel.age, kindOf(id), COPY.side);
    var diagram=diagramOf(id);
    return '<div class="vlv-exercise" data-vlv-ex="'+esc(id)+'"><div class="vlv-exercise-copy"><h4>'+esc(text.name)+'</h4><dl><div><dt>'+esc(COPY.sets)+'</dt><dd>'+esc(prescribed.sets)+'</dd></div><div><dt>'+esc(COPY.rpe)+'</dt><dd>'+esc(prescribed.rpe)+'</dd></div><div><dt>'+esc(COPY.rest)+'</dt><dd>'+esc(prescribed.rest)+'</dd></div></dl><p>'+esc(text.cue)+'</p><label class="vlv-check"><input type="checkbox"/><span>'+esc(COPY.done)+'</span></label></div>'+renderMedia(diagram, text.name, sel.gender)+'</div>';
  }
  function readSel(){
    var q=new URLSearchParams(location.search);
    var gender=q.get("gender"); if(gender!=="female"&&gender!=="male"){
      try{ gender=JSON.parse(localStorage.getItem("vlv-flow-avatar")||"null")?.gender; }catch(e){}
      if(gender!=="female"&&gender!=="male") gender="female";
    }
    var age=q.get("age"); if(age!=="18-39"&&age!=="40-59"&&age!=="60+") age="40-59";
    var env=q.get("env"); if(env!=="bodyweight"&&env!=="dumbbells"&&env!=="gym") env="bodyweight";
    var goal=q.get("goal"); if(goal!=="longevity"&&goal!=="spine"&&goal!=="vo2") goal="longevity";
    return { gender:gender, age:age, env:env, goal:goal };
  }
  function setLiveHint(text){
    var hint=document.querySelector(".vlv-settings-live");
    if(!hint){
      hint=document.createElement("p");
      hint.className="vlv-settings-live";
      var form=document.querySelector(".vlv-dossier-form");
      if(form) form.appendChild(hint);
    }
    if(hint) hint.textContent=text;
    var wait=document.querySelector(".vlv-dossier-wait");
    if(wait) wait.textContent=COPY.wait;
  }
  function applyPlanMatrix(sel, opts){
    sel=sel||readSel();
    opts=opts||{};
    var weeks=document.querySelectorAll("section.vlv-protocol-week");
    for(var w=0; w<weeks.length; w++){
      var weekNum=w+1;
      var days=weeks[w].querySelectorAll("article.vlv-protocol-day");
      for(var d=0; d<days.length; d++){
        var dayNum=d+1;
        var title=COPY.days[d]||("Day "+dayNum);
        var h3=days[d].querySelector("header h3");
        if(h3) h3.textContent=title;
        var body=days[d].querySelector(".vlv-day-body");
        if(!body) continue;
        var keys=dayKeys(dayNum, sel);
        body.innerHTML=keys.map(function(id){ return renderExercise(id, weekNum, sel); }).join("");
      }
    }
    document.documentElement.setAttribute("data-vlv-plan-env", sel.env);
    document.documentElement.setAttribute("data-vlv-plan-goal", sel.goal);
    document.documentElement.setAttribute("data-vlv-plan-age", sel.age);
    document.documentElement.setAttribute("data-vlv-plan-gender", sel.gender);
    setLiveHint(COPY.liveHint);
    if(opts.scroll){
      var plan=document.getElementById("plan");
      if(plan) plan.scrollIntoView({ behavior:"smooth", block:"start" });
    }
  }
  window.vlvApplyPlanMatrix=applyPlanMatrix;

  function boot(){
    applyPlanMatrix(readSel(), { scroll:false });
    var form=document.querySelector(".vlv-dossier-form");
    if(form && !form.getAttribute("data-vlv-matrix-bound")){
      form.setAttribute("data-vlv-matrix-bound","1");
      form.addEventListener("submit", function(){
        setTimeout(function(){ applyPlanMatrix(readSel(), { scroll:true }); }, 0);
      });
    }
    document.addEventListener("click", function(ev){
      var btn=ev.target && ev.target.closest ? ev.target.closest("button") : null;
      if(!btn) return;
      var fs=btn.closest("fieldset");
      if(!fs) return;
      var legend=(fs.querySelector("legend")?.textContent||"").trim();
      if(!/(Prostředí|Setting|Environment|Cíl|Goal)/i.test(legend)) return;
      setTimeout(function(){ applyPlanMatrix(readSel(), { scroll:false }); }, 0);
    }, true);
    var meta=document.querySelector('meta[name="vlv-qa"]');
    if(meta) meta.setAttribute("content", "${QA}");
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
</script>`;

function patch(html) {
  let out = html;
  out = out.replace(new RegExp(`<script id="${SCRIPT_ID}"[\\s\\S]*?<\\/script>`, "g"), "");
  out = out.replace(/<meta name="vlv-qa" content="(?:sheet-uniform|settings-boot|plan-matrix|bugfix-chrome)[^"]*"\s*\/?>/gi, "");
  if (out.includes("</head>")) out = out.replace("</head>", `<meta name="vlv-qa" content="${QA}"/></head>`);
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
    n++;
    console.log("patched", rel, after.length);
  } else console.log("unchanged", rel);
}
console.log("done", n, "qa", QA);
