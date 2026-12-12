import { respondToComment } from "../src/comments/respond";

function arg(name: string): string | undefined {
  const inline = process.argv.find((item) => item.startsWith(`--${name}=`));
  if (inline) return inline.slice(name.length + 3);
  const index = process.argv.indexOf(`--${name}`);
  const next = index >= 0 ? process.argv[index + 1] : undefined;
  if (next && !next.startsWith("--")) return next;
  return undefined;
}

async function main(): Promise<void> {
  const help = process.argv.includes("--help") || process.argv.includes("-h");
  const brand = arg("brand");
  const text = arg("text") ?? arg("comment");
  if (help || !brand || !text) {
    console.log([
      "Classify a comment and reply in under 220 characters.",
      "",
      "  npm run comment:reply -- --brand=burnorwish --text=\"this feels like a scam\"",
      "",
      "Categories: Skeptic, In Pain / Heartbroken, Seeking Wealth/Success, Asking for Link.",
      "Uses AI_API_KEY when set. Otherwise the offline bank. Fail open.",
      "HTTP: npm run comment:closer  then POST /api/comment-closer",
    ].join("\n"));
    if (!help) process.exitCode = 1;
    return;
  }
  const reply = await respondToComment(brand, text);
  console.log(JSON.stringify(reply, null, 2));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
