import fs from "node:fs";
import type { CommentAim } from "./types";

export type CaptionRow = {
  file: string;
  caption: string;
  firstComment: string;
  hashtags: string[];
  hook?: string;
  tension?: string;
  payoff?: string;
  aim?: CommentAim;
  lang?: string;
};

const CSV_HEADER = "file,caption,first_comment,hashtags,hook,tension,payoff,aim,lang";

export function knownAim(value: string): CommentAim | undefined {
  const aim = value.trim().toLowerCase();
  return aim === "checkout" || aim === "magazine" ? aim : undefined;
}

export function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function toCsv(rows: CaptionRow[]): string {
  const lines = rows.map((row) =>
    [row.file, row.caption, row.firstComment, row.hashtags.join(" "), row.hook ?? "", row.tension ?? "", row.payoff ?? "", row.aim ?? "", row.lang ?? ""]
      .map((value) => csvEscape(value))
      .join(","),
  );
  return [CSV_HEADER, ...lines].join("\n") + "\n";
}

export function parseCsv(text: string): string[][] {
  const source = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quoted) {
      if (char === "\"") {
        if (source[index + 1] === "\"") {
          cell += "\"";
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += char ?? "";
      }
      continue;
    }
    if (char === "\"") {
      quoted = true;
      continue;
    }
    if (char === ",") {
      row.push(cell);
      cell = "";
      continue;
    }
    if (char === "\n" || char === "\r") {
      if (char === "\r" && source[index + 1] === "\n") index += 1;
      row.push(cell);
      if (row.some((value) => value.length > 0)) rows.push(row);
      row = [];
      cell = "";
      continue;
    }
    cell += char ?? "";
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    if (row.some((value) => value.length > 0)) rows.push(row);
  }
  return rows;
}

function rowsFromCsv(text: string): CaptionRow[] | null {
  const table = parseCsv(text);
  if (table.length === 0) return [];
  const header = table[0]?.map((cell) => cell.trim().toLowerCase()) ?? [];
  const fileIndex = header.indexOf("file");
  const captionIndex = header.indexOf("caption");
  const commentIndex = header.indexOf("first_comment");
  const tagsIndex = header.indexOf("hashtags");
  const hookIndex = header.indexOf("hook");
  const tensionIndex = header.indexOf("tension");
  const payoffIndex = header.indexOf("payoff");
  const aimIndex = header.indexOf("aim");
  const langIndex = header.indexOf("lang");
  if (fileIndex < 0 || captionIndex < 0) return null;
  return table.slice(1).flatMap((row) => {
    const file = row[fileIndex] ?? "";
    if (!file) return [];
    const parsed: CaptionRow = {
      file,
      caption: row[captionIndex] ?? "",
      firstComment: commentIndex >= 0 ? (row[commentIndex] ?? "") : "",
      hashtags: tagsIndex >= 0 ? (row[tagsIndex] ?? "").split(/\s+/).filter(Boolean) : [],
    };
    if (hookIndex >= 0) {
      parsed.hook = row[hookIndex] ?? "";
      parsed.tension = tensionIndex >= 0 ? (row[tensionIndex] ?? "") : "";
      parsed.payoff = payoffIndex >= 0 ? (row[payoffIndex] ?? "") : "";
    }
    const aim = aimIndex >= 0 ? knownAim(row[aimIndex] ?? "") : undefined;
    const lang = langIndex >= 0 ? (row[langIndex] ?? "").trim().toLowerCase() : "";
    if (aim) parsed.aim = aim;
    if (lang) parsed.lang = lang;
    return [parsed];
  });
}

function lastByFile(rows: CaptionRow[]): CaptionRow[] {
  const byFile = new Map<string, CaptionRow>();
  for (const row of rows) byFile.set(row.file, row);
  return [...byFile.values()];
}

export function appendCaptions(filePath: string, rows: CaptionRow[]): void {
  if (rows.length === 0) return;
  const existingText = fs.existsSync(filePath) ? fs.readFileSync(filePath, "utf8") : "";
  const existing = existingText ? rowsFromCsv(existingText) : [];
  if (!existing) throw new Error(`captions.csv is missing file or caption columns: ${filePath}`);
  const incoming = new Set(rows.map((row) => row.file));
  const kept = existing.filter((row) => !incoming.has(row.file));
  fs.writeFileSync(filePath, toCsv(lastByFile([...kept, ...rows])));
}
