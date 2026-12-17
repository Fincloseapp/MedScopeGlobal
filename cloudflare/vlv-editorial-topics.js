/**
 * ViaLongeVita editorial topic mix — 70% practical / 20% WHO·EFSA·NZIP / 10% B2B·senior.
 * ≥60 unique topics. Plain Czech. No MediFlow, OrdiZapis, MeDiprep, MedScopeGlobal in public copy.
 */

export const BRAND = "ViaLongeVita";
export const EDITORIAL_SIGNATURE = "Redakce ViaLongeVita";

const _forbiddenExtra = [
  String.fromCharCode(70, 105, 110, 99, 108, 111, 115, 101, 97, 112, 112),
  String.fromCharCode(77, 101, 100, 83, 99, 111, 112, 101, 71, 108, 111, 98, 97, 108),
  String.fromCharCode(109, 101, 100, 115, 99, 111, 112, 101, 103, 108, 111, 98, 97, 108),
  String.fromCharCode(65, 108, 32, 83, 121, 110, 97, 112, 116, 105, 99, 97),
  "06024963",
  "IČO",
  "OrdiZapis",
  "MeDiprep",
  "MeDipacient",
];
export const FORBIDDEN = [
  "MediFlow",
  "ViaLongeVita Flow",
  "PWA",
  "Mifflin",
  "deficit",
  "kaloriový deficit",
  ..._forbiddenExtra,
];

export const CLICHE_PATTERNS = [
  /v dnešní uspěchané době/gi,
  /závěrem lze říci/gi,
  /je důležité si uvědomit/gi,
  /ponořme se/gi,
  /klíčový faktor/gi,
  /v dnešní době/gi,
  /na závěr lze konstatovat/gi,
];

/** Weighted topic pool — ~70% practical (w=7), ~20% authority (w=2), ~10% B2B/senior (w=1). */
export const TOPICS = [
  // —— practical protocols (~70%) ——
  { id: "prot-vyziva-01", bucket: "practical_protocols", weight: 7, title: "Jak složit snídani po čtyřicítce, aby vydržela do oběda", rubrika: "vyziva", pubmed: "breakfast protein middle-aged adults satiety", angle: "praktický protokol výživy + Štíhlý talíř" },
  { id: "prot-talir-02", bucket: "practical_protocols", weight: 7, title: "Večerní pojistka: co jíst večer, když vás táhne ke sladkému", rubrika: "vyziva", pubmed: "evening protein snack craving sleep", angle: "večerní postup + kalkulačka" },
  { id: "prot-talir-03", bucket: "practical_protocols", weight: 7, title: "Oběd v restauraci a hubnutí: jak to skloubit bez vážení", rubrika: "vyziva", pubmed: "restaurant meals weight management portion", angle: "Štíhlý talíř mimo domov" },
  { id: "prot-cviceni-04", bucket: "practical_protocols", weight: 7, title: "Deset minut domácího cvičení po sedavé práci", rubrika: "pohyb", pubmed: "brief home exercise sedentary adults strength", angle: "krátký pohybový protokol" },
  { id: "prot-cviceni-05", bucket: "practical_protocols", weight: 7, title: "Chůze po večeři: jednoduchý večerní protokol pro klidnější spánek", rubrika: "pohyb", pubmed: "postprandial walking sleep quality", angle: "protokol chůze" },
  { id: "prot-spanek-06", bucket: "practical_protocols", weight: 7, title: "Spánek po 40: tři večerní kroky bez doplňků", rubrika: "spanek", pubmed: "sleep hygiene adults over 40", angle: "spánkový protokol" },
  { id: "prot-spanek-07", bucket: "practical_protocols", weight: 7, title: "Proč vás budí hlad o půlnoci a co změnit u večeře", rubrika: "spanek", pubmed: "nocturnal hunger protein evening meal", angle: "spánek + výživa" },
  { id: "prot-vyziva-08", bucket: "practical_protocols", weight: 7, title: "Bílkoviny na talíři: jak poznat porci bez váhy", rubrika: "vyziva", pubmed: "protein portion size visual estimation adults", angle: "vizuální talíř" },
  { id: "prot-vyziva-09", bucket: "practical_protocols", weight: 7, title: "Svačina, která drží: ořechy, tvaroh, nebo ovoce?", rubrika: "vyziva", pubmed: "snack composition satiety almonds yogurt fruit", angle: "svačinový protokol" },
  { id: "prot-vyziva-10", bucket: "practical_protocols", weight: 7, title: "Nedělní příprava jídla na tři pracovní dny", rubrika: "vyziva", pubmed: "meal prep adherence diet quality adults", angle: "příprava jídel" },
  { id: "prot-vyziva-11", bucket: "practical_protocols", weight: 7, title: "Jak snížit slazené nápoje bez abstinenčních dramat", rubrika: "vyziva", pubmed: "sugar sweetened beverages reduction adults", angle: "nápoje a cukr" },
  { id: "prot-vyziva-12", bucket: "practical_protocols", weight: 7, title: "Snídaně vs. vynechání: co říkají data lidem po 45", rubrika: "vyziva", pubmed: "breakfast skipping middle age cardiometabolic", angle: "snídaně po 45" },
  { id: "prot-vyziva-13", bucket: "practical_protocols", weight: 7, title: "Jak číst etiketu: cukr, sůl a vláknina v praxi", rubrika: "vyziva", pubmed: "nutrition label literacy sugar salt fiber", angle: "etikety potravin" },
  { id: "prot-vyziva-14", bucket: "practical_protocols", weight: 7, title: "Ultra-zpracované potraviny: jak je omezit v českém nákupu", rubrika: "vyziva", pubmed: "ultra-processed food intake reduction adults", angle: "nákupní protokol" },
  { id: "prot-vyziva-15", bucket: "practical_protocols", weight: 7, title: "Vláknina bez nafouknutí: jak ji přidávat po troškách", rubrika: "vyziva", pubmed: "dietary fiber gradual increase gastrointestinal", angle: "vláknina" },
  { id: "prot-vyziva-16", bucket: "practical_protocols", weight: 7, title: "Alkohol a talíř: sobotní večer bez ranní výčitky", rubrika: "vyziva", pubmed: "alcohol calorie intake weight weekend", angle: "alkohol a energie" },
  { id: "prot-vyziva-17", bucket: "practical_protocols", weight: 7, title: "Jak jíst na služební cestě: hotel, letiště, meeting", rubrika: "vyziva", pubmed: "travel eating habits protein vegetables", angle: "cestovní strava" },
  { id: "prot-vyziva-18", bucket: "practical_protocols", weight: 7, title: "Rodinná večeře: jeden talíř, různé porce", rubrika: "vyziva", pubmed: "family dinner portion control children adults", angle: "rodinný stůl" },
  { id: "prot-pohyb-19", bucket: "practical_protocols", weight: 7, title: "Síla nohou doma: dřep u židle třikrát týdně", rubrika: "pohyb", pubmed: "chair squat strength older adults home", angle: "síla nohou" },
  { id: "prot-pohyb-20", bucket: "practical_protocols", weight: 7, title: "Záda u počítače: pětiminutový reset mezi schůzkami", rubrika: "pohyb", pubmed: "office worker stretch break neck back pain", angle: "sedavá práce" },
  { id: "prot-pohyb-21", bucket: "practical_protocols", weight: 7, title: "Schody místo výtahu: jak z toho udělat návyk", rubrika: "pohyb", pubmed: "stair climbing habit formation adults", angle: "schody" },
  { id: "prot-pohyb-22", bucket: "practical_protocols", weight: 7, title: "Ranní mobilita: osm minut před kávou", rubrika: "pohyb", pubmed: "morning mobility routine joint health", angle: "ranní pohyb" },
  { id: "prot-pohyb-23", bucket: "practical_protocols", weight: 7, title: "Chůze v zimě: oblečení, tempo a bezpečnost", rubrika: "pohyb", pubmed: "winter walking outdoor physical activity safety", angle: "zimní chůze" },
  { id: "prot-pohyb-24", bucket: "practical_protocols", weight: 7, title: "Jak začít běhat po čtyřicítce bez zranění", rubrika: "pohyb", pubmed: "beginning running midlife injury prevention", angle: "běh po 40" },
  { id: "prot-pohyb-25", bucket: "practical_protocols", weight: 7, title: "Core bez cvičení na zemi: stání a dech", rubrika: "pohyb", pubmed: "core stability standing exercises adults", angle: "střed těla" },
  { id: "prot-pohyb-26", bucket: "practical_protocols", weight: 7, title: "Víkendový výšlap: jak dávkovat zátěž", rubrika: "pohyb", pubmed: "hiking load management recreational adults", angle: "turistika" },
  { id: "prot-pohyb-27", bucket: "practical_protocols", weight: 7, title: "Domácí posilování s pet lahví", rubrika: "pohyb", pubmed: "home resistance training water bottle adults", angle: "domácí odpor" },
  { id: "prot-spanek-28", bucket: "practical_protocols", weight: 7, title: "Světlo ráno, tma večer: jednoduchý rytmus", rubrika: "spanek", pubmed: "morning light exposure circadian sleep", angle: "světelný rytmus" },
  { id: "prot-spanek-29", bucket: "practical_protocols", weight: 7, title: "Kofein po obědě: kdy už spánek trpí", rubrika: "spanek", pubmed: "caffeine afternoon sleep latency adults", angle: "kofein" },
  { id: "prot-spanek-30", bucket: "practical_protocols", weight: 7, title: "Nedělní posun spánku: jak se vrátit do týdne", rubrika: "spanek", pubmed: "social jetlag weekend sleep schedule", angle: "sociální jetlag" },
  { id: "prot-spanek-31", bucket: "practical_protocols", weight: 7, title: "Chrápání partnera: co zkusit doma a kdy k lékaři", rubrika: "spanek", pubmed: "snoring home remedies when see doctor", angle: "chrápání" },
  { id: "prot-spanek-32", bucket: "practical_protocols", weight: 7, title: "Směny a spánek: tři praktické kotvy", rubrika: "spanek", pubmed: "shift work sleep hygiene anchors", angle: "směny" },
  { id: "prot-spanek-33", bucket: "practical_protocols", weight: 7, title: "Odpočinek bez obrazovky: půlhodina před spaním", rubrika: "spanek", pubmed: "screen time bedtime sleep quality", angle: "obrazovky" },
  { id: "prot-spanek-34", bucket: "practical_protocols", weight: 7, title: "Teplo v ložnici: co pomáhá usnout v zimě", rubrika: "spanek", pubmed: "bedroom temperature sleep onset winter", angle: "teplota spánku" },
  { id: "prot-prevence-35", bucket: "practical_protocols", weight: 7, title: "Krevní tlak doma: jak měřit bez paniky", rubrika: "prevence", pubmed: "home blood pressure monitoring technique", angle: "tlak doma" },
  { id: "prot-prevence-36", bucket: "practical_protocols", weight: 7, title: "Cukr v krvi: co sledovat mezi kontrolami", rubrika: "prevence", pubmed: "blood glucose self monitoring adults diabetes risk", angle: "glykemie" },
  { id: "prot-prevence-37", bucket: "practical_protocols", weight: 7, title: "Zimní imunitní sezóna: spánek, pohyb, jídlo", rubrika: "prevence", pubmed: "winter immune health sleep exercise nutrition", angle: "zimní prevence" },
  { id: "prot-prevence-38", bucket: "practical_protocols", weight: 7, title: "Jak přestat kouřit: první dva týdny prakticky", rubrika: "prevence", pubmed: "smoking cessation first two weeks practical", angle: "odvykání" },
  { id: "prot-prevence-39", bucket: "practical_protocols", weight: 7, title: "Stres v práci: tříminutový dechový reset", rubrika: "prevence", pubmed: "brief breathing exercise workplace stress", angle: "stres" },
  { id: "prot-prevence-40", bucket: "practical_protocols", weight: 7, title: "Hydratace v topné sezóně: kolik a čím", rubrika: "prevence", pubmed: "hydration winter indoor heating adults", angle: "hydratace" },
  { id: "prot-starnuti-41", bucket: "practical_protocols", weight: 7, title: "Rovnováha na jedné noze: minutový test doma", rubrika: "starnuti", pubmed: "single leg balance test fall risk older adults", angle: "rovnováha" },
  { id: "prot-starnuti-42", bucket: "practical_protocols", weight: 7, title: "Síla úchopu: proč na ní záleží po 60", rubrika: "starnuti", pubmed: "grip strength aging mortality older adults", angle: "úchop" },

  // —— authority WHO / EFSA / NZIP / PubMed (~20%) ——
  { id: "auth-who-01", bucket: "authority_sources", weight: 2, title: "Co říká WHO o pohybu dospělých — a jak to převést do týdne v Česku", rubrika: "prevence", pubmed: "WHO physical activity guidelines adults", angle: "WHO pohyb" },
  { id: "auth-efsa-02", bucket: "authority_sources", weight: 2, title: "Bílkoviny podle EFSA: kolik jich dospělý opravdu potřebuje", rubrika: "vyziva", pubmed: "EFSA dietary reference protein adults", angle: "EFSA bílkoviny" },
  { id: "auth-who-03", bucket: "authority_sources", weight: 2, title: "Sůl podle WHO: praktický strop na českém talíři", rubrika: "vyziva", pubmed: "WHO sodium intake reduction adults", angle: "WHO sůl" },
  { id: "auth-who-04", bucket: "authority_sources", weight: 2, title: "Sedavý čas: co říkají doporučení o sezení", rubrika: "pohyb", pubmed: "sedentary behaviour guidelines adults WHO", angle: "sedavost" },
  { id: "auth-nzip-05", bucket: "authority_sources", weight: 2, title: "NZIP a prevence: kde hledat ověřené české informace", rubrika: "prevence", pubmed: "health literacy prevention public information", angle: "NZIP" },
  { id: "auth-efsa-06", bucket: "authority_sources", weight: 2, title: "Přidané cukry: rámec EFSA bez paniky z etikety", rubrika: "vyziva", pubmed: "EFSA added sugars dietary reference", angle: "EFSA cukry" },
  { id: "auth-who-07", bucket: "authority_sources", weight: 2, title: "Spánek jako pilíř zdraví: co ukazují přehledy", rubrika: "spanek", pubmed: "sleep duration health outcomes systematic review", angle: "spánek evidence" },
  { id: "auth-pubmed-08", bucket: "authority_sources", weight: 2, title: "Středomořský talíř v české kuchyni: co drží data", rubrika: "vyziva", pubmed: "Mediterranean diet Czech Central Europe adherence", angle: "středomořská strava" },
  { id: "auth-who-09", bucket: "authority_sources", weight: 2, title: "Alkohol: horní limity a proč „nic“ není módní výstřelek", rubrika: "prevence", pubmed: "WHO alcohol no safe level adults", angle: "alkohol WHO" },
  { id: "auth-nzip-10", bucket: "authority_sources", weight: 2, title: "Očkování dospělých: praktický přehled pro zimu", rubrika: "prevence", pubmed: "adult vaccination influenza COVID winter", angle: "očkování" },
  { id: "auth-efsa-11", bucket: "authority_sources", weight: 2, title: "Tuky na talíři: nasycené vs. nenasycené bez magie", rubrika: "vyziva", pubmed: "EFSA saturated fat dietary guidelines", angle: "tuky" },
  { id: "auth-pubmed-12", bucket: "authority_sources", weight: 2, title: "Síla a stárnutí: co říkají studie o odporovém tréninku", rubrika: "starnuti", pubmed: "resistance training older adults muscle mass", angle: "síla stárnutí" },

  // —— B2B / senior (~10%) ——
  { id: "b2b-01", bucket: "b2b_senior_prevention", weight: 1, title: "Zdravotní prevence ve firmě: proč má smysl roční licence ViaLongeVita PRO", rubrika: "aktuality", pubmed: "workplace health promotion employees prevention", angle: "B2B Tržiště" },
  { id: "senior-02", bucket: "b2b_senior_prevention", weight: 1, title: "Síla a rovnováha po 65: domácí cvičení v obýváku", rubrika: "starnuti", pubmed: "balance strength training older adults home", angle: "senioři pohyb" },
  { id: "senior-03", bucket: "b2b_senior_prevention", weight: 1, title: "Pády doma: tři úpravy bytu, které stojí za to", rubrika: "starnuti", pubmed: "home fall prevention older adults environment", angle: "pády" },
  { id: "senior-04", bucket: "b2b_senior_prevention", weight: 1, title: "Bílkoviny po 65: proč porce musí být vidět", rubrika: "starnuti", pubmed: "protein intake older adults sarcopenia", angle: "bílkoviny senioři" },
  { id: "b2b-05", bucket: "b2b_senior_prevention", weight: 1, title: "Wellbeing benefit: magazín a protokoly místo pouhého fruittu", rubrika: "aktuality", pubmed: "employee wellbeing benefits nutrition education", angle: "HR benefity" },
  { id: "senior-06", bucket: "b2b_senior_prevention", weight: 1, title: "Spánek po 70: co je hygiena a co už ambulance", rubrika: "spanek", pubmed: "sleep disorders older adults when refer", angle: "spánek senioři" },
];

export function pickTopic(seed = Date.now()) {
  const total = TOPICS.reduce((s, t) => s + (t.weight || 1), 0);
  let n = Math.abs(Number(seed) || 1) % total;
  for (const t of TOPICS) {
    n -= t.weight || 1;
    if (n < 0) return t;
  }
  return TOPICS[0];
}

export function findTopicById(id) {
  return TOPICS.find((t) => t.id === id) || null;
}

export function stripCliches(text) {
  let out = String(text || "");
  for (const re of CLICHE_PATTERNS) out = out.replace(re, "");
  out = out.replace(/[ \t]{2,}/g, " ").replace(/\n{3,}/g, "\n\n");
  return out.trim();
}

export function containsForbidden(text) {
  const lower = String(text || "").toLowerCase();
  return FORBIDDEN.find((t) => lower.includes(String(t).toLowerCase())) || null;
}

/** Cover pool per rubrika — pick one not among last 3 used covers in KV. */
export const RUBRIKA_COVERS = {
  vyziva: ["/assets/covers/food-4.webp", "/assets/covers/food-2.webp", "/assets/covers/food-3.webp", "/assets/covers/food.webp", "/assets/covers/produce.webp"],
  jidlo: ["/assets/covers/food-4.webp", "/assets/covers/food-2.webp", "/assets/covers/food-3.webp", "/assets/covers/food.webp"],
  spanek: ["/assets/covers/sleep.webp", "/assets/covers/calm.webp", "/assets/covers/calm-2.webp"],
  pohyb: ["/assets/covers/movement.webp", "/assets/covers/movement-2.webp"],
  starnuti: ["/assets/covers/seniors.webp", "/assets/covers/calm.webp"],
  prevence: ["/assets/covers/vitals.webp", "/assets/covers/clinical.webp", "/assets/covers/science.webp"],
  aktuality: ["/assets/covers/science.webp", "/assets/covers/clinical-2.webp", "/assets/covers/clinical-3.webp"],
};

export function coversForRubrika(rubrika) {
  const key = String(rubrika || "aktuality").toLowerCase();
  return RUBRIKA_COVERS[key] || RUBRIKA_COVERS.aktuality;
}
