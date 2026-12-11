const LINK_RE = /https?:\/\/\S+|www\.\S+|\b[a-z0-9][a-z0-9-]*\.(com|net|org|io|co|app|cz|eu|me)\b\/?\S*/gi;

export function stripLinks(text: string, domain?: string): string {
  LINK_RE.lastIndex = 0;
  let cleaned = text.replace(LINK_RE, " ");
  if (domain) {
    const escaped = domain.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    cleaned = cleaned.replace(new RegExp(escaped, "ig"), " ");
  }
  return cleaned
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([,.!?;:])/g, "$1")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function containsLink(text: string, domain?: string): boolean {
  LINK_RE.lastIndex = 0;
  const linked = LINK_RE.test(text);
  LINK_RE.lastIndex = 0;
  if (linked) return true;
  if (domain && text.toLowerCase().includes(domain.toLowerCase())) return true;
  return false;
}

export type PlatformCaptions = {
  tiktok: string;
  igReels: string;
  ytShorts: string;
  pinterest: string;
};

export type CaptionSource = {
  hook: string;
  tension: string;
  payoff: string;
  hashtags: string[];
  firstComment: string;
  domain: string;
};

function tags(hashtags: string[]): string {
  return hashtags
    .map((tag) => (tag.startsWith("#") ? tag : `#${tag}`))
    .filter((tag) => !containsLink(tag))
    .join(" ");
}

function clean(text: string, domain: string): string {
  const stripped = stripLinks(text, domain);
  return stripped.length > 0 ? stripped : "Watch until the end.";
}

export function platformCaptions(source: CaptionSource): PlatformCaptions {
  const hook = clean(source.hook, source.domain);
  const tension = clean(source.tension, source.domain);
  const payoff = clean(source.payoff, source.domain);
  const hash = tags(source.hashtags);
  const tiktok = [hook, hash].filter(Boolean).join("\n\n");
  const igReels = [hook, payoff, hash].filter(Boolean).join("\n\n");
  const ytShorts = [hook, tension, hash].filter(Boolean).join("\n\n");
  const pinterest = [hook, payoff, hash].filter(Boolean).join(" ");
  return {
    tiktok: stripLinks(tiktok, source.domain),
    igReels: stripLinks(igReels, source.domain),
    ytShorts: stripLinks(ytShorts, source.domain),
    pinterest: stripLinks(pinterest, source.domain),
  };
}

export function curiositySeedComment(source: CaptionSource): string {
  const prompt = stripLinks(source.firstComment, source.domain);
  const lead = prompt.length > 0 ? prompt.replace(/[.?!]?$/, ".") : "The caption stops on purpose.";
  return `${lead} The rest is pinned for a reason: ${source.domain}`;
}
