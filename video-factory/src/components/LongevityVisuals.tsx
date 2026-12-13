const EMERALD = "#10B981";
const GOLD = "#F59E0B";

export const LONGEVITY_VISUALS = [
  "exercise-squat-longevity",
  "vagus-breath-nerve",
  "circadian-brain-scan",
  "vascular-flow-pulse",
] as const;

export type LongevityVisual = (typeof LONGEVITY_VISUALS)[number];

export function isLongevityVisual(value: unknown): value is LongevityVisual {
  return typeof value === "string" && (LONGEVITY_VISUALS as readonly string[]).includes(value);
}

export const LongevityVisuals: React.FC<{ theme: LongevityVisual; frame: number }> = ({ theme, frame }) => (
  <svg viewBox="0 0 640 640" width="640" height="640" aria-hidden>
    <defs>
      <radialGradient id="longevity-glow" cx="50%" cy="46%" r="52%">
        <stop offset="0%" stopColor={EMERALD} stopOpacity="0.28" />
        <stop offset="55%" stopColor={GOLD} stopOpacity="0.08" />
        <stop offset="100%" stopColor={EMERALD} stopOpacity="0" />
      </radialGradient>
    </defs>
    <circle cx="320" cy="320" r="230" fill="url(#longevity-glow)" />
    {theme === "exercise-squat-longevity" ? <Squat frame={frame} /> : null}
    {theme === "vagus-breath-nerve" ? <Vagus frame={frame} /> : null}
    {theme === "circadian-brain-scan" ? <Circadian frame={frame} /> : null}
    {theme === "vascular-flow-pulse" ? <Vascular frame={frame} /> : null}
  </svg>
);

function Squat({ frame }: { frame: number }) {
  const squat = 0.5 - 0.5 * Math.cos((frame / 22) * Math.PI * 2);
  const hip = 228 + squat * 96;
  const knee = 392 + squat * 28;
  const spread = 48 + squat * 42;
  const foot = 548;
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="320" cy="330" r={168 + squat * 14} stroke={GOLD} strokeWidth="3" opacity="0.55" />
      <circle cx="320" cy={hip - 148} r="28" stroke={EMERALD} strokeWidth="10" />
      <path d={`M320 ${hip - 120} V ${hip}`} stroke={EMERALD} strokeWidth="12" />
      <path d={`M320 ${hip - 96} L250 ${hip - 36 + squat * 18}`} stroke={GOLD} strokeWidth="10" />
      <path d={`M320 ${hip - 96} L390 ${hip - 36 + squat * 18}`} stroke={GOLD} strokeWidth="10" />
      <path d={`M320 ${hip} L${320 - spread} ${knee}`} stroke={EMERALD} strokeWidth="12" />
      <path d={`M320 ${hip} L${320 + spread} ${knee}`} stroke={EMERALD} strokeWidth="12" />
      <path d={`M${320 - spread} ${knee} L${300 - spread} ${foot}`} stroke={GOLD} strokeWidth="12" />
      <path d={`M${320 + spread} ${knee} L${340 + spread} ${foot}`} stroke={GOLD} strokeWidth="12" />
      <circle cx="320" cy={hip} r="11" fill={GOLD} stroke="none" />
      <circle cx={320 - spread} cy={knee} r="9" fill={GOLD} stroke="none" />
      <circle cx={320 + spread} cy={knee} r="9" fill={GOLD} stroke="none" />
    </g>
  );
}

function Vagus({ frame }: { frame: number }) {
  const breath = 0.62 + 0.38 * Math.sin(frame / 13);
  const travel = (frame % 64) / 64;
  const y = 118 + travel * 390;
  const x = 318 + Math.sin(travel * Math.PI * 3) * 34;
  return (
    <g fill="none" strokeLinecap="round">
      <circle cx="320" cy="108" r="36" stroke={EMERALD} strokeWidth="8" />
      <path d="M250 210 C250 150 390 150 390 210 V430 C390 500 250 500 250 430 Z" stroke={EMERALD} strokeWidth="8" opacity="0.85" />
      <circle cx="320" cy="300" r={46 * breath} stroke={GOLD} strokeWidth="6" opacity="0.9" />
      <path d="M318 146 C300 210 346 250 312 310 C286 370 348 410 320 500" stroke={GOLD} strokeWidth="5" opacity="0.45" />
      <path d="M318 146 C300 210 346 250 312 310 C286 370 348 410 320 500" stroke={EMERALD} strokeWidth="3" />
      <circle cx={x} cy={y} r="11" fill={GOLD} stroke="none" />
      <circle cx={x} cy={y} r={18 + breath * 8} stroke={GOLD} strokeWidth="2" opacity="0.7" />
    </g>
  );
}

function Circadian({ frame }: { frame: number }) {
  const scan = 150 + ((frame % 54) / 54) * 340;
  const sun = 0.5 + 0.5 * Math.sin(frame / 28);
  return (
    <g fill="none" strokeLinecap="round">
      <ellipse cx="320" cy="330" rx="150" ry="190" stroke={EMERALD} strokeWidth="8" />
      <path d="M230 300 C260 250 300 250 320 290 C340 250 390 250 420 300" stroke={GOLD} strokeWidth="6" />
      <path d="M220 350 C270 320 300 360 320 340 C350 360 390 320 430 360" stroke={EMERALD} strokeWidth="6" />
      <path d="M240 410 C280 380 360 380 410 420" stroke={GOLD} strokeWidth="5" opacity="0.8" />
      <line x1="176" y1={scan} x2="464" y2={scan} stroke={GOLD} strokeWidth="4" opacity="0.85" />
      <circle cx="470" cy="150" r={16 + sun * 10} fill={GOLD} stroke="none" opacity={0.45 + sun * 0.5} />
      <circle cx="168" cy="168" r="14" stroke={EMERALD} strokeWidth="4" opacity={0.35 + (1 - sun) * 0.5} />
    </g>
  );
}

function Vascular({ frame }: { frame: number }) {
  const pulse = (frame % 36) / 36;
  return (
    <g fill="none" strokeLinecap="round">
      <path d="M120 360 C200 180 280 500 360 300 C430 140 500 420 560 250" stroke={EMERALD} strokeWidth="28" opacity="0.28" />
      <path d="M120 360 C200 180 280 500 360 300 C430 140 500 420 560 250" stroke={EMERALD} strokeWidth="8" />
      {Array.from({ length: 5 }, (_, index) => {
        const t = (pulse + index / 5) % 1;
        const point = vesselPoint(t);
        return <circle key={index} cx={point.x} cy={point.y} r={7 + (index % 2) * 3} fill={GOLD} stroke="none" />;
      })}
      <circle cx="360" cy="300" r={20 + pulse * 70} stroke={GOLD} strokeWidth="3" opacity={1 - pulse} />
    </g>
  );
}

function vesselPoint(t: number): { x: number; y: number } {
  const x = 120 + t * 440;
  const y = 360 + Math.sin(t * Math.PI * 2.2) * 110 - t * 40;
  return { x, y };
}
