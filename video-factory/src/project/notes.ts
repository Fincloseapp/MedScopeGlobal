import fs from "node:fs";
import path from "node:path";
import type { CaptionRow } from "../captions";
import { curiositySeedComment, hashtagLine, stripLinks, type CaptionSource } from "../schedule/copy";
import type { BrandConfig } from "../types";

export function formatVideoNotes(source: CaptionSource, fallbackCaption = ""): string {
  const fromHook = stripLinks(source.hook, source.domain).trim();
  const fromFallback = stripLinks(fallbackCaption, source.domain).trim();
  const caption = fromHook || fromFallback || "Watch until the end.";
  const tags = hashtagLine(source.hashtags);
  const pinned = curiositySeedComment(source);
  return `Caption\n${caption}\n\nHashtags\n${tags}\n\nPinned first comment\n${pinned}\n`;
}

export function formatOverview(brand: BrandConfig, entries: Array<{ file: string; text: string }>): string {
  const blocks = entries.map((entry) => `${entry.file}\n${entry.text.trimEnd()}`);
  return `${brand.name}\n${brand.domain}\n\n${blocks.join("\n\n")}\n`;
}

function sourceFromRow(brand: BrandConfig, row: CaptionRow): CaptionSource {
  return {
    hook: row.hook ?? "",
    tension: row.tension ?? "",
    payoff: row.payoff ?? "",
    hashtags: row.hashtags,
    firstComment: row.firstComment,
    domain: brand.domain,
    lang: row.lang,
  };
}

export function writeProjectNotes(dir: string, brand: BrandConfig, rows: CaptionRow[]): void {
  fs.mkdirSync(dir, { recursive: true });
  const entries = rows.map((row) => {
    const text = formatVideoNotes(sourceFromRow(brand, row), row.caption);
    const txtName = row.file.replace(/\.mp4$/i, ".txt");
    fs.writeFileSync(path.join(dir, txtName), text);
    return { file: row.file, text };
  });
  fs.writeFileSync(path.join(dir, "PREHLAD-TEXTU.txt"), formatOverview(brand, entries));
}
