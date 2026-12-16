/**
 * Patch VLV static protokoly shells:
 * - readable high-contrast exercise copy
 * - uniform figure framing
 * - working female/male switch (query + localStorage + img path swap)
 *
 * Usage: node scripts/patch-vlv-protokoly-gender.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const targets = [
  "cloudflare/vlv-static/public/_vlv/cs/vialongevita/protokoly.html",
  "cloudflare/vlv-static/public/_vlv/en/vialongevita/protokoly.html",
  "cloudflare/vlv-static/public/cs/vialongevita/protokoly.html",
  "cloudflare/vlv-static/public/cs/protokoly.html",
  "cloudflare/vlv-static/public/cs/vlv-protokoly.html",
  "cloudflare/vlv-static/public/protokoly.html",
  "cloudflare/vlv-static/public/en/vialongevita/protokoly.html",
  "cloudflare/vlv-static/public/en/vlv-protokoly.html",
  "public/_vlv/cs/vialongevita/protokoly.html",
  "public/_vlv/en/vialongevita/protokoly.html",
];

const STYLE_ID = "vlv-protocol-readable-gender";
const SCRIPT_ID = "vlv-protocol-gender-boot";

const STYLE = `<style id="${STYLE_ID}">
.vlv-exercise-copy h4{font-size:clamp(1.35rem,2.4vw,1.7rem)!important;line-height:1.2!important;color:#0f1419!important;font-weight:700!important}
.vlv-exercise-copy p,.vlv-sheet-caption{font-size:clamp(1.08rem,2vw,1.22rem)!important;line-height:1.55!important;color:#121820!important;font-weight:600!important}
.vlv-exercise-copy dt{color:#1a222b!important;font-size:.78rem!important;font-weight:700!important}
.vlv-exercise-copy dd{font-size:1.05rem!important;color:#0f1419!important;font-weight:650!important}
.vlv-sheet-frame{aspect-ratio:520/560!important}
.vlv-sheet-img{object-fit:contain!important;object-position:center bottom!important}
.vlv-sheet-steps{align-items:end}
html[data-vlv-gender="female"] .vlv-look-preview img{content:url("/assets/vialongevita/protocols/exercises/female/squat-panel.jpg")}
</style>`;

const SCRIPT = `<script id="${SCRIPT_ID}">
(function(){
  var KEY="vlv-protocol-gender";
  var MALE="/assets/vialongevita/protocols/exercises/";
  var FEMALE="/assets/vialongevita/protocols/exercises/female/";
  function readGender(){
    try{
      var q=new URLSearchParams(location.search).get("gender");
      if(q==="female"||q==="male") return q;
      var stored=localStorage.getItem(KEY);
      if(stored==="female"||stored==="male") return stored;
    }catch(e){}
    return "male";
  }
  function writeUrl(g){
    try{
      var u=new URL(location.href);
      u.searchParams.set("gender",g);
      history.replaceState(null,"",u.pathname+u.search+u.hash);
    }catch(e){}
  }
  function setPressed(g){
    var buttons=document.querySelectorAll("button");
    for(var i=0;i<buttons.length;i++){
      var btn=buttons[i];
      var t=(btn.textContent||"").replace(/\\s+/g," ").trim();
      if(t!=="Žena" && t!=="Muž") continue;
      var on=(g==="female"&&t==="Žena")||(g==="male"&&t==="Muž");
      btn.setAttribute("aria-pressed", on?"true":"false");
      if(!btn.getAttribute("data-vlv-gender-bound")){
        btn.setAttribute("data-vlv-gender-bound","1");
        btn.addEventListener("click", function(ev){
          ev.preventDefault();
          var label=(this.textContent||"").replace(/\\s+/g," ").trim();
          apply(label==="Žena"?"female":"male", true);
        });
      }
    }
  }
  function swapImages(g){
    var imgs=document.querySelectorAll('img[src*="/assets/vialongevita/protocols/exercises/"]');
    for(var i=0;i<imgs.length;i++){
      var img=imgs[i];
      var src=img.getAttribute("src")||"";
      var file=src.replace(/^.*\\/exercises\\/(?:female\\/)?/,"");
      if(!file) continue;
      img.setAttribute("src", (g==="female"?FEMALE:MALE)+file);
      img.setAttribute("data-vlv-gender-src", g);
    }
  }
  function apply(g, persist){
    if(g!=="female" && g!=="male") g="male";
    document.documentElement.setAttribute("data-vlv-gender", g);
    if(persist){
      try{ localStorage.setItem(KEY,g); }catch(e){}
      writeUrl(g);
    }
    setPressed(g);
    swapImages(g);
  }
  function boot(){
    var g=readGender();
    apply(g, true);
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
</script>`;

function patch(html) {
  let out = html;
  // remove previous injections
  out = out.replace(new RegExp(`<style id="${STYLE_ID}"[\\s\\S]*?<\\/style>`, "g"), "");
  out = out.replace(new RegExp(`<script id="${SCRIPT_ID}"[\\s\\S]*?<\\/script>`, "g"), "");
  if (out.includes("</head>")) {
    out = out.replace("</head>", `${STYLE}\n</head>`);
  } else if (out.includes("</style>")) {
    out = out.replace(/<\/style>(?![\s\S]*<\/style>)/, `</style>${STYLE}`);
  } else {
    out = STYLE + out;
  }
  if (out.includes("</body>")) {
    out = out.replace("</body>", `${SCRIPT}\n</body>`);
  } else {
    out += SCRIPT;
  }
  return out;
}

let n = 0;
for (const rel of targets) {
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) {
    console.log("skip missing", rel);
    continue;
  }
  const before = fs.readFileSync(abs, "utf8");
  const after = patch(before);
  if (after !== before) {
    fs.writeFileSync(abs, after);
    console.log("patched", rel, "bytes", after.length);
    n += 1;
  } else {
    console.log("unchanged", rel);
  }
}
console.log("done", n);
