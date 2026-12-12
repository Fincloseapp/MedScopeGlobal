import fs from "node:fs";
import path from "node:path";
import { knownAim, parseCsv } from "../src/captions";
import { loadBrand } from "../src/brand/load";
import { writeScheduleFiles, type ScheduleVideo } from "../src/schedule/write";

function arg(name: string): string | undefined {
  const inline = process.argv.find((item) => item.startsWith(`--${name}=`));
  if (inline) return inline.slice(name.length + 3);
  const index = process.argv.indexOf(`--${name}`);
  const next = index >= 0 ? process.argv[index + 1] : undefined;
  if (next && !next.startsWith("--")) return next;
  return undefined;
}

function hookFromCaption(caption: string, domain: string): string {
  const escaped = domain.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const stripped = caption.replace(new RegExp(escaped, "ig"), "").trim();
  return stripped || caption;
}

export function videosFromCaptions(dir: string, domain: string): ScheduleVideo[] {
  const csvPath = path.join(dir, "captions.csv");
  if (!fs.existsSync(csvPath)) throw new Error(`No captions.csv in ${dir}`);
  const table = parseCsv(fs.readFileSync(csvPath, "utf8"));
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
  if (fileIndex < 0 || captionIndex < 0) throw new Error("captions.csv is missing file or caption columns");
  const byFile = new Map<string, ScheduleVideo>();
  for (const row of table.slice(1)) {
    const file = row[fileIndex] ?? "";
    if (!file) continue;
    const caption = row[captionIndex] ?? "";
    const storedHook = hookIndex >= 0 ? (row[hookIndex] ?? "") : "";
    const hasSplit = storedHook.trim().length > 0;
    byFile.set(file, {
      file,
      videoPath: path.join(dir, file),
      hook: hasSplit ? storedHook : hookFromCaption(caption, domain),
      tension: hasSplit && tensionIndex >= 0 ? (row[tensionIndex] ?? "") : "",
      payoff: hasSplit && payoffIndex >= 0 ? (row[payoffIndex] ?? "") : "",
      firstComment: commentIndex >= 0 ? (row[commentIndex] ?? "") : "",
      hashtags: tagsIndex >= 0 ? (row[tagsIndex] ?? "").split(/\s+/).filter(Boolean) : [],
      aim: aimIndex >= 0 ? knownAim(row[aimIndex] ?? "") : undefined,
      lang: langIndex >= 0 ? (row[langIndex] ?? "").trim().toLowerCase() || undefined : undefined,
    });
  }
  return [...byFile.values()];
}

function dayFromDir(dir: string): string {
  const base = path.basename(dir);
  if (/^\d{4}-\d{2}-\d{2}$/.test(base)) return base;
  throw new Error(`Pass --day=YYYY-MM-DD or use a dated output folder (got ${base})`);
}

async function main(): Promise<void> {
  const help = process.argv.includes("--help") || process.argv.includes("-h");
  const brandId = arg("brand");
  const dirArg = arg("dir");
  if (help || !brandId || !dirArg) {
    console.log([
      "Rewrite metricool-bulk.csv, make-payload.json, and comments-bank.json from captions.csv.",
      "",
      "  npm run export-schedule -- --brand=burnorwish --dir=output/burnorwish/2026-12-11",
      "",
      "produce writes these files itself. This command rebuilds them for an existing folder.",
    ].join("\n"));
    if (!help) process.exitCode = 1;
    return;
  }
  const dir = path.resolve(dirArg);
  const brand = loadBrand(brandId);
  const day = arg("day") ?? dayFromDir(dir);
  const videos = videosFromCaptions(dir, brand.domain);
  const payload = writeScheduleFiles(dir, brand, videos, day, { replace: true });
  console.log(`scheduled ${payload.posts.length} video(s)`);
  console.log(path.join(dir, "metricool-bulk.csv"));
  console.log(path.join(dir, "make-payload.json"));
  console.log(path.join(dir, "comments-bank.json"));
}

const entry = process.argv[1]?.replace(/\\/g, "/");
if (entry?.endsWith("/scripts/export-schedule.ts")) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
