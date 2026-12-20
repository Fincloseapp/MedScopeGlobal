import assert from "node:assert/strict";
import {
  VLV_FROM,
  VLV_REPLY_TO,
  assertInquiryCopy,
  assertPlainEmail,
  inSendWindow,
  inquiryDraft,
  offerDraft,
  parseFromHeader,
  socialDraftsForArticle,
  warmupCap,
} from "./src/policy.mjs";
import { mapAresSubject, normalizeIco, suggestSegment } from "./src/ares.mjs";
import { videoScenarioText } from "./src/video.mjs";

const from = parseFromHeader(VLV_FROM);
assert.equal(from.email, "info@vialongevita.com");
assert.equal(from.name, "Klára Dvořáková");
assert.equal(assertPlainEmail(VLV_REPLY_TO), "info@vialongevita.com");
const brokenHost = ["https", "://vialongevita.com"].join("");
assert.throws(() => parseFromHeader(`Redakce <redakce@${brokenHost}>`));
assert.throws(() => assertPlainEmail(`redakce@${brokenHost}`));

const winterSend = new Date("2026-12-21T09:00:00Z");
assert.equal(inSendWindow(winterSend), true);
const winterEarly = new Date("2026-12-21T07:00:00Z");
assert.equal(inSendWindow(winterEarly), false);
const friday = new Date("2026-12-18T09:00:00Z");
assert.equal(inSendWindow(friday), false);

assert.equal(warmupCap("2026-12-18", new Date("2026-12-20T10:00:00Z"), 25), 5);
assert.equal(warmupCap("2026-12-18", new Date("2026-12-28T10:00:00Z"), 25), 10);
assert.equal(warmupCap("2026-12-18", new Date("2027-01-05T10:00:00Z"), 25), 15);
assert.equal(warmupCap("2026-12-18", new Date("2027-01-20T10:00:00Z"), 25), 25);
assert.equal(warmupCap("2026-12-18", new Date("2027-01-20T10:00:00Z"), 8), 8);
assert.equal(warmupCap("2026-12-30", new Date("2026-12-18T10:00:00Z"), 25), 0);

const first = inquiryDraft({ organization: "VZP", role_target: "prevence", segment: "pojistovna" });
assert.equal(first.step, 1);
assert.doesNotThrow(() => assertInquiryCopy(first.body_text));
assert.doesNotThrow(() => assertInquiryCopy(first.subject));
assert.match(first.body_text, /WHO, EFSA a českého NZIP/);
assert.match(first.body_text, /podpora zdravotní gramotnosti a prevence pro obyvatele v roce 2027/);
assert.match(first.body_text, /Mohu Vás požádat o nasměrování na správnou osobu nebo oddělení/);
assert.match(first.body_text, /Klára Dvořáková\nKoordinátorka redakce · ViaLongeVita.com\ninfo@vialongevita.com/);
assert.doesNotMatch(first.body_text, /https:\/\//);
assert.doesNotMatch(first.body_text, /MedScopeGlobal|medscopeglobal/);
assert.doesNotMatch(first.body_text, /Kč|ceník|PSČ|\b\d{3} \d{2}\b/);
assert.doesNotMatch(first.body_text, /MUDr|Ph\.D|Redakce ViaLongeVita/);
const hr = inquiryDraft({ organization: "Škoda Auto", segment: "firma_hr" });
assert.match(hr.body_text, /podpora zdraví a prevence únavy zaměstnanců v roce 2027/);
const clinic = inquiryDraft({ organization: "Lázně Luhačovice", segment: "klinika_lazne" });
assert.match(clinic.body_text, /edukační přehled a podpora prevence pro pacienty a klienty v roce 2027/);

const second = offerDraft({ organization: "VZP", positive_reply_at: "2026-12-20" }, [
  { name: "Základní partner", anchor: "49 000 Kč / čtvrtletí" },
]);
assert.equal(second.step, 2);
assert.match(second.body_text, /49 000 Kč/);
assert.throws(() => assertInquiryCopy(second.body_text));

const social = socialDraftsForArticle({ title: "Večerní pojistka", slug: "vecerni-pojistka" });
assert.deepEqual(social.map((row) => row.kind), ["tiktok", "linkedin", "newsletter"]);
assert.match(social[0].body_text, /30 sekund/);
assert.match(social[2].body_text, /49 Kč/);
assert.doesNotMatch(social[2].body_text, /https:\/\//);
assert.doesNotMatch(second.body_text, /https:\/\//);

assert.equal(normalizeIco("6947"), "00006947");
assert.equal(suggestSegment({ obchodniJmeno: "VZP", pravniForma: "325" }), "pojistovna");
assert.equal(suggestSegment({ obchodniJmeno: "Lázně Luhačovice" }), "klinika_lazne");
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

console.log("growth policy ok");
