/**
 * Inbound reply helpers for the growth worker.
 * Pure functions — safe to import from Node tests and from the Worker.
 */

const WATCHED = new Set([
  "klara.dvorakova@institut.vialongevita.com",
  "klara.dvorakova@vialongevita.com",
  "info@vialongevita.com",
]);

export function mailboxOf(raw) {
  const value = String(raw || "").trim().toLowerCase();
  const wrapped = value.match(/<([^>]+)>/);
  return (wrapped ? wrapped[1] : value).replace(/^mailto:/, "").trim();
}

export function isWatchedMailbox(raw) {
  return WATCHED.has(mailboxOf(raw));
}

function decodeQuotedPrintable(value) {
  const source = String(value || "").replace(/=\n/g, "");
  if (!/=[0-9A-Fa-f]{2}/.test(source)) return source;
  try {
    return decodeURIComponent(source.replace(/=([0-9A-Fa-f]{2})/g, "%$1"));
  } catch {
    return source;
  }
}

function firstPlainPart(raw) {
  const text = String(raw || "").replace(/\r\n/g, "\n");
  const plain = text.match(/Content-Type:\s*text\/plain[\s\S]*?\n\n([\s\S]*?)(?:\n--|\nContent-Type:|$)/i);
  if (plain) return plain[1];
  const split = text.search(/\n\n/);
  return split >= 0 ? text.slice(split + 2) : text;
}

export function extractPlainText(raw) {
  return decodeQuotedPrintable(firstPlainPart(raw))
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+\n/g, "\n")
    .trim()
    .slice(0, 8000);
}
