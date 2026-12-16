/**
 * Homepage / subscribe weight-plan box — Metoda Štíhlý talíř ViaLongeVita.
 * Science-based intake in the browser (~0.5 kg/week, floors 1200/1500 kcal).
 * Visitor copy stays plain — no formula names. Meal photos are absolute magazine URLs.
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
  // Soft daily free-sugar guide (~10 % of energy), never a punishment number.
  const sugar = clamp(Math.round((kcal * 0.1) / 4), 25, 50);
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
    sugar,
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

const ASSET_V = "20261218";

function img(src, alt) {
  const base = src.startsWith("https://") ? src : `https://vialongevita.com${src}`;
  const abs = base.includes("?") ? `${base}&v=${ASSET_V}` : `${base}?v=${ASSET_V}`;
  const fallback = `${PLATE}?v=${ASSET_V}`;
  return `<img src="${abs}" alt="${alt}" width="480" height="360" loading="lazy" decoding="async" data-vlv-plate-img="1" onerror="this.onerror=null;this.src='${fallback}'"/>`;
}

function escAttr(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;");
}

function meal(id, photo, alt, title, detail, grams, kcal, protein, fiber, labels) {
  const pW = Math.min(100, Math.round((protein / 140) * 100));
  const fW = Math.min(100, Math.round((fiber / 30) * 100));
  const kj = Math.round(Number(kcal) * 4.184);
  return `<article class="vlv-talir-meal" data-meal="${id}" data-meal-title="${escAttr(title)}" data-meal-kcal="${escAttr(kcal)}" data-meal-kj="${escAttr(kj)}" data-meal-protein="${escAttr(protein)}" data-meal-detail="${escAttr(detail)}" tabindex="0" role="listitem">
${img(photo, alt)}
<div class="body">
<strong>${title}</strong>
<span>${detail}</span>
<span class="vlv-talir-meta">${grams}&nbsp;g · <span data-energy-kcal>${kcal}&nbsp;kcal</span><span data-energy-kj hidden>${kj}&nbsp;kJ</span></span>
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
      program: "Metoda Štíhlý talíř ViaLongeVita",
      howTitle: "Tři pilíře Metody Štíhlý talíř",
      how: [
        [
          "Pravidlo ranní kotvy (přesný start metabolismu)",
          "Zastaví odpolední chutě na sladké a nastartuje spalování tuků hned od rána — přesný poměr živin uvidíš ve svém osobním plánu.",
        ],
        [
          "10sekundový vizuální talíř",
          "Skládáš jídla podle fotek běžných porcí — bez kuchyňské váhy a otroctví tabulek.",
        ],
        [
          "Večerní pojistka dlouhověkosti",
          "Chytré doporučení před večeří, které doplní chybějící bílkoviny a vlákninu tak, aby tělo v noci spalovalo tuk a hluboce regenerovalo.",
        ],
      ],
      dayTitle: "Ukázka jednoho dne v praxi (jak to funguje za 10 sekund)",
      dayLead: "Náhled z magazínu — plná databáze porcí, večerní doporučení a protokoly dlouhověkosti jsou v aplikaci ViaLongeVita PRO.",
      day: [
        [
          "07:30",
          "Snídaně (3 kliknutí / 5 s)",
          "Vejce na toastu s avokádem a špenátem",
          "Splněno 24 g bílkovin. Energie stabilní do oběda.",
        ],
        [
          "12:30",
          "Oběd (5 s)",
          "Mísa s vejcem, avokádem a zeleninou",
          "Běžný talíř, žádný zákaz. Program upraví zbytek dne.",
        ],
        [
          "18:00",
          "Večerní pojistka (kliknutí na tip)",
          "Šunka, sýr a zelenina",
          "Doplní bílkoviny a vlákninu k večeři. Ráno bude váha klidnější.",
        ],
      ],
      storiesTitle: "První zkušenosti čtenářů ViaLongeVita",
      stories: [
        [
          "Jana (53, účetní)",
          "Zkoušela jsem různé diety, ale vždycky jsem večer snědla ledničku. Tady jen kliknu na fotku jídla a večerní tip mi přesně řekne, co si dát, abych neměla hlad. Za 2 měsíce mám 5,5 kg dole a konečně spím celou noc.",
        ],
        [
          "Petr (49, technik)",
          "Nechtěl jsem nic vážit na gramy. Líbí se mi, že si můžu dát v poledne normální český oběd v hospodě a aplikace mi jen pohlídá bílkoviny a večer. Mám o 7 cm méně v pase a víc energie.",
        ],
      ],
      methodFine:
        "Metoda Štíhlý talíř ViaLongeVita™ — originální metodika a software redakce ViaLongeVita (Al Synaptica Research Institute s.r.o.). Všechna práva vyhrazena.",
      demoTitle: "Talíř — jídla podle fotky",
      demoLead:
        "Snídaně, oběd, večeře i svačina podle fotky. Klepněte a uvidíte kcal a bílkoviny toho jídla.",
      meters: "Bílkovina · Vláknina",
      mealTap: "{title}: {kcal} kcal a {protein} g bílkovin. {detail}",
      planTitle: "Spočítat můj plán zdarma",
      planLead:
        "Tři krátké kroky Metody Štíhlý talíř. Vědecký výpočet nastaví denní kcal a bílkoviny tak, abyste hubli asi 0,5 kg týdně bez hladu.",
      planLeadLose: "Cíl: zhubnout asi 0,5 kg tuku týdně — bez hladovění.",
      planLeadKeep: "Cíl: stabilní váha a energie u běžného dne.",
      planLeadGain: "Cíl: budování svalů a síly — bez zbytečných extrémů.",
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
      pitchFTitle: "Pro ženy (40+)",
      pitchF:
        "Podpořte přirozený výdej energie po čtyřicítce bez hladovění, zbavte se odpolední únavy a chutí na sladké. Hubněte asi 0,5 kg týdně bez ztráty pevnosti.",
      pitchMTitle: "Pro muže (40+)",
      pitchM:
        "Shoď břicho a udrž si sílu, i když obědváš v restauraci. Žádné extrémní diety — běžná jídla s jasným plánem pro energii a zdravé srdce.",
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
      sugar: "Cukry (g)",
      fatLabel: "Tuky (g)",
      sugarOk: "Cukr pod kontrolou",
      sugarSoft:
        "Cukr je výš než denní pohoda — vyrovnejte ho vlákninou nebo bílkovinou (okurka, tvarohový snack, vejce).",
      fatBurn:
        "Jste v bezpečném nastavení kcal a tuků, aby tělo využívalo uložený tuk — včetně břicha — bez ztráty svalů.",
      fatKeep: "Jíte dost na to, abyste drželi váhu a svaly — bez hladovění a bez zbytečného přebytku.",
      fatGain: "Jíte o něco víc, aby šla energie do svalů. Bílkoviny drží pevnost.",
      cheerProtein: "Skvělá práce! Svaly jsou chráněné — tělo dnes pálí čistý tuk.",
      cheerKeep: "Skvělá práce! Bílkoviny drží svaly a energii na běžný den.",
      cheerGain: "Skvělá práce! Bílkoviny a jídlo jdou do svalů, bez hladu.",
      cheerSugar: "Cukr pod kontrolou! Stabilní energie bez odpolední únavy a chutí na sladké.",
      cheerPace: "Tímto tempem máš za 14 dní přibližně 1 kg tuku dole.",
      cheerPaceKeep: "Váhu držíte. Žádné drastické omezení — jen jasný denní plán.",
      cheerPaceGain: "Mírný přírůstek kolem {p} kg týdně — bez extrémů.",
      cheerPaceSlow: "Tempo je mírnější, asi {p} kg týdně — pořád bez hladu.",
      paceLose: "Tempo asi 0,5 kg týdně — k cílové váze zhruba za {w} týdnů, bez hladu.",
      paceLoseNeedLower:
        "Cílová váha není pod současnou. Pro hubnutí ji snižte — jinak plán drží váhu a energii.",
      paceGain: "Mírný přírůstek kolem {p} kg týdně — bez zbytečných extrémů.",
      paceGainNeedHigher:
        "Cílová váha není nad současnou. Pro svaly ji zvedněte. Plán zatím přidává energii, asi {p} kg týdně.",
      paceKeep: "Držíte váhu a energii u svého běžného dne — bez drastických omezení.",
      unlockTitle: "Odemknout Talíř na 14 dní",
      unlockLead:
        "14 dní plného ViaLongeVita PRO za 49 Kč (Talíř + Deník + Osobní průvodce a kontrola cukrů a tuků). Pak předvolený roční tarif 1 490 Kč, nebo 249 Kč/měsíc.",
      save: "Odemknout můj plán na 14 dní za 49 Kč →",
      guideTitle: "Osobní průvodce ViaLongeVita",
      guideLead: "Krátká ukázka Metody Štíhlý talíř — zdarma. Vyberte, co vás teď nejvíc zajímá.",
      guideCta: "Odemknout můj plán na 14 dní za 49 Kč →",
      proteinGap:
        "Váš osobní cíl je {p} g bílkovin denně. Běžným českým jídelníčkem přijmete jen kolem 75 g. Právě tato mezera {g} g způsobuje odpolední únavu, ztrátu svalů a večerní chutě. Odemkněte si vizuální databázi českých jídel, která tento rozdíl srovná za 10 sekund denně — na 14 dní za 49 Kč.",
      energyToggleKcal: "kcal",
      energyToggleKj: "kJ",
      guide: [
        [
          "belly",
          "Chci shodit břicho bez hladovění",
          "Metoda Štíhlý talíř drží ranní kotvu 30 g bílkovin a bezpečný denní cíl, aby tělo sahalo po uloženém tuku — včetně břicha — bez hladu a ztráty pevnosti.",
        ],
        [
          "sweet",
          "Honí mě večer chuť na sladké",
          "Večerní pojistka doplní chybějící bílkoviny a vlákninu dřív, než sáhnete po sladkém. Cukr držíte pod kontrolou a energie zůstane rovná do rána.",
        ],
        [
          "resto",
          "Obědvám v restauraci a chci hubnout",
          "Normální český oběd není zákaz. 10sekundový vizuální talíř započítá porci a upraví zbytek dne — včetně večerní pojistky — aby plán držel.",
        ],
      ],
      errGoal: "Nejdřív zvolte cíl.",
      errBody: "Doplňte pohlaví, věk, míry a aktivitu.",
      meals: [
        ["breakfast", "/assets/covers/food-3.webp", "Snídaně", "Snídaně", "Vejce na toastu s avokádem a špenátem", "280", "390", 24, 4],
        ["lunch", "/assets/covers/food-2.webp", "Oběd", "Oběd", "Mísa s vejcem, avokádem a zeleninou", "480", "540", 26, 8],
        ["dinner", "/assets/covers/produce.webp", "Večeře", "Večeře", "Šunka, sýr a zelenina z misek", "350", "420", 32, 6],
        [
          "snack",
          "/assets/covers/yogurt.jpg",
          "Svačina",
          "Svačina",
          "Řecký jogurt s borůvkami a vlašskými ořechy (200 g · 210 kcal / 879 kJ · Bílkovina 16 g · Vláknina 4 g)",
          "200",
          "210",
          16,
          4,
        ],
      ],
    };
  }
  return {
    program: "ViaLongeVita Slim Plate Method",
    howTitle: "Three pillars of the Slim Plate Method",
    how: [
      [
        "Morning anchor rule (precise metabolic start)",
        "Stops the afternoon sweet cravings and starts fat burning first thing in the morning — you will see the exact nutrient ratio in your personal plan.",
      ],
      [
        "10-second visual plate",
        "Build meals from photos of everyday portions, without a kitchen scale or a spreadsheet.",
      ],
      [
        "Evening longevity lock",
        "A smart tip before dinner that fills missing protein and fiber so the body uses fat overnight and recovers deeply.",
      ],
    ],
    dayTitle: "One day in practice (how it works in 10 seconds)",
    dayLead:
      "A magazine preview — the full portion database, evening tip, and longevity protocols stay in the ViaLongeVita PRO app.",
    day: [
      [
        "07:30",
        "Breakfast (3 taps / 5 s)",
        "Eggs on toast with avocado and spinach",
        "24 g protein done. Energy steady until lunch.",
      ],
      [
        "12:30",
        "Lunch (5 s)",
        "A bowl with egg, avocado, and vegetables",
        "A normal plate, not banned. The program adjusts the rest of the day.",
      ],
      [
        "18:00",
        "Evening lock (tap the tip)",
        "Ham, cheese, and vegetables",
        "Adds protein and fiber before the night. The morning scale stays calmer.",
      ],
    ],
    storiesTitle: "First experiences from ViaLongeVita readers",
    stories: [
      [
        "Jana (53, accountant)",
        "I tried different diets, but I always ate the fridge in the evening. Here I just tap a meal photo and the evening tip tells me exactly what to eat so I am not hungry. In 2 months I am down 5.5 kg and I finally sleep through the night.",
      ],
      [
        "Petr (49, technician)",
        "I did not want to weigh anything in grams. I like that I can have a normal Czech lunch at a pub and the app only watches protein and the evening. My waist is 7 cm smaller and I have more energy.",
      ],
    ],
    methodFine:
      "ViaLongeVita Slim Plate Method™ — original method and software of the ViaLongeVita newsroom (Al Synaptica Research Institute s.r.o.). All rights reserved.",
    demoTitle: "Plate — meals from a photo",
    demoLead: "Breakfast, lunch, dinner, and a snack from the photo. Tap to see that meal’s kcal and protein.",
    meters: "Protein · Fiber",
    mealTap: "{title}: {kcal} kcal and {protein} g protein. {detail}",
    planTitle: "Calculate my plan free",
    planLead:
      "Three short Slim Plate steps. A science-based calculation sets daily kcal and protein so you lose about 0.5 kg a week without hunger.",
    planLeadLose: "Goal: lose about 0.5 kg of fat a week — without going hungry.",
    planLeadKeep: "Goal: steady weight and energy for a normal day.",
    planLeadGain: "Goal: build muscle and strength — without pointless extremes.",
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
    pitchFTitle: "For women (40+)",
    pitchF:
      "Stop the metabolic slowdown, drop the afternoon slump and sweet cravings. Lose 0.5 kg a week without hunger or losing firmness.",
    pitchMTitle: "For men (40+)",
    pitchM:
      "Lose the belly and keep your strength, even when lunch is at a restaurant. No extreme diets — ordinary meals with a clear plan for energy and a healthy heart.",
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
    sugar: "Sugars (g)",
    fatLabel: "Fats (g)",
    sugarOk: "Sugar under control",
    sugarSoft:
      "Sugar is above the comfortable daily range — balance it with fiber or protein (cucumber, a quark snack, or an egg).",
    fatBurn:
      "You are in a safe calorie and fat setting so the body can use stored fat, including belly fat, without losing muscle.",
    fatKeep: "You are eating enough to hold weight and muscle — without going hungry or adding extra.",
    fatGain: "You are eating a little more so the energy can go into muscle. Protein keeps you firm.",
    cheerProtein: "Great work. Muscle stays protected, and the body is using pure fat today.",
    cheerKeep: "Great work. Protein keeps your muscle and energy for a normal day.",
    cheerGain: "Great work. Protein and meals go toward muscle, without going hungry.",
    cheerSugar: "Sugar under control. Steady energy without the afternoon slump or sweet cravings.",
    cheerPace: "At this pace you are about 1 kg of fat down in 14 days.",
    cheerPaceKeep: "You are holding your weight. No harsh cuts — just a clear daily plan.",
    cheerPaceGain: "A gentle gain of about {p} kg a week — no extremes.",
    cheerPaceSlow: "The pace is gentler, about {p} kg a week — still without hunger.",
    paceLose: "About 0.5 kg a week — roughly {w} weeks to your target, without hunger.",
    paceLoseNeedLower:
      "Target weight is not below your current weight. Lower it to lose weight — otherwise the plan holds weight and energy.",
    paceGain: "A gentle gain of about {p} kg a week — no extremes.",
    paceGainNeedHigher:
      "Target weight is not above your current weight. Raise it to build muscle. The plan still adds energy, about {p} kg a week.",
    paceKeep: "You hold weight and energy for a normal day — no harsh cuts.",
    unlockTitle: "Unlock the Plate for 14 days",
    unlockLead:
      "14 days of full ViaLongeVita PRO for 49 CZK (Plate + Journal + Personal guide and sugar and fat control). Then the preselected yearly plan at 1,490 CZK, or 249 CZK/month.",
    save: "Unlock my plan for 14 days at 49 CZK →",
    guideTitle: "ViaLongeVita personal guide",
    guideLead: "A short free demo of the Slim Plate Method. Pick what matters most right now.",
    guideCta: "Unlock my plan for 14 days at 49 CZK →",
    proteinGap:
      "Your personal target is {p} g of protein a day. A typical Czech diet only delivers about 75 g. That {g} g gap drives afternoon fatigue, muscle loss, and evening cravings. Unlock the visual Czech meal database that closes the gap in 10 seconds a day — 14 days for 49 CZK.",
    energyToggleKcal: "kcal",
    energyToggleKj: "kJ",
    guide: [
      [
        "belly",
        "I want to lose the belly without going hungry",
        "The Slim Plate Method keeps a 30 g morning protein anchor and a safe daily target so the body taps stored fat — including the belly — without hunger or losing firmness.",
      ],
      [
        "sweet",
        "I crave sweets in the evening",
        "The evening lock fills missing protein and fiber before you reach for sweets. Sugar stays under control and energy stays steady until morning.",
      ],
      [
        "resto",
        "I eat lunch at a restaurant and want to lose weight",
        "A normal Czech lunch is not banned. The 10-second visual plate logs the portion and adjusts the rest of the day — including the evening lock — so the plan still holds.",
      ],
    ],
    errGoal: "Choose a goal first.",
    errBody: "Add sex, age, measures, and activity.",
    meals: [
      ["breakfast", "/assets/covers/food-3.webp", "Breakfast", "Breakfast", "Eggs on toast with avocado and spinach", "280", "390", 24, 4],
      ["lunch", "/assets/covers/food-2.webp", "Lunch", "Lunch", "A bowl with egg, avocado, and vegetables", "480", "540", 26, 8],
      ["dinner", "/assets/covers/produce.webp", "Dinner", "Dinner", "Ham, cheese, and vegetables from small bowls", "350", "420", 32, 6],
      [
        "snack",
        "/assets/covers/yogurt.jpg",
        "Snack",
        "Snack",
        "Greek yogurt with blueberries and walnuts (200 g · 210 kcal / 879 kJ · protein 16 g · fiber 4 g)",
        "200",
        "210",
        16,
        4,
      ],
    ],
  };
}

function planWizardScript(cs, diary) {
  const t = copyFor(cs);
  const text = {
    mealTap: t.mealTap,
    planLead: t.planLead,
    planLeadLose: t.planLeadLose,
    planLeadKeep: t.planLeadKeep,
    planLeadGain: t.planLeadGain,
    paceLose: t.paceLose,
    paceLoseNeedLower: t.paceLoseNeedLower,
    paceGain: t.paceGain,
    paceGainNeedHigher: t.paceGainNeedHigher,
    paceKeep: t.paceKeep,
    errGoal: t.errGoal,
    errBody: t.errBody,
    protein: t.protein,
    kcal: t.kcal,
    sugar: t.sugar,
    fatLabel: t.fatLabel,
    sugarOk: t.sugarOk,
    sugarSoft: t.sugarSoft,
    fatBurn: t.fatBurn,
    fatKeep: t.fatKeep,
    fatGain: t.fatGain,
    cheerProtein: t.cheerProtein,
    cheerKeep: t.cheerKeep,
    cheerGain: t.cheerGain,
    cheerSugar: t.cheerSugar,
    cheerPace: t.cheerPace,
    cheerPaceKeep: t.cheerPaceKeep,
    cheerPaceGain: t.cheerPaceGain,
    cheerPaceSlow: t.cheerPaceSlow,
    proteinGap: t.proteinGap,
    energyToggleKcal: t.energyToggleKcal || "kcal",
    energyToggleKj: t.energyToggleKj || "kJ",
  };
  return `<script>
(function(){
  var root=document.getElementById('vlv-plan-wizard');
  if(!root||root.getAttribute('data-bound')==='1') return;
  root.setAttribute('data-bound','1');
  var diary=${JSON.stringify(diary)};
  var cs=${cs ? "true" : "false"};
  var T=${JSON.stringify(text)};
  var energyUnit=(function(){try{return localStorage.getItem('vlvEnergyUnit')||'kcal';}catch(e){return 'kcal';}})();
  function setEnergyUnit(u){
    energyUnit=u==='kj'?'kj':'kcal';
    try{localStorage.setItem('vlvEnergyUnit',energyUnit);}catch(e){}
    document.querySelectorAll('[data-energy-kcal]').forEach(function(el){ el.hidden=energyUnit!=='kcal'; });
    document.querySelectorAll('[data-energy-kj]').forEach(function(el){ el.hidden=energyUnit!=='kj'; });
    root.querySelectorAll('[data-energy-unit]').forEach(function(btn){
      btn.classList.toggle('is-on', btn.getAttribute('data-energy-unit')===energyUnit);
    });
  }
  function energyLabel(kcal){
    var n=Number(kcal)||0;
    if(energyUnit==='kj') return Math.round(n*4.184)+' kJ';
    return n+' kcal';
  }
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
    var sugar=clamp(Math.round((kcal*0.1)/4),25,50);
    var gap=weight-target;
    var weeks=null;
    if(state.goal==='lose' && gap>0 && pace>0.05) weeks=Math.ceil(gap/pace);
    if(state.goal==='gain' && gap<0 && pace<-0.05) weeks=Math.ceil(Math.abs(gap/pace));
    return {kcal:kcal,protein:protein,fat:fat,carbs:carbs,fiber:fiber,sugar:sugar,tdee:Math.round(tdee),bmr:Math.round(bmr),pace:pace,weeks:weeks,birthYear:(new Date()).getFullYear()-age,age:age,height:height,weight:weight,target:target};
  };
  var state={goal:'',sex:'',activity:'',age:35,height:170,weight:78,target:72};
  var box=document.getElementById('vlv-talir-result');
  function showMeal(btn){
    if(!box) return;
    var kcal=btn.getAttribute('data-meal-kcal')||'';
    var line=T.mealTap
      .replace('{title}', btn.getAttribute('data-meal-title')||'')
      .replace('{kcal} kcal', energyLabel(kcal))
      .replace('{kcal}', energyLabel(kcal))
      .replace('{protein}', btn.getAttribute('data-meal-protein')||'')
      .replace('{detail}', btn.getAttribute('data-meal-detail')||'');
    box.className='vlv-talir-result is-on';
    var p=document.createElement('p');
    p.style.margin='0';
    p.style.font='1.05rem/1.45 Georgia,serif';
    p.textContent=line;
    box.replaceChildren(p);
  }
  document.querySelectorAll('#talir-demo [data-meal]').forEach(function(btn){
    btn.addEventListener('click', function(){ showMeal(btn); });
    btn.addEventListener('keydown', function(ev){
      if(ev.key==='Enter'||ev.key===' '){ ev.preventDefault(); showMeal(btn); }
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
  function syncPitch(){
    var f=root.querySelector('[data-pitch="f"]');
    var m=root.querySelector('[data-pitch="m"]');
    if(f) f.classList.toggle('is-on', state.sex==='f' || !state.sex);
    if(m) m.classList.toggle('is-on', state.sex==='m' || !state.sex);
    if(state.sex==='f' && m) m.classList.remove('is-on');
    if(state.sex==='m' && f) f.classList.remove('is-on');
    if(!state.sex){
      if(f) f.classList.add('is-on');
      if(m) m.classList.add('is-on');
    }
  }
  function syncLead(){
    var lead=root.querySelector('.lead');
    if(!lead) return;
    if(state.goal==='lose') lead.textContent=T.planLeadLose||T.planLead;
    else if(state.goal==='maintain') lead.textContent=T.planLeadKeep||T.planLead;
    else if(state.goal==='gain') lead.textContent=T.planLeadGain||T.planLead;
    else lead.textContent=T.planLead;
  }
  root.querySelectorAll('[data-plan-goal]').forEach(function(btn){
    btn.addEventListener('click', function(){ state.goal=btn.getAttribute('data-plan-goal')||''; mark('[data-plan-goal]','data-plan-goal',state.goal); syncLead(); err(''); });
  });
  root.querySelectorAll('[data-plan-sex]').forEach(function(btn){
    btn.addEventListener('click', function(){ state.sex=btn.getAttribute('data-plan-sex')||''; mark('[data-plan-sex]','data-plan-sex',state.sex); syncPitch(); err(''); });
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
    var sugarEl=root.querySelector('[data-plan-sugar]');
    var fatEl=root.querySelector('[data-plan-fat]');
    var cheer=root.querySelector('[data-plan-cheer]');
    var paceEl=root.querySelector('[data-plan-pace]');
    var cta=root.querySelector('[data-plan-cta]');
    if(macros){
      var kj=Math.round(r.kcal*4.184);
      macros.innerHTML=
        '<div class="vlv-plan-macro is-hero"><b data-energy-kcal>'+r.kcal+'</b><b data-energy-kj '+(energyUnit==='kj'?'':'hidden')+'>'+kj+'</b><span data-energy-kcal>'+T.kcal+'</span><span data-energy-kj '+(energyUnit==='kj'?'':'hidden')+'>kJ '+ (cs?'denně':'/ day') +'</span></div>'+
        '<div class="vlv-plan-macro is-hero"><b>'+r.protein+' g</b><span>'+T.protein+'</span></div>'+
        '<div class="vlv-plan-macro"><b>'+r.sugar+'</b><span>'+T.sugar+'</span></div>'+
        '<div class="vlv-plan-macro"><b>'+r.fat+'</b><span>'+T.fatLabel+'</span></div>';
      if(energyUnit==='kj'){
        macros.querySelectorAll('[data-energy-kcal]').forEach(function(el){ el.hidden=true; });
        macros.querySelectorAll('[data-energy-kj]').forEach(function(el){ el.hidden=false; });
      }
    }
    var gapEl=root.querySelector('[data-plan-protein-gap]');
    if(gapEl && T.proteinGap){
      var gap=Math.max(0, Number(r.protein)-75);
      gapEl.innerHTML='<p style="margin:0">'+T.proteinGap.replace('{p}', String(r.protein)).replace('{g}', String(gap))+'</p>';
      gapEl.hidden=false;
    }
    if(sugarEl){
      // Plan sugar is the healthy daily guide — green OK. Soft tip only if a meal push goes over.
      var sugarOver=Number(r.sugar)>50;
      sugarEl.innerHTML=sugarOver
        ?('<p class="vlv-plan-soft">'+T.sugarSoft+'</p>')
        :('<span class="vlv-plan-ok">'+T.sugarOk+'</span>');
    }
    var weekly=Math.abs(Number(r.pace)||0);
    var losing=state.goal==='lose' && Number(r.pace)>0.05;
    if(fatEl){
      var fatText=T.fatBurn;
      if(state.goal==='gain') fatText=T.fatGain;
      else if(state.goal==='maintain' || !losing) fatText=T.fatKeep;
      fatEl.innerHTML='<p>'+fatText+'</p>';
    }
    if(cheer){
      var proteinLine=T.cheerProtein;
      var paceLine=T.cheerPace;
      if(state.goal==='maintain' || (state.goal==='lose' && !losing)){
        proteinLine=T.cheerKeep;
        paceLine=T.cheerPaceKeep;
      } else if(state.goal==='gain'){
        proteinLine=T.cheerGain;
        paceLine=T.cheerPaceGain.replace('{p}', fmt(weekly));
      } else if(weekly<0.4){
        paceLine=T.cheerPaceSlow.replace('{p}', fmt(weekly));
      }
      cheer.innerHTML=
        '<p class="vlv-plan-cheer">'+proteinLine+'</p>'+
        '<p class="vlv-plan-cheer">'+T.cheerSugar+'</p>'+
        '<p class="vlv-plan-cheer">'+paceLine+'</p>';
    }
    if(paceEl){
      var p=fmt(weekly);
      if(state.goal==='lose' && r.weeks) paceEl.textContent=T.paceLose.replace('{p}', p).replace('{w}', String(r.weeks));
      else if(state.goal==='lose') paceEl.textContent=T.paceLoseNeedLower;
      else if(state.goal==='gain' && r.weeks) paceEl.textContent=T.paceGain.replace('{p}', p);
      else if(state.goal==='gain') paceEl.textContent=T.paceGainNeedHigher.replace('{p}', p);
      else paceEl.textContent=T.paceKeep;
    }
    if(cta){
      var loc=cs?'cs':'en';
      cta.href='/api/vlv/checkout?locale='+loc+'&interval=year&next=/'+loc;
      document.querySelectorAll('[data-guide-cta]').forEach(function(a){ a.href=cta.href; });
    }
  }
  root.querySelectorAll('[data-energy-unit]').forEach(function(btn){
    btn.addEventListener('click', function(){ setEnergyUnit(btn.getAttribute('data-energy-unit')||'kcal'); });
  });
  setEnergyUnit(energyUnit);
  syncPitch();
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
  var guide=document.getElementById('vlv-personal-guide');
  if(guide && guide.getAttribute('data-bound')!=='1'){
    guide.setAttribute('data-bound','1');
    var ans=guide.querySelector('[data-guide-answer]');
    var guideBtns=guide.querySelectorAll('[data-guide-q]');
    guideBtns.forEach(function(btn){
      btn.addEventListener('click', function(){
        guideBtns.forEach(function(b){ b.classList.remove('is-on'); });
        btn.classList.add('is-on');
        if(ans){
          ans.hidden=false;
          ans.querySelector('[data-guide-text]').textContent=btn.getAttribute('data-guide-a')||'';
        }
      });
    });
    // First guide answer open by default (belly).
    if(guideBtns.length){
      guideBtns[0].classList.add('is-on');
      if(ans){
        ans.hidden=false;
        ans.querySelector('[data-guide-text]').textContent=guideBtns[0].getAttribute('data-guide-a')||'';
      }
    }
  }
})();
</script>`;
}

const BOX_CSS = `<style>
.vlv-talir-kicker{margin:0 0 .35rem;font:700 .72rem/1.2 system-ui,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#8a6a2f}
.vlv-talir-how{display:grid;gap:.75rem;margin:1rem 0 0}
@media(min-width:720px){.vlv-talir-how{grid-template-columns:repeat(3,minmax(0,1fr))}}
.vlv-talir-how-card{padding:1rem 1.05rem;border:1px solid #d9cbb6;background:#fbf7ef}
.vlv-talir-how-card .n{display:inline-block;font:700 .78rem/1 Georgia,serif;letter-spacing:.06em;color:#8a6a2f;margin-bottom:.45rem}
.vlv-talir-how-card strong{display:block;font:700 1.02rem/1.3 Georgia,serif}
.vlv-talir-how-card p{margin:.45rem 0 0;font:.92rem/1.45 Georgia,serif;color:#3d3226}
.vlv-talir-day{display:grid;gap:.75rem;margin:1rem 0 0}
.vlv-talir-day-row{padding:1rem 1.05rem;border:1px solid #d9cbb6;background:#fff}
.vlv-talir-day-row .t{font:700 .78rem/1.2 system-ui,sans-serif;letter-spacing:.06em;color:#8a6a2f}
.vlv-talir-day-row strong{display:block;margin-top:.35rem;font:700 1.02rem/1.3 Georgia,serif}
.vlv-talir-day-row .meal{display:block;margin-top:.3rem;font:.92rem/1.4 Georgia,serif;color:#3d3226}
.vlv-talir-day-row .out{display:block;margin-top:.55rem;padding:.65rem .75rem;border-left:3px solid #8a6a2f;background:#f3ecdf;font:.92rem/1.45 Georgia,serif;color:#1c140c}
.vlv-talir-stories{display:grid;gap:.85rem;margin:1rem 0 0}
@media(min-width:720px){.vlv-talir-stories{grid-template-columns:1fr 1fr}}
.vlv-talir-story{padding:1rem 1.05rem;border:1px solid #d9cbb6;background:#fbf7ef}
.vlv-talir-story strong{display:block;font:700 1rem/1.3 Georgia,serif}
.vlv-talir-story p{margin:.45rem 0 0;font:.95rem/1.5 Georgia,serif;color:#3d3226}
.vlv-talir-method{margin:1.25rem 0 0;font:.82rem/1.45 system-ui,sans-serif;color:#5c4d3a}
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
.vlv-plan-pitch{display:none;margin:.85rem 0 0;padding:.9rem 1rem;border-left:3px solid #8a6a2f;background:#f3ecdf}
.vlv-plan-pitch.is-on{display:block}
.vlv-plan-pitch strong{display:block;font:700 .95rem/1.3 Georgia,serif}
.vlv-plan-pitch p{margin:.4rem 0 0;font:.92rem/1.45 Georgia,serif;color:#3d3226}
.vlv-plan-fields{display:grid;gap:.7rem;margin-top:.75rem}
@media(min-width:640px){.vlv-plan-fields{grid-template-columns:repeat(2,minmax(0,1fr))}}
.vlv-plan-fields label{display:block;font:.82rem/1.3 system-ui,sans-serif;color:#5c4d3a}
.vlv-plan-fields input{display:block;width:100%;margin-top:.28rem;padding:.55rem .65rem;border:1px solid #d9cbb6;background:#fff;font:1rem/1.3 Georgia,serif;color:#1c140c;box-sizing:border-box}
.vlv-plan-nav{display:flex;flex-wrap:wrap;gap:.55rem;margin-top:1rem}
.vlv-plan .btn,.vlv-plan-nav .btn{display:inline-block;margin-top:0;background:#1c140c;color:#fbf7ef;border:0;padding:.75rem 1rem;font:700 .95rem/1.2 system-ui,sans-serif;text-decoration:none;cursor:pointer}
.vlv-plan-macros{display:grid;gap:.75rem;margin-top:.9rem;grid-template-columns:1fr 1fr}
@media(min-width:720px){.vlv-plan-macros{grid-template-columns:repeat(4,minmax(0,1fr))}}
.vlv-plan-macro{padding:1rem .85rem;border:1px solid #d9cbb6;background:#fffdf8;text-align:center}
.vlv-plan-macro.is-hero{background:#fff;border-color:#8a6a2f}
.vlv-plan-macro b{display:block;font:700 clamp(1.45rem,5vw,1.85rem)/1.15 Georgia,serif;color:#1c140c}
.vlv-plan-macro span{display:block;margin-top:.35rem;font:.78rem/1.25 system-ui,sans-serif;letter-spacing:.03em;text-transform:uppercase;color:#5c4d3a}
.vlv-plan-sugar,.vlv-plan-fat{margin:.75rem 0 0;padding:.85rem .95rem;border:1px solid #d9cbb6;background:#fff}
.vlv-plan-ok{display:inline-block;padding:.35rem .65rem;border:1px solid #6f8f5c;background:#eef5ea;color:#2f5d3a;font:700 .82rem/1.2 system-ui,sans-serif}
.vlv-plan-soft{margin:.55rem 0 0;font:.9rem/1.45 Georgia,serif;color:#3d3226}
.vlv-plan-fat p{margin:0;font:.95rem/1.45 Georgia,serif;color:#1c140c}
.vlv-plan-cheer-list{margin:.85rem 0 0;display:grid;gap:.45rem}
.vlv-plan-cheer{margin:0;padding:.7rem .85rem;border-left:3px solid #6f8f5c;background:#eef5ea;font:.95rem/1.45 Georgia,serif;color:#1c140c}
.vlv-plan-pace{margin:.85rem 0 0;font:1.02rem/1.5 Georgia,serif;color:#1c140c}
.vlv-plan-unlock{margin:1.15rem 0 0;padding:1.05rem 1rem;border:1px solid #c4a35a;background:#f3ecdf}
.vlv-plan-unlock strong{display:block;font:700 1.05rem/1.3 Georgia,serif}
.vlv-plan-unlock p{margin:.4rem 0 0;font:.92rem/1.45 Georgia,serif;color:#3d3226}
.vlv-plan-err{margin:.65rem 0 0;font:.9rem/1.4 system-ui,sans-serif;color:#8a3b2f;display:none}
.vlv-plan-err.is-on{display:block}
.vlv-guide{margin:1.75rem 0 0;padding:1.15rem 1.05rem;border:1px solid #d9cbb6;background:#fff}
.vlv-guide h2{margin:0;font:1.28rem/1.25 Georgia,serif}
.vlv-guide .lead{margin:.45rem 0 0;font:.95rem/1.45 Georgia,serif;color:#3d3226}
.vlv-guide-btns{display:grid;gap:.55rem;margin-top:.9rem}
.vlv-guide-btns button{appearance:none;text-align:left;border:1px solid #d9cbb6;background:#fbf7ef;color:#1c140c;padding:.85rem 1rem;font:600 .95rem/1.35 system-ui,sans-serif;cursor:pointer}
.vlv-guide-btns button.is-on{border-color:#8a6a2f;background:#efe2c4}
.vlv-guide-answer{margin:.85rem 0 0;padding:.95rem 1rem;border-left:3px solid #8a6a2f;background:#f3ecdf}
.vlv-guide-answer p{margin:0;font:1rem/1.5 Georgia,serif;color:#1c140c}
.vlv-guide-answer .btn{display:inline-block;margin-top:.85rem;background:#1c140c;color:#fbf7ef;border:0;padding:.75rem 1rem;font:700 .95rem/1.2 system-ui,sans-serif;text-decoration:none}
</style>`;

function diaryBase(diary) {
  const raw = String(diary || "https://jidlo.vialongevita.com").trim() || "https://jidlo.vialongevita.com";
  try {
    const u = new URL(raw);
    u.search = "";
    u.hash = "";
    return u.toString().replace(/\/$/, "");
  } catch {
    return raw.split("?")[0].replace(/\/$/, "");
  }
}

function withCheckout(diary) {
  const base = String(diary || "https://jidlo.vialongevita.com").trim() || "https://jidlo.vialongevita.com";
  try {
    const u = new URL(base);
    if (!u.searchParams.has("openCheckout")) u.searchParams.set("openCheckout", "1");
    if (!u.searchParams.has("trial")) u.searchParams.set("trial", "1");
    if (!u.searchParams.has("source")) u.searchParams.set("source", "magazine");
    return u.toString();
  } catch {
    const join = base.includes("?") ? "&" : "?";
    return `${base}${join}openCheckout=1&trial=1&source=magazine`;
  }
}

export function talirDemoHtml(locale, diary) {
  const cs = locale !== "en";
  const t = copyFor(cs);
  const href = withCheckout(diary);
  const how = t.how
    .map(
      (row, i) =>
        `<article class="vlv-talir-how-card"><span class="n">${i + 1}</span><strong>${row[0]}</strong><p>${row[1]}</p></article>`
    )
    .join("");
  const day = t.day
    .map(
      (row) =>
        `<article class="vlv-talir-day-row"><span class="t">${row[0]}</span><strong>${row[1]}</strong><span class="meal">${row[2]}</span><span class="out">${row[3]}</span></article>`
    )
    .join("");
  const stories = t.stories
    .map((row) => `<article class="vlv-talir-story"><strong>${row[0]}</strong><p>${row[1]}</p></article>`)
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
<p class="vlv-talir-kicker">${t.program}</p>
<div class="vlv-talir-block">
<h2 style="margin:0;font:1.45rem/1.25 Georgia,serif">${t.howTitle}</h2>
<div class="vlv-talir-how">${how}</div>
</div>
<div class="vlv-talir-block" style="margin-top:1.6rem">
<h2 style="margin:0;font:1.45rem/1.25 Georgia,serif">${t.dayTitle}</h2>
<p style="margin:.55rem 0 0;font:1rem/1.5 Georgia,serif;color:#3d3226">${t.dayLead}</p>
<div class="vlv-talir-day">${day}</div>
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
<div class="vlv-plan-pitch is-on" data-pitch="f"><strong>${t.pitchFTitle}</strong><p>${t.pitchF}</p></div>
<div class="vlv-plan-pitch is-on" data-pitch="m"><strong>${t.pitchMTitle}</strong><p>${t.pitchM}</p></div>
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
<div class="vlv-plan-chips" role="group" aria-label="kcal / kJ" style="margin:.55rem 0 .75rem">
<button type="button" class="vlv-plan-chip is-on" data-energy-unit="kcal">${t.energyToggleKcal || "kcal"}</button>
<button type="button" class="vlv-plan-chip" data-energy-unit="kj">${t.energyToggleKj || "kJ"}</button>
</div>
<div class="vlv-plan-macros" data-plan-macros></div>
<div class="vlv-plan-protein-gap" data-plan-protein-gap hidden style="margin:.85rem 0 0;padding:.9rem 1rem;border-left:3px solid #8a6a2f;background:#f3ecdf;font:.95rem/1.5 Georgia,serif;color:#1c140c"></div>
<div class="vlv-plan-sugar" data-plan-sugar></div>
<div class="vlv-plan-fat" data-plan-fat></div>
<div class="vlv-plan-cheer-list" data-plan-cheer></div>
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
<aside class="vlv-guide" id="vlv-personal-guide" data-vlv-guide="1">
<h2>${t.guideTitle}</h2>
<p class="lead">${t.guideLead}</p>
<div class="vlv-guide-btns" role="group" aria-label="${t.guideTitle}">
${t.guide
  .map(([id, label, answer], i) => {
    const a = String(answer)
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;");
    const on = i === 0 ? ' class="is-on"' : "";
    return `<button type="button" data-guide-q="${id}" data-guide-a="${a}"${on}>${label}</button>`;
  })
  .join("")}
</div>
<div class="vlv-guide-answer" data-guide-answer>
<p data-guide-text>${String(t.guide[0]?.[2] || "")
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")}</p>
<a class="btn" data-guide-cta href="${href}">${t.guideCta}</a>
</div>
</aside>
<div class="vlv-talir-block" style="margin-top:1.6rem">
<h2 style="margin:0;font:1.45rem/1.25 Georgia,serif">${t.storiesTitle}</h2>
<div class="vlv-talir-stories">${stories}</div>
</div>
<p class="vlv-talir-method">${t.methodFine}</p>
${planWizardScript(cs, diaryBase(diary))}
</section>`;
}
