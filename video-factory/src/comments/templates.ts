import type { CommentCategory } from "./categories";

export const REPLY_LIMIT = 220;

const SKEPTIC = [
  "The doubt is fair. The part that answers it never fits in the caption. {domain}",
  "Fair to question it. The proof is the step after the video, not the caption. {domain}",
  "Skepticism is welcome. The missing piece is waiting on {domain}",
  "You are right to pause. The caption is the door. The room is {domain}",
  "If it feels too clean, look at the step left off the video. {domain}",
  "Doubt first, then check the source. That is the whole instruction. {domain}",
  "A caption cannot earn trust. The next page can. {domain}",
  "Hold the skepticism. Spend it on the full step. {domain}",
  "You do not have to believe the video. Read the part it pointed at. {domain}",
  "Question it. Then open the only place the answer sits. {domain}",
  "The clip is the hook. The receipt is on {domain}",
  "Still unsure is a good place to start. Continue at {domain}",
];

const IN_PAIN = [
  "That weight is real. A caption cannot carry it. The next honest step is {domain}",
  "I hear how heavy this feels. The quiet part is not in the video. {domain}",
  "You do not have to perform being fine. The gentler step is on {domain}",
  "Heartbreak does not resolve in fourteen seconds. The rest is on {domain}",
  "It makes sense that this stung. Stay with the feeling, then read {domain}",
  "Being tired of hurting is enough of a reason. The next step is {domain}",
  "Nothing here asks you to rush the pain. When you want the rest: {domain}",
  "You are allowed to feel this. The part that helps is off the caption. {domain}",
  "Lonely and loud at the same time is a real place. Continue at {domain}",
  "The video can name the ache. It cannot finish it. Start at {domain}",
  "Grief does not need a hotter take. It needs the next small step. {domain}",
  "I am glad you said it out loud. The follow-through lives on {domain}",
];

const SEEKING_WEALTH = [
  "Wanting a different result is fair. The shortcut voice is the trap. The step is {domain}",
  "Success talk is cheap. The unglamorous step is the one on {domain}",
  "Chasing the outcome is human. The method they skipped is on {domain}",
  "Money stress is real. The caption will not fix a paycheck. Start at {domain}",
  "Ambition does not have to be a performance. The plan is on {domain}",
  "If you want the result, skip the flex and read the step. {domain}",
  "A better year is a long game. The video is only the doorway. {domain}",
  "Hunger for a different result makes sense. The practical part is {domain}",
  "Do not buy the fantasy in the comments. The actual step is {domain}",
  "A richer life is not a secret code. It is the page at {domain}",
  "Wanting more is allowed. The work they did not film is on {domain}",
  "The outcome is the bait. The sequence is on {domain}",
];

const ASKING_FOR_LINK = [
  "The link stays out of the caption on purpose. It is on {domain}",
  "Asking for the link is the right instinct. Use {domain}",
  "No link in the caption, by design. The step is {domain}",
  "Here is the door they would not put on the video. {domain}",
  "The bio and this reply are the only map. Go to {domain}",
  "You will not find a URL in the caption. It lives at {domain}",
  "Saved you the hunt. The paid step starts at {domain}",
  "The clip cannot hold the link. This can: {domain}",
  "The caption stays clean. The destination is {domain}",
  "If you came for the link, this is it. {domain}",
  "Pinned on purpose: leave the caption and open {domain}",
  "The paid step is not in the video. It starts at {domain}",
];

export const REPLY_TEMPLATES: Record<CommentCategory, readonly string[]> = {
  Skeptic: SKEPTIC,
  "In Pain / Heartbroken": IN_PAIN,
  "Seeking Wealth/Success": SEEKING_WEALTH,
  "Asking for Link": ASKING_FOR_LINK,
};

export function templateCount(): number {
  return Object.values(REPLY_TEMPLATES).reduce((sum, list) => sum + list.length, 0);
}

export function hashText(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 33 + value.charCodeAt(index)) >>> 0;
  }
  return hash;
}

export function fitReply(text: string, domain: string, limit = REPLY_LIMIT): string {
  const suffix = domain.trim();
  const without = text
    .replace(new RegExp(suffix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "ig"), " ")
    .replace(/\s+/g, " ")
    .trim();
  const tail = ` ${suffix}`;
  const room = Math.max(0, limit - tail.length);
  let body = without;
  if (body.length > room) {
    body = body.slice(0, room).trimEnd();
    const space = body.lastIndexOf(" ");
    if (space > 24) body = body.slice(0, space);
  }
  const reply = `${body}${tail}`.trim();
  return reply.length <= limit ? reply : reply.slice(0, limit).trim();
}

export function offlineReply(category: CommentCategory, comment: string, domain: string): string {
  const list = REPLY_TEMPLATES[category];
  const template = list[hashText(`${category}\n${comment}`) % list.length] ?? list[0] ?? "{domain}";
  return fitReply(template.replaceAll("{domain}", domain), domain);
}
