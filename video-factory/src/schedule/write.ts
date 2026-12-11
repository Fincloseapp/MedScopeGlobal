import fs from "node:fs";
import path from "node:path";
import { csvEscape } from "../captions";
import { threadsForVideo, type CommentThread } from "../comments/threads";
import type { BrandConfig } from "../types";
import { containsLink, curiositySeedComment, platformCaptions, type PlatformCaptions } from "./copy";
import { publishSlot, type PublishSlot } from "./time";

export type ScheduleVideo = {
  file: string;
  videoPath: string;
  hook: string;
  tension: string;
  payoff: string;
  firstComment: string;
  hashtags: string[];
};

export type ScheduledPost = {
  file: string;
  videoPath: string;
  publishAt: string;
  date: string;
  time: string;
  timezone: string;
  captions: PlatformCaptions;
  curiositySeedComment: string;
  threads: CommentThread[];
};

export type MakePayload = {
  brand: string;
  domain: string;
  timezone: "Europe/Prague";
  linkPolicy: string;
  slots: ["14:00", "19:00", "01:00"];
  posts: ScheduledPost[];
};

const LINK_POLICY = "No links in captions. Domain belongs in the bio or the pinned Curiosity Seed Comment.";

const PLATFORMS: Array<{ id: keyof PlatformCaptions; label: string }> = [
  { id: "tiktok", label: "TikTok" },
  { id: "igReels", label: "IG Reels" },
  { id: "ytShorts", label: "YT Shorts" },
  { id: "pinterest", label: "Pinterest" },
];

function payloadPath(dir: string): string {
  return path.join(dir, "make-payload.json");
}

function readPayload(dir: string): MakePayload | null {
  const file = payloadPath(dir);
  if (!fs.existsSync(file)) return null;
  const parsed: unknown = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!parsed || typeof parsed !== "object" || !Array.isArray((parsed as { posts?: unknown }).posts)) return null;
  return parsed as MakePayload;
}

export function scheduleVideo(brand: BrandConfig, video: ScheduleVideo, slot: PublishSlot): ScheduledPost {
  const captions = platformCaptions({
    hook: video.hook,
    tension: video.tension,
    payoff: video.payoff,
    hashtags: video.hashtags,
    firstComment: video.firstComment,
    domain: brand.domain,
  });
  for (const caption of Object.values(captions)) {
    if (containsLink(caption, brand.domain)) {
      throw new Error(`Platform caption for ${video.file} still contains a link`);
    }
  }
  return {
    file: video.file,
    videoPath: video.videoPath,
    publishAt: slot.publishAt,
    date: slot.date,
    time: slot.time,
    timezone: slot.timezone,
    captions,
    curiositySeedComment: curiositySeedComment({
      hook: video.hook,
      tension: video.tension,
      payoff: video.payoff,
      hashtags: video.hashtags,
      firstComment: video.firstComment,
      domain: brand.domain,
    }),
    threads: threadsForVideo(brand, video),
  };
}

export function metricoolCsv(posts: ScheduledPost[], brandId: string): string {
  const header = [
    "date",
    "time",
    "timezone",
    "platform",
    "caption",
    "video_path",
    "curiosity_seed_comment",
    "brand",
    "file",
    "publish_at",
  ];
  const lines = [header.join(",")];
  for (const post of posts) {
    for (const platform of PLATFORMS) {
      lines.push(
        [
          post.date,
          post.time,
          post.timezone,
          platform.label,
          post.captions[platform.id],
          post.videoPath,
          post.curiositySeedComment,
          brandId,
          post.file,
          post.publishAt,
        ]
          .map((value) => csvEscape(value))
          .join(","),
      );
    }
  }
  return `${lines.join("\n")}\n`;
}

export function commentsBank(brand: BrandConfig, posts: ScheduledPost[]): string {
  return `${JSON.stringify(
    {
      brand: brand.id,
      domain: brand.domain,
      videos: posts.map((post) => ({
        file: post.file,
        videoPath: post.videoPath,
        threads: post.threads,
      })),
    },
    null,
    2,
  )}\n`;
}

export function writeScheduleFiles(
  dir: string,
  brand: BrandConfig,
  videos: ScheduleVideo[],
  startDay: string,
  options?: { replace?: boolean },
): MakePayload {
  fs.mkdirSync(dir, { recursive: true });
  const existing = options?.replace ? null : readPayload(dir);
  const kept = (existing?.posts ?? []).filter((post) => !videos.some((video) => video.file === post.file));
  const fresh = videos.map((video, index) => scheduleVideo(brand, video, publishSlot(startDay, kept.length + index)));
  const posts = [...kept, ...fresh];
  const payload: MakePayload = {
    brand: brand.id,
    domain: brand.domain,
    timezone: "Europe/Prague",
    linkPolicy: LINK_POLICY,
    slots: ["14:00", "19:00", "01:00"],
    posts,
  };
  fs.writeFileSync(payloadPath(dir), `${JSON.stringify(payload, null, 2)}\n`);
  fs.writeFileSync(path.join(dir, "metricool-bulk.csv"), metricoolCsv(posts, brand.id));
  fs.writeFileSync(path.join(dir, "comments-bank.json"), commentsBank(brand, posts));
  return payload;
}
