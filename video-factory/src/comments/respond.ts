import { loadBrand } from "../brand/load";
import { resolveAiEndpoint } from "../hooks/ai";
import { classifyComment, isCommentCategory, type CommentCategory } from "./categories";
import { fitReply, offlineReply, REPLY_LIMIT } from "./templates";

export type CommentReply = {
  brand: string;
  domain: string;
  category: CommentCategory;
  reply: string;
  source: "ai" | "offline";
  characters: number;
};

function extractJsonObject(content: string): Record<string, unknown> {
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("AI response had no JSON object");
  const parsed: unknown = JSON.parse(content.slice(start, end + 1));
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("AI JSON was not an object");
  return parsed as Record<string, unknown>;
}

async function aiReply(comment: string, domain: string, brandName: string): Promise<{ category: CommentCategory; reply: string } | null> {
  const endpoint = resolveAiEndpoint();
  if (!endpoint) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(endpoint.url, {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${endpoint.key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: endpoint.model,
        temperature: 0.7,
        messages: [
          {
            role: "system",
            content:
              "You reply to a social comment for a brand. Return only JSON with keys category and reply. category must be exactly one of: Skeptic, In Pain / Heartbroken, Seeking Wealth/Success, Asking for Link. reply must be under 220 characters, validate the emotion, spark curiosity, and include the domain as the paid next step. No medical advice, no doses, no income promises, no other URLs.",
          },
          {
            role: "user",
            content: `Brand ${brandName}. Domain ${domain}. Comment: ${comment}`,
          },
        ],
      }),
    });
    if (!response.ok) {
      console.warn(`Comment AI HTTP ${response.status}. Using the offline bank.`);
      return null;
    }
    const payload = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const content = payload.choices?.[0]?.message?.content ?? "";
    const record = extractJsonObject(content);
    const categoryRaw = typeof record.category === "string" ? record.category.trim() : "";
    const replyRaw = typeof record.reply === "string" ? record.reply.trim() : "";
    if (!replyRaw) return null;
    const category = isCommentCategory(categoryRaw) ? categoryRaw : classifyComment(comment);
    return { category, reply: fitReply(replyRaw, domain, REPLY_LIMIT) };
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    console.warn(`Comment AI unavailable (${message}). Using the offline bank.`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function respondToComment(brandId: string, comment: string, options?: { offline?: boolean }): Promise<CommentReply> {
  const text = comment.trim();
  if (!text) throw new Error("Comment text is empty");
  const brand = loadBrand(brandId);
  const offlineCategory = classifyComment(text);
  const ai = options?.offline ? null : await aiReply(text, brand.domain, brand.name);
  const category = ai?.category ?? offlineCategory;
  const reply = ai?.reply ?? offlineReply(offlineCategory, text, brand.domain);
  return {
    brand: brand.id,
    domain: brand.domain,
    category,
    reply,
    source: ai ? "ai" : "offline",
    characters: reply.length,
  };
}
