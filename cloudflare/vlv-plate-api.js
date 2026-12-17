/**
 * Server-only Štíhlý talíř math + sample meals.
 * Never ship formulas or the portion DB to the browser.
 */

const ALLOWED_ORIGINS = new Set([
  "https://vialongevita.com",
  "https://www.vialongevita.com",
  "https://jidlo.vialongevita.com",
]);

const SAMPLE_MEALS_CS = [
  {
    id: "breakfast",
    title: "Snídaně — ranní kotva",
    detail: "Vejce na toastu s avokádem a špenátem",
    protein_g: 24,
    note: "Ranní kotva nastaví bílkoviny hned po probuzení.",
  },
  {
    id: "lunch",
    title: "Oběd — vizuální talíř",
    detail: "Mísa s vejcem, avokádem a zeleninou",
    protein_g: 26,
    note: "Běžný talíř — program upraví zbytek dne.",
  },
  {
    id: "dinner",
    title: "Večeře — večerní pojistka",
    detail: "Šunka, sýr a zelenina",
    protein_g: 32,
    note: "Večerní pojistka doplní chybějící bílkoviny před spánkem.",
  },
];

const SAMPLE_MEALS_EN = [
  {
    id: "breakfast",
    title: "Breakfast — morning anchor",
    detail: "Eggs on toast with avocado and spinach",
    protein_g: 24,
    note: "The morning anchor sets protein right after waking.",
  },
  {
    id: "lunch",
    title: "Lunch — visual plate",
    detail: "A bowl with egg, avocado, and vegetables",
    protein_g: 26,
    note: "An ordinary plate — the plan adjusts the rest of the day.",
  },
  {
    id: "dinner",
    title: "Dinner — evening lock",
    detail: "Ham, cheese, and vegetables",
    protein_g: 32,
    note: "The evening lock fills missing protein before sleep.",
  },
];

function clamp(n, a, b) {
  return Math.min(b, Math.max(a, n));
}

/** Full plan — stays on the worker only. */
export function computePlatePlan(state) {
  const sex = state.sex === "m" || state.gender === "m" ? "m" : "f";
  const age = clamp(Math.round(Number(state.age)), 18, 90);
  const height = clamp(Number(state.height), 130, 220);
  const weight = clamp(Number(state.weight), 40, 250);
  const target = clamp(Number(state.target || state.weight), 40, 250);
  const goal = String(state.goal || state.cil || "maintain").toLowerCase();
  const activity = String(state.activity || state.aktivita || "moderate").toLowerCase();
  const factors = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725 };
  const factor = factors[activity] || 1.55;
  const bmr = 10 * weight + 6.25 * height - 5 * age + (sex === "m" ? 5 : -161);
  const tdee = bmr * factor;
  const floor = sex === "f" ? 1200 : 1500;
  let kcal = tdee;
  if (goal === "lose" || goal === "zhubnout") kcal = Math.max(floor, tdee - (0.5 * 7700) / 7);
  else if (goal === "gain" || goal === "nabrat") kcal = tdee + 250;
  kcal = Math.round(kcal);
  const pace = ((tdee - kcal) * 7) / 7700;
  let proteinPerKg = 1.6;
  if (goal === "lose" || goal === "zhubnout") proteinPerKg = 2;
  else if (goal === "gain" || goal === "nabrat") proteinPerKg = 1.8;
  const protein = Math.round(proteinPerKg * weight);
  let fat = (goal === "lose" || goal === "zhubnout" ? 0.8 : 1) * weight;
  const minFat = (kcal * 0.25) / 9;
  const maxFat = (kcal * 0.35) / 9;
  if (fat < minFat) fat = minFat;
  if (goal !== "gain" && goal !== "nabrat" && fat > maxFat) fat = maxFat;
  fat = Math.round(fat);
  let carbs = Math.round((kcal - protein * 4 - fat * 9) / 4);
  if (carbs < 0) {
    const over = protein * 4 + fat * 9 - kcal;
    fat = Math.max(0, fat - Math.ceil(over / 9));
    carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  }
  const fiber = clamp(Math.round((kcal / 1000) * 14), 25, 35);
  const sugar = clamp(Math.round((kcal * 0.1) / 4), 25, 50);
  const gap = weight - target;
  let weeks = null;
  if ((goal === "lose" || goal === "zhubnout") && gap > 0 && pace > 0.05) weeks = Math.ceil(gap / pace);
  if ((goal === "gain" || goal === "nabrat") && gap < 0 && pace < -0.05) weeks = Math.ceil(Math.abs(gap / pace));
  return {
    kcal,
    protein,
    fat,
    carbs,
    fiber,
    sugar,
    weeks,
    pace: Math.round(pace * 100) / 100,
    goal: goal === "zhubnout" ? "lose" : goal === "nabrat" ? "gain" : goal === "maintain" || goal === "udrzet" ? "maintain" : goal,
  };
}

/** Public response shape — daily target + 3 sample meals only. */
export function publicPlatePayload(plan, locale = "cs") {
  const meals = locale === "en" ? SAMPLE_MEALS_EN : SAMPLE_MEALS_CS;
  return {
    ok: true,
    daily: {
      kcal: plan.kcal,
      protein_g: plan.protein,
      fat_g: plan.fat,
      carbs_g: plan.carbs,
      fiber_g: plan.fiber,
      sugar_g: plan.sugar,
      weeks: plan.weeks,
      pace_kg_week: plan.pace,
      goal: plan.goal,
    },
    meals: meals.map((m) => ({ ...m })),
  };
}

export function plateOriginAllowed(request) {
  const origin = String(request.headers.get("origin") || "").trim().replace(/\/$/, "");
  const referer = String(request.headers.get("referer") || "").trim();
  let refererOrigin = "";
  try {
    if (referer) refererOrigin = new URL(referer).origin;
  } catch {
    refererOrigin = "";
  }
  // Browser POST must send Origin (or Referer). Missing both → reject.
  if (!origin && !refererOrigin) return false;
  if (origin && ALLOWED_ORIGINS.has(origin)) return true;
  if (refererOrigin && ALLOWED_ORIGINS.has(refererOrigin)) return true;
  return false;
}

export function clientIp(request) {
  return (
    String(request.headers.get("cf-connecting-ip") || "").trim() ||
    String(request.headers.get("x-forwarded-for") || "")
      .split(",")[0]
      .trim() ||
    "unknown"
  );
}

/** Light anti-scrape: 40 POSTs / IP / hour. Ordinary readers stay under. */
export async function plateRateLimited(env, ip) {
  if (!env?.ACCESS) return { limited: false };
  const key = `plate-rl:${ip}`;
  const hour = Math.floor(Date.now() / 3600000);
  const raw = await env.ACCESS.get(key);
  let data = { hour, count: 0 };
  try {
    if (raw) data = JSON.parse(raw);
  } catch {
    data = { hour, count: 0 };
  }
  if (data.hour !== hour) data = { hour, count: 0 };
  data.count += 1;
  await env.ACCESS.put(key, JSON.stringify(data), { expirationTtl: 7200 });
  return { limited: data.count > 40, count: data.count };
}

export async function handleCalculatePlate(request, env) {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: corsHeaders(request),
    });
  }
  if (request.method !== "POST") {
    return json({ ok: false, error: "method_not_allowed" }, 405, request);
  }
  if (!plateOriginAllowed(request)) {
    return json({ ok: false, error: "origin_required" }, 403, request);
  }
  const ip = clientIp(request);
  const rl = await plateRateLimited(env, ip);
  if (rl.limited) {
    return json({ ok: false, error: "rate_limited" }, 429, request);
  }

  let body = {};
  const ct = String(request.headers.get("content-type") || "");
  try {
    if (ct.includes("application/json")) body = await request.json();
    else if (ct.includes("form")) {
      const fd = await request.formData();
      body = Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v)]));
    } else {
      body = await request.json().catch(() => ({}));
    }
  } catch {
    return json({ ok: false, error: "bad_json" }, 400, request);
  }

  const goal = body.goal || body.cil || body.target_goal;
  const sex = body.sex || body.gender || body.pohlavi;
  const age = body.age || body.vek;
  const height = body.height || body.vyska;
  const weight = body.weight || body.vaha;
  const activity = body.activity || body.aktivita;
  if (!goal || !sex || !age || !height || !weight || !activity) {
    return json({ ok: false, error: "missing_fields" }, 400, request);
  }

  const locale = String(body.locale || body.lang || "cs").toLowerCase().startsWith("en") ? "en" : "cs";
  const plan = computePlatePlan({
    goal,
    sex,
    age,
    height,
    weight,
    target: body.target || body.cilova_vaha || weight,
    activity,
  });
  const payload = publicPlatePayload(plan, locale);
  return json(payload, 200, request);
}

function corsHeaders(request) {
  const origin = String(request.headers.get("origin") || "").trim().replace(/\/$/, "");
  const allow = ALLOWED_ORIGINS.has(origin) ? origin : "https://vialongevita.com";
  return {
    "access-control-allow-origin": allow,
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "content-type",
    "access-control-max-age": "86400",
    vary: "Origin",
  };
}

function json(data, status, request) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...corsHeaders(request),
    },
  });
}
