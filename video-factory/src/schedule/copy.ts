const LINK_RE = /https?:\/\/\S+|www\.\S+|\b(?:[a-z0-9._%+-]+@)?(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}\b(?:\/\S*)?/gi;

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
  lang?: string;
};

export function hashtagLine(hashtags: string[]): string {
  return hashtags
    .map((tag) => (tag.startsWith("#") ? tag : `#${tag}`))
    .filter((tag) => !containsLink(tag))
    .join(" ");
}

function tags(hashtags: string[]): string {
  return hashtagLine(hashtags);
}

function clean(text: string, domain: string): string {
  return stripLinks(text, domain);
}

function finish(parts: string[], joiner: string, domain: string): string {
  const joined = stripLinks(parts.filter((part) => part.length > 0).join(joiner), domain);
  return joined.length > 0 ? joined : "Watch until the end.";
}

export function platformCaptions(source: CaptionSource): PlatformCaptions {
  const hook = clean(source.hook, source.domain);
  const tension = clean(source.tension, source.domain);
  const payoff = clean(source.payoff, source.domain);
  const hash = tags(source.hashtags);
  return {
    tiktok: finish([hook, hash], "\n\n", source.domain),
    igReels: finish([hook, payoff, hash], "\n\n", source.domain),
    ytShorts: finish([hook, tension, hash], "\n\n", source.domain),
    pinterest: finish([hook, payoff, hash], " ", source.domain),
  };
}

export function curiositySeedComment(source: CaptionSource): string {
  const prompt = stripLinks(source.firstComment, source.domain);
  if (source.lang === "cs") {
    const lead = prompt.length > 0 ? (/[.?!…]$/.test(prompt) ? prompt : `${prompt}.`) : "Titulek končí schválně.";
    return `${lead} Předplatné magazínu je 25 Kč měsíčně: ${source.domain}`;
  }
  const lead = prompt.length > 0 ? prompt.replace(/[.?!]?$/, ".") : "The caption stops on purpose.";
  return `${lead} The rest is pinned for a reason: ${source.domain}`;
}
