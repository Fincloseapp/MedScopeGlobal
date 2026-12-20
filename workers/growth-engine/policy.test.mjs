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

const from = parseFromHeader(VLV_FROM);
assert.equal(from.email, "redakce@vialongevita.com");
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

const first = inquiryDraft({ organization: "VZP", role_target: "prevence" });
assert.equal(first.step, 1);
assert.doesNotThrow(() => assertInquiryCopy(first.body_text));
assert.doesNotThrow(() => assertInquiryCopy(first.subject));
assert.match(first.body_text, /14denní pilot pro 20 manažerů/);
assert.doesNotMatch(first.body_text, /https:\/\//);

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

console.log("growth policy ok");
