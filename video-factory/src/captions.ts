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

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === "\"") {
        if (text[index + 1] === "\"") {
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
      if (char === "\r" && text[index + 1] === "\n") index += 1;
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
