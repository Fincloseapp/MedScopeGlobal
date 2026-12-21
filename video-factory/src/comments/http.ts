import http from "node:http";
import { respondToComment, type CommentReply } from "./respond";

export const COMMENT_CLOSER_PATH = "/api/comment-closer";

function send(res: http.ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Length": Buffer.byteLength(payload),
  });
  res.end(payload);
}

async function readJson(req: http.IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > 32_768) throw new Error("Body too large");
    chunks.push(buffer);
  }
  if (chunks.length === 0) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
}

export async function handleCommentCloser(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
  const url = new URL(req.url ?? "/", "http://127.0.0.1");
  if (url.pathname !== COMMENT_CLOSER_PATH) {
    send(res, 404, { error: "Not found" });
    return;
  }
  if (req.method === "OPTIONS") {
    send(res, 204, {});
    return;
  }
  if (req.method === "GET") {
    send(res, 200, {
      path: COMMENT_CLOSER_PATH,
      method: "POST",
      body: { brand: "burnorwish", comment: "incoming comment text" },
      categories: ["Skeptic", "In Pain / Heartbroken", "Seeking Wealth/Success", "Asking for Link"],
    });
    return;
  }
  if (req.method !== "POST") {
    send(res, 405, { error: "Use POST" });
    return;
  }
  try {
    const body = await readJson(req);
    const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    const brand = typeof record.brand === "string" ? record.brand : typeof record.brandId === "string" ? record.brandId : "";
    const comment = typeof record.comment === "string" ? record.comment : typeof record.text === "string" ? record.text : "";
    if (!brand.trim() || !comment.trim()) {
      send(res, 400, { error: "brand and comment are required" });
      return;
    }
    const reply: CommentReply = await respondToComment(brand.trim(), comment);
    send(res, 200, reply);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Bad request";
    const status = message.startsWith("Unknown brand") ? 404 : 400;
    send(res, status, { error: message });
  }
}

export function createCommentCloserServer(): http.Server {
  return http.createServer((req, res) => {
    handleCommentCloser(req, res).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : "Server error";
      if (!res.headersSent) send(res, 500, { error: message });
      else res.end();
    });
  });
}
