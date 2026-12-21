import assert from "node:assert/strict";
import {
  OUTREACH_DOMAIN,
  SENDER_EMAIL,
  VLV_FROM,
  VLV_LOGO_URL,
  VLV_REPLY_TO,
  VLV_SIGNATURE,
  assertFollowupCopy,
  assertInquiryCopy,
  assertPresendInquiry,
  assertPlainEmail,
  inSendWindow,
  inImmediateSendWindow,
  inQueuedSendWindow,
  inFollowupCronWindow,
  nextAutoSendPhrase,
  radarSendSentence,
  czechCount,
  businessDaysBetween,
  followupDraft,
  replyDraft,
  derivePipeline,
  sanitizeEmail,
  inquiryDraft,
  inquiryTemplateKey,
  inquiryWordCount,
  INQUIRY_TEMPLATES,
  offerDraft,
  parseFromHeader,
  socialDraftsForArticle,
  socialDraftsForProject,
  burnorwishSeedDrafts,
  BURNORWISH_SITE,
  spokenOrg,
  valueDraft,
  warmupCap,
} from "./src/policy.mjs";
import { mapAresSubject, normalizeIco, suggestSegment } from "./src/ares.mjs";
import { videoScenarioText, burnorwishVideoScenarioText, parseNetworks, queueScenario, defaultMetricoolBlogId, nextBurnChip, strongestProtocol, videoFactoryHelp, parseMagazineRss, BURN_TOPIC_CHIPS, BURN_TOPIC_PLACEHOLDER, VLV_TOPIC_PLACEHOLDER } from "./src/video.mjs";
import { extractPlainText, isWatchedMailbox, mailboxOf } from "./src/inbound.mjs";

assert.equal(OUTREACH_DOMAIN, "redakce.vialongevita.com");
assert.equal(SENDER_EMAIL, "klara.dvorakova@redakce.vialongevita.com");
const from = parseFromHeader(VLV_FROM);
assert.equal(from.email, "klara.dvorakova@redakce.vialongevita.com");
assert.equal(from.name, "Klára Dvořáková");
assert.equal(parseFromHeader(VLV_REPLY_TO).email, "klara.dvorakova@redakce.vialongevita.com");
assert.equal(VLV_REPLY_TO, SENDER_EMAIL);
const brokenHost = ["https", "://vialongevita.com"].join("");
assert.equal(sanitizeEmail(`redakce@${brokenHost}`), "redakce@vialongevita.com");
assert.equal(sanitizeEmail("redakce @ vialongevita.com"), "redakce@vialongevita.com");
assert.equal(parseFromHeader(`Redakce <redakce@${brokenHost}>`).email, "redakce@vialongevita.com");
assert.throws(() => sanitizeEmail("neni-email"));
assert.equal(spokenOrg("ZEG Medical s.r.o."), "ZEG Medical");
assert.equal(spokenOrg("Škoda Auto a.s."), "Škoda Auto");

const winterSend = new Date("2026-12-21T09:00:00Z");
assert.equal(inSendWindow(winterSend), true);
assert.equal(inImmediateSendWindow(winterSend), true);
const winterMorning = new Date("2026-12-21T07:10:00Z");
assert.equal(inImmediateSendWindow(winterMorning), true);
assert.equal(inQueuedSendWindow(winterMorning), false);
const winterEarly = new Date("2026-12-21T06:50:00Z");
assert.equal(inSendWindow(winterEarly), false);
assert.equal(inImmediateSendWindow(winterEarly), false);
const friday = new Date("2026-12-18T09:00:00Z");
assert.equal(inSendWindow(friday), true);
const saturday = new Date("2026-12-19T09:00:00Z");
assert.equal(inSendWindow(saturday), false);
assert.equal(inImmediateSendWindow(saturday), false);
const fridayAfternoon = new Date("2026-12-18T15:00:00Z");
assert.equal(inImmediateSendWindow(fridayAfternoon), true);
const fridayEvening = new Date("2026-12-18T16:00:00Z");
assert.equal(inImmediateSendWindow(fridayEvening), false);
assert.equal(inFollowupCronWindow(new Date("2026-12-21T07:15:00Z")), true);
assert.equal(inFollowupCronWindow(new Date("2026-12-21T07:00:00Z")), false);
assert.equal(businessDaysBetween("2026-12-14T10:00:00Z", new Date("2026-12-21T10:00:00Z")), 5);
assert.equal(nextAutoSendPhrase(new Date("2026-12-21T22:07:00Z")), "Zítra v 8:30");
assert.equal(
  radarSendSentence(new Date("2026-12-21T22:07:00Z"), ["ZEG Medical s.r.o."]),
  "Zítra v 8:30 automaticky odejde 1 schválený e-mail (ZEG Medical)."
);
assert.equal(nextAutoSendPhrase(new Date("2026-12-22T06:00:00Z")), "Dnes v 8:30");
assert.equal(nextAutoSendPhrase(new Date("2026-12-22T08:00:00Z")), "Dnes do 16:30");
assert.equal(nextAutoSendPhrase(new Date("2026-12-18T16:00:00Z")), "V pondělí v 8:30");
assert.equal(nextAutoSendPhrase(new Date("2026-12-19T10:00:00Z")), "V pondělí v 8:30");
assert.equal(czechCount(1, "koncept", "koncepty", "konceptů"), "1 koncept");
assert.equal(czechCount(3, "koncept", "koncepty", "konceptů"), "3 koncepty");
assert.equal(czechCount(11, "koncept", "koncepty", "konceptů"), "11 konceptů");

assert.equal(warmupCap("2026-12-18", new Date("2026-12-20T10:00:00Z"), 25), 6);
assert.equal(warmupCap("2026-12-18", new Date("2026-12-28T10:00:00Z"), 25), 12);
assert.equal(warmupCap("2026-12-18", new Date("2027-01-05T10:00:00Z"), 25), 18);
assert.equal(warmupCap("2026-12-18", new Date("2027-01-20T10:00:00Z"), 25), 25);
assert.equal(warmupCap("2026-12-18", new Date("2027-01-20T10:00:00Z"), 8), 8);
assert.equal(warmupCap("2026-12-30", new Date("2026-12-18T10:00:00Z"), 25), 0);

function assertFirstEmail(draft) {
  assert.equal(draft.step, 1);
  assert.equal(draft.body_html, null);
  assert.doesNotThrow(() => assertInquiryCopy(draft.body_text));
  assert.equal(draft.body_text.includes(VLV_SIGNATURE), true);
  assert.match(draft.body_text, /S přáním klidného dne/);
  assert.match(draft.body_text, /v odborně-edukačním magazínu ViaLongeVita/);
  assert.doesNotMatch(draft.body_text, /https?:\/\//);
  assert.match(draft.body_text, /klara\.dvorakova@redakce\.vialongevita\.com/);
  assert.doesNotMatch(draft.body_text, /Jmenuji se Klára Dvořáková|píšu z redakce/);
  assert.doesNotMatch(draft.body_text, /Zařadili jsme vás do užšího výběru|První dopis neobsahuje ceny/);
  assert.doesNotMatch(draft.body_text, /které může přijmout krátké představení spolupráce|řeší edukaci a prevenci/);
  assert.doesNotMatch(draft.body_text, /večer sahá po tom, co má po ruce|ViaLongeVita k tomu píše/);
  assert.doesNotMatch(draft.body_text, /krátký čas|v zařízení|texty drží/);
  assert.doesNotMatch(draft.body_text, /s\.r\.o\.|a\.s\./);
  assert.doesNotMatch(draft.body_text, /MedScopeGlobal|medscopeglobal|Třešňová|Orlová|IČO|Al Synaptica/);
  assert.doesNotThrow(() => assertPresendInquiry(draft.body_text));
  assert.doesNotMatch(draft.body_text, /Kč|ceník|PSČ|\b\d{3} \d{2}\b|pojistovna|firma_hr/);
  assert.doesNotMatch(draft.body_text, /MUDr|Ph\.D/);
}

const clinic = inquiryDraft({ organization: "Canadian Medical", segment: "klinika" });
assertFirstEmail(clinic);
assert.equal(inquiryTemplateKey({ organization: "Canadian Medical", segment: "klinika" }), "klinika_lazne");
assert.equal(clinic.body_text.startsWith(INQUIRY_TEMPLATES.klinika_lazne), true);
assert.match(clinic.body_text, /pacientské protokoly/);
assert.match(clinic.body_text, /ověřenými ambulancemi primární prevence/);
assert.doesNotMatch(clinic.body_text, /Canadian Medical/);

const spa = inquiryDraft({ organization: "Lázně Luhačovice", segment: "lazne" });
assertFirstEmail(spa);
assert.equal(inquiryTemplateKey({ organization: "Lázně Luhačovice", segment: "lazne" }), "lazne_wellness");
assert.equal(spa.body_text.startsWith(INQUIRY_TEMPLATES.lazne_wellness), true);
assert.match(spa.body_text, /lázeňská a klinická pracoviště/);

const longevity = inquiryDraft({ organization: "Longevity Clinic Praha", segment: "klinika_lazne" });
assertFirstEmail(longevity);
assert.equal(longevity.body_text.startsWith(INQUIRY_TEMPLATES.lazne_wellness), true);

const company = inquiryDraft({ organization: "Škoda Auto a.s.", segment: "zamestnavatel" });
assertFirstEmail(company);
assert.equal(company.body_text.startsWith(INQUIRY_TEMPLATES.firma_hr), true);
assert.match(company.body_text, /Štíhlý talíř/);
assert.match(company.body_text, /14denního pilotu/);
assert.match(company.subject, /Škoda Auto$/);
assert.doesNotMatch(company.body_text, /Škoda Auto/);

const office = inquiryDraft({ organization: "VZP", segment: "pojistovna" });
assertFirstEmail(office);
assert.equal(office.body_text.startsWith(INQUIRY_TEMPLATES.instituce), true);
assert.match(office.body_text, /prevenci pádů u seniorů 65\+/);
assert.doesNotMatch(office.body_text, /VZP/);

const cityOffice = inquiryDraft({ organization: "Statutární město Ostrava", segment: "instituce" });
assertFirstEmail(cityOffice);
assert.equal(cityOffice.body_text.startsWith(INQUIRY_TEMPLATES.instituce), true);

const stripped = inquiryDraft({ organization: "ZEG Medical s.r.o.", segment: "klinika_lazne" });
assertFirstEmail(stripped);
assert.equal(stripped.body_text.startsWith(INQUIRY_TEMPLATES.klinika_lazne), true);
assert.doesNotMatch(stripped.body_text, /ZEG Medical|s\.r\.o/);

const second = valueDraft({ organization: "Škoda Auto", segment: "firma_hr" });
assert.equal(second.step, 2);
assert.match(second.body_text, /bezplatný 14denní pilot Štíhlý talíř pro malý tým vedení/);
assert.match(second.body_html, new RegExp(VLV_LOGO_URL.replace(/\./g, "\\.")));
assert.match(second.body_html, /href="https:\/\/vialongevita.com"/);
assert.doesNotThrow(() => assertFollowupCopy(second.body_text, second.body_html));
assert.throws(() => assertInquiryCopy(second.body_text));
const clinicValue = valueDraft({ organization: "Lázně Luhačovice", segment: "lazne" });
assert.match(clinicValue.body_text, /pacientské protokoly podle WHO a NZIP/);
const officeValue = valueDraft({ organization: "VZP", segment: "pojistovna" });
assert.match(officeValue.body_text, /prevenci pádů u seniorů od 65 let/);

const third = offerDraft({ organization: "VZP", positive_reply_at: "2026-12-20" }, []);
assert.equal(third.step, 3);
assert.match(third.body_text, /Základní spolupráce/);
assert.match(third.body_text, /Exkluzivní garant rubriky \/ Firemní licence PRO — doporučená/);
assert.match(third.body_text, /Generální partner ekosystému/);
assert.match(third.body_text, /jeden partner na jednu rubriku/);
assert.match(third.body_html, /logo-email\.png/);
assert.throws(() => assertInquiryCopy(third.body_text));

const nudge = followupDraft({ organization: "VZP", segment: "pojistovna" }, 1);
assert.equal(nudge.step, 4);
assert.match(nudge.body_text, /Krátká připomínka|ozývám se krátce/);
assert.match(nudge.body_text, /Klára Dvořáková/);
assert.doesNotMatch(nudge.body_text, /https?:\/\//);
const reply = replyDraft({ organization: "VZP" }, "Děkujeme, pošlete podklady.");
assert.match(reply.body_html, /logo-email\.png/);
assert.equal(derivePipeline({ status: "new" }, [{ status: "draft" }], []), "ke_schvaleni");
assert.equal(derivePipeline({ status: "new" }, [{ status: "approved" }], []), "ve_fronte");
assert.equal(derivePipeline({ status: "new" }, [{ status: "sent" }], []), "odeslano");
assert.equal(derivePipeline({ status: "replied" }, [{ status: "sent" }], [{ id: "r1" }]), "odpovedeli");

const social = socialDraftsForArticle({ title: "Večerní pojistka", slug: "vecerni-pojistka" });
assert.deepEqual(social.map((row) => row.kind), ["tiktok", "linkedin", "newsletter"]);
assert.match(social[0].body_text, /30 sekund/);
assert.match(social[2].body_text, /49 Kč/);
assert.doesNotMatch(social[2].body_text, /https:\/\//);

const burnSeeds = burnorwishSeedDrafts();
assert.equal(burnSeeds.length, 6);
assert.equal(burnSeeds.filter((row) => row.group === "pain").length, 3);
assert.equal(burnSeeds.filter((row) => row.group === "wish").length, 3);
assert.deepEqual(burnSeeds.map((row) => row.kind), ["video", "tiktok", "reels", "shorts", "pinterest", "x"]);
for (const row of burnSeeds) {
  assert.match(row.body_text, /burnorwish\.com/);
  assert.doesNotMatch(row.body_text, /https?:\/\//);
}
assert.match(burnSeeds[0].body_text, /0–2s|Space A|zero-trace|Tree-Nation/i);
assert.match(burnSeeds[3].body_text, /RAS|Space B|21-day|seed/i);
const generated = socialDraftsForProject("burnorwish", { slug: "night-loop", title: "Night loop" });
assert.equal(generated.length, 6);
assert.equal(generated.filter((row) => row.group === "pain").length, 3);
assert.equal(generated.filter((row) => row.group === "wish").length, 3);
assert.equal(BURNORWISH_SITE, "burnorwish.com");
const burnVideo = burnorwishVideoScenarioText({ topic: "secret", article_slug: "pain-secret", project_id: "burnorwish" });
assert.match(burnVideo, /burnorwish\.com/);
assert.match(videoScenarioText({ topic: "secret", article_slug: "pain-secret", project_id: "burnorwish" }), /Space A|Space B/);
assert.deepEqual(parseNetworks(["tiktok", "x", "nope"]), ["tiktok", "x"]);
assert.equal(nextBurnChip("").topic, BURN_TOPIC_CHIPS[0].topic);
assert.equal(nextBurnChip("3 a.m. overthinking & breakup pain").kind, "wish");
assert.equal(nextBurnChip("21-day RAS lock to attract what you want").kind, "pain");
assert.match(burnorwishVideoScenarioText({ topic: "3 a.m. overthinking", kind: "pain" }), /Space A/);
assert.match(burnorwishVideoScenarioText({ topic: "21-day RAS lock", kind: "wish" }), /Space B/);
assert.match(videoFactoryHelp("burnorwish"), /angličtina \(EN\)/);
assert.match(videoFactoryHelp("vialongevita"), /čeština \(CZ\)/);
assert.match(BURN_TOPIC_PLACEHOLDER, /21-day RAS wish ritual \(EN\)/);
assert.match(VLV_TOPIC_PLACEHOLDER, /Večerní chutě po 40\. roce/);
const magazine = parseMagazineRss(`<rss><channel><item><title>Starší protokol</title><link>https://vialongevita.com/cs/article/a-prot-old</link><pubDate>Sun, 01 Nov 2026 00:00:00 GMT</pubDate></item><item><title>Nový protokol</title><link>https://vialongevita.com/cs/article/vlv-prot-new</link><pubDate>Mon, 21 Dec 2026 07:07:52 GMT</pubDate></item></channel></rss>`);
assert.equal(magazine[0].slug, "vlv-prot-new");
assert.equal(strongestProtocol([
  { title: "Nový protokol", url: "https://vialongevita.com/cs/article/vlv-prot-new", slug: "vlv-prot-new", publishedAt: "2026-12-21T07:07:52.000Z", mentions: 1 },
  { title: "Starší protokol", url: "https://vialongevita.com/cs/article/a-prot-old", slug: "a-prot-old", publishedAt: "2026-11-01T00:00:00.000Z", mentions: 9 },
  { title: "Běžný článek", url: "https://vialongevita.com/cs/article/plain", slug: "plain", publishedAt: "2026-12-22T00:00:00.000Z", mentions: 20 },
]).slug, "a-prot-old");
assert.equal(defaultMetricoolBlogId("burnorwish"), "burnorwish");
assert.equal(queueScenario({ id: "1", project_id: "vialongevita", status: "approved", networks_json: "[\"reels\",\"shorts\"]", scenario_text: "x" }).networks.join(","), "reels,shorts");

assert.equal(normalizeIco("6947"), "00006947");
assert.equal(suggestSegment({ obchodniJmeno: "VZP", pravniForma: "325" }), "pojistovna");
assert.equal(suggestSegment({ obchodniJmeno: "Lázně Luhačovice" }), "lazne_wellness");
assert.equal(suggestSegment({ obchodniJmeno: "Canadian Medical" }), "klinika_lazne");
assert.equal(suggestSegment({ obchodniJmeno: "Ministerstvo financí", pravniForma: "325", czNace: ["84110"] }), "stat_kraj_mesto");
assert.equal(suggestSegment({ obchodniJmeno: "Škoda Auto", pravniForma: "121" }), "firma_hr");
const mapped = mapAresSubject({
  ico: "00006947",
  obchodniJmeno: "Ministerstvo financí",
  pravniForma: "325",
  sidlo: { textovaAdresa: "Letenská 525/15, 11800 Praha 1" },
  czNace: ["84110"],
});
assert.equal(mapped.segment, "stat_kraj_mesto");
assert.match(mapped.pravniForma, /Organizační složka státu/);
const video = videoScenarioText({ topic: "Spánek po směně", style: "mytus_fakt", length_s: 15, platform: "reels" });
assert.match(video, /Reels/);
assert.match(video, /15 s/);
assert.doesNotMatch(video, /MedScopeGlobal|medscopeglobal/);

assert.equal(mailboxOf("Klára <klara.dvorakova@redakce.vialongevita.com>"), "klara.dvorakova@redakce.vialongevita.com");
assert.equal(isWatchedMailbox("klara.dvorakova@redakce.vialongevita.com"), true);
assert.equal(isWatchedMailbox("info@vialongevita.com"), true);
assert.equal(isWatchedMailbox("social@vialongevita.com"), false);
assert.match(extractPlainText("From: a@b.c\n\nDobrý den, děkujeme."), /Dobrý den/);
assert.match(
  extractPlainText("Content-Type: text/plain; charset=utf-8\n\nDobr=C3=BD den, odpov=C3=ADd=C3=A1me."),
  /Dobrý den, odpovídáme/,
);
assert.throws(() => assertPresendInquiry("Dobrý den,\n\nTřešňová 1\n\n" + "slovo ".repeat(120)));
assert.throws(() => assertPresendInquiry(`${INQUIRY_TEMPLATES.klinika_lazne}\n\nkrátký čas\n\n${VLV_SIGNATURE}`));
assert.throws(() => assertPresendInquiry(`${INQUIRY_TEMPLATES.klinika_lazne}\n\nv zařízení\n\n${VLV_SIGNATURE}`));
assert.throws(() => assertPresendInquiry(`${INQUIRY_TEMPLATES.klinika_lazne}\n\ntexty drží\n\n${VLV_SIGNATURE}`));
assert.throws(() => assertPresendInquiry(`${INQUIRY_TEMPLATES.klinika_lazne}\n\nhttps://vialongevita.com\n\n${VLV_SIGNATURE}`));
assert.ok(inquiryWordCount(`${INQUIRY_TEMPLATES.instituce}\n\n${VLV_SIGNATURE}`) > 0);

console.log("growth policy ok");
