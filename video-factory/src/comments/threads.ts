import { stripLinks } from "../schedule/copy";
import type { BrandConfig } from "../types";
import { hashText } from "./templates";

export type ThreadComment = {
  author: "viewer" | "brand";
  text: string;
};

export type CommentThread = {
  variation: "skeptical-convert" | "emotional-breakthrough" | "brand-official";
  label: "Skeptical convert" | "Emotional breakthrough" | "Brand official reply";
  comments: ThreadComment[];
};

export type VideoThreadSource = {
  file: string;
  hook: string;
  tension: string;
  payoff: string;
};

function clip(text: string, domain: string, max: number): string {
  const clean = stripLinks(text, domain).replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max).trimEnd();
  const space = cut.lastIndexOf(" ");
  return (space > 20 ? cut.slice(0, space) : cut).trim();
}

function pick<T>(items: readonly T[], seed: string): T {
  return items[hashText(seed) % items.length] ?? items[0] as T;
}

export function threadsForVideo(brand: BrandConfig, video: VideoThreadSource): CommentThread[] {
  const hook = clip(video.hook, brand.domain, 90);
  const payoff = clip(video.payoff, brand.domain, 80);
  const domain = brand.domain;
  const skepticalOpen = pick(
    [
      `Ok but this feels staged. "${hook}"`,
      `I almost scrolled. Then I replayed it. "${hook}"`,
      `Not buying the vibe yet. "${hook}"`,
      `This looks too neat to be real. "${hook}"`,
    ],
    `${video.file}:skeptic:1`,
  );
  const skepticalTurn = pick(
    [
      "Watched it again. The ending is the part that got me.",
      "I came in rolling my eyes. I am not rolling them now.",
      "Fine. The second half changed my mind.",
      "I wanted to debunk it and I stayed for the last line.",
    ],
    `${video.file}:skeptic:2`,
  );
  const emotionalOpen = pick(
    [
      `This hit harder than I wanted. "${hook}"`,
      `I did not expect to feel seen by a fourteen second clip.`,
      `I have been carrying this quietly. "${hook}"`,
      `That line landed in a sore place.`,
    ],
    `${video.file}:emotion:1`,
  );
  const emotionalTurn = pick(
    [
      "I feel a little lighter and I do not know why yet.",
      "Something unclenched. I want the rest of it.",
      "I am not fixed. I am less alone in it.",
      payoff ? `The line that stayed: "${payoff}"` : "I am going to sit with this for a minute.",
    ],
    `${video.file}:emotion:2`,
  );
  const official = pick(
    [
      `${hook} The direct step is on ${domain}.`,
      `If the video did its job, the next step is ${domain}.`,
      `Caption stays clean on purpose. The CTA is ${domain}.`,
      `${brand.name}: the full step, not another teaser, is on ${domain}.`,
    ],
    `${video.file}:official`,
  );

  return [
    {
      variation: "skeptical-convert",
      label: "Skeptical convert",
      comments: [
        { author: "viewer", text: skepticalOpen },
        { author: "viewer", text: skepticalTurn },
        { author: "brand", text: `The doubt is the right first reaction. What the caption leaves out is on ${domain}.` },
      ],
    },
    {
      variation: "emotional-breakthrough",
      label: "Emotional breakthrough",
      comments: [
        { author: "viewer", text: emotionalOpen },
        { author: "viewer", text: emotionalTurn },
        { author: "brand", text: `That feeling is allowed. The next honest step is not in the caption. It is on ${domain}.` },
      ],
    },
    {
      variation: "brand-official",
      label: "Brand official reply",
      comments: [
        { author: "brand", text: official },
        { author: "brand", text: `Direct CTA: open ${domain}. The paid step starts there, not in this thread.` },
      ],
    },
  ];
}
