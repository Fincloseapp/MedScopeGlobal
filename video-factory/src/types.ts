export type RitualMode = "confession" | "wish";

export type CommentAim = "checkout" | "magazine";

export type EasingName = "smooth" | "snap" | "drift" | "punch";

export type AudioEngine = "webaudio" | "lavfi" | "pcm";

export type Grade = {
  contrast: number;
  saturate: number;
  brightness: number;
  hueRotate: number;
};

export type HookCard = {
  hook: string;
  tension: string;
  payoff: string;
  typed: string;
  highlights: string[];
  caption: string;
  firstComment: string;
  hashtags: string[];
  mode?: RitualMode;
  lang?: string;
  /** Editorial motion in LongevityVisuals. */
  visual?: string;
};

export type BrandFonts = {
  display: string;
  body: string;
  mono: string;
};

export type BrandConfig = {
  id: string;
  name: string;
  domain: string;
  url: string;
  template: string;
  colors: Record<string, string>;
  fonts: BrandFonts;
  endCard: string;
  watermark: string;
  hooks: HookCard[];
  /** Motion ids the editorial template may draw. */
  visuals?: string[];
};

export type FactoryProps = {
  brand: BrandConfig;
  hook: string;
  tension: string;
  payoff: string;
  typedText: string;
  highlightPhrases: string[];
  seed: number;
  durationInFrames: number;
  easing: EasingName;
  grade: Grade;
  ritualMode: RitualMode;
  /** Editorial label above the payoff. Defaults to the English kicker. */
  kicker?: string;
  /** Editorial label above the hook. Defaults to the English brief mark. */
  eyebrow?: string;
  /** Base loop: organic fire or sprout only, with no on-screen words. */
  textFree?: boolean;
  [key: string]: unknown;
};
