import { withAlpha } from "../brand/color";

export const Thumbprint: React.FC<{
  progress: number;
  color: string;
  fontFamily: string;
  label: string;
  shock?: number;
}> = ({ progress, color, fontFamily, label, shock = 0 }) => {
  const clamped = Math.min(1, Math.max(0, progress));
  const wave = Math.min(1, Math.max(0, shock));
  const radius = 78;
  const circumference = 2 * Math.PI * radius;
  const arcs = [22, 34, 46, 58, 70];
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16, paddingBottom: 36 }}>
      <svg width="220" height="220" viewBox="0 0 220 220">
        <defs>
          <filter id="thumb-glow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <circle cx="110" cy="110" r={radius} fill="none" stroke={withAlpha(color, 0.2)} strokeWidth="8" />
        <circle
          cx="110"
          cy="110"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped)}
          transform="rotate(-90 110 110)"
          filter="url(#thumb-glow)"
        />
        {arcs.map((arc, index) => {
          const start = 200 + index * 8;
          const end = start + 220 - index * 12;
          return (
            <path
              key={arc}
              d={describeArc(110, 110, arc, start, end)}
              fill="none"
              stroke={color}
              strokeWidth={index === 0 ? 3.2 : 2.2}
              strokeLinecap="round"
              opacity={0.35 + index * 0.1}
            />
          );
        })}
        <circle cx="110" cy="110" r={10} fill={color} opacity={0.8 + clamped * 0.2} />
        {[0, 0.18, 0.36].map((offset) => {
          const life = Math.min(1, Math.max(0, (wave - offset) / 0.64));
          if (life <= 0) return null;
          return (
            <circle
              key={offset}
              cx="110"
              cy="110"
              r={78 + life * 120}
              fill="none"
              stroke={color}
              strokeWidth={4 - life * 2.4}
              opacity={(1 - life) * 0.85}
            />
          );
        })}
      </svg>
      <div style={{ fontFamily, letterSpacing: 3, fontSize: 18, color, textTransform: "uppercase" }}>{label}</div>
    </div>
  );
};

function polar(cx: number, cy: number, radius: number, degrees: number): [number, number] {
  const radians = ((degrees - 90) * Math.PI) / 180;
  return [cx + radius * Math.cos(radians), cy + radius * Math.sin(radians)];
}

function describeArc(cx: number, cy: number, radius: number, start: number, end: number): string {
  const [x1, y1] = polar(cx, cy, radius, end);
  const [x2, y2] = polar(cx, cy, radius, start);
  const large = end - start <= 180 ? 0 : 1;
  return `M ${x1} ${y1} A ${radius} ${radius} 0 ${large} 0 ${x2} ${y2}`;
}
