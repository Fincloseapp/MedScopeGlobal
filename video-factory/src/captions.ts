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

function rowsFromCsv(text: string): CaptionRow[] | null {
  const table = parseCsv(text);
  if (table.length === 0) return [];
  const header = table[0]?.map((cell) => cell.trim()) ?? [];
  const fileIndex = header.indexOf("file");
  const captionIndex = header.indexOf("caption");
  const commentIndex = header.indexOf("first_comment");
  const tagsIndex = header.indexOf("hashtags");
  if (fileIndex < 0 || captionIndex < 0) return null;
  return table.slice(1).flatMap((row) => {
    const file = row[fileIndex] ?? "";
    if (!file) return [];
    return [{
      file,
      caption: row[captionIndex] ?? "",
      firstComment: commentIndex >= 0 ? (row[commentIndex] ?? "") : "",
      hashtags: tagsIndex >= 0 ? (row[tagsIndex] ?? "").split(/\s+/).filter(Boolean) : [],
    }];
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
  const existing = existingText ? rowsFromCsv(existingText) ?? [] : [];
  const incoming = new Set(rows.map((row) => row.file));
  const kept = existing.filter((row) => !incoming.has(row.file));
  fs.writeFileSync(filePath, toCsv(lastByFile([...kept, ...rows])));
}
