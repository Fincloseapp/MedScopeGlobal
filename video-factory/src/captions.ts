import fs from "node:fs";

export type CaptionRow = {
  file: string;
  caption: string;
  firstComment: string;
  hashtags: string[];
};

export function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function toCsv(rows: CaptionRow[]): string {
  const lines = rows.map((row) =>
    [row.file, row.caption, row.firstComment, row.hashtags.join(" ")].map((value) => csvEscape(value)).join(","),
  );
  return ["file,caption,first_comment,hashtags", ...lines].join("\n") + "\n";
}

export function appendCaptions(filePath: string, rows: CaptionRow[]): void {
  if (rows.length === 0) return;
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, toCsv(rows));
    return;
  }
  const lines = rows.map((row) =>
    [row.file, row.caption, row.firstComment, row.hashtags.join(" ")].map((value) => csvEscape(value)).join(","),
  );
  fs.appendFileSync(filePath, `${lines.join("\n")}\n`);
}
