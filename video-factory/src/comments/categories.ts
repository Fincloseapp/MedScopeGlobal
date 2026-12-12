export const COMMENT_CATEGORIES = [
  "Skeptic",
  "In Pain / Heartbroken",
  "Seeking Wealth/Success",
  "Asking for Link",
] as const;

export type CommentCategory = (typeof COMMENT_CATEGORIES)[number];

const ASKING_FOR_LINK = /\b(link|url|website|web site|bio\b|where(?:'s| is| can i| do i)|send (?:me )?(?:the |a )?(?:link|url|it)|how do i (?:get|find|watch|buy) (?:the |a |your )?(?:link|url|it|this|access|video)|odkaz)\b/i;
const IN_PAIN = /\b(heartbreak|heartbroken|crying|cried|cry\b|hurt|hurts|lonely|loneliness|grief|depressed|anxious|anxiety|broken|divorce|alone|pain|ache|aching|sad|tears|miss (?:him|her|them|you)|bol[ií]|smutn)/i;
const SEEKING_WEALTH = /\b(money|rich|wealth|wealthy|success|successful|income|business|career|hustle|profit|broke|debt|bills|abundance|paycheck|pen[ií]ze|bohat)/i;
const SKEPTIC = /\b(fake|scam|cap\b|doubt|proof|sus|bot|lie|lies|lying|cringe|staged|podvod|bs\b|yeah right|not real|too good)\b/i;

export function classifyComment(comment: string): CommentCategory {
  const text = comment.trim();
  if (ASKING_FOR_LINK.test(text)) return "Asking for Link";
  if (IN_PAIN.test(text)) return "In Pain / Heartbroken";
  if (SEEKING_WEALTH.test(text)) return "Seeking Wealth/Success";
  if (SKEPTIC.test(text)) return "Skeptic";
  return "Skeptic";
}

export function isCommentCategory(value: string): value is CommentCategory {
  return (COMMENT_CATEGORIES as readonly string[]).includes(value);
}
