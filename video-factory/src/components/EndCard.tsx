import { interpolate } from "remotion";

export const EndCard: React.FC<{
  text: string;
  domain: string;
  frame: number;
  start: number;
  accent: string;
  color: string;
  fontFamily: string;
  monoFamily: string;
  cta?: string;
  pill?: boolean;
}> = ({ text, domain, frame, start, accent, color, fontFamily, monoFamily, cta, pill = false }) => {
  const opacity = interpolate(frame, [start, start + 8], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const rise = interpolate(frame, [start, start + 10], [18, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  if (opacity <= 0.001) return null;
  if (pill) {
    return (
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "140px 72px 180px",
          background: `rgba(4,4,6,${0.86 * opacity})`,
          opacity,
        }}
      >
        <div style={{ transform: `translateY(${rise}px)`, textAlign: "center", maxWidth: 920 }}>
          <div style={{ fontFamily, fontWeight: 750, fontSize: 52, lineHeight: 1.22, color }}>{text}</div>
          <div
            style={{
              display: "inline-block",
              marginTop: 36,
              padding: "16px 36px",
              borderRadius: 999,
              background: accent,
              color: "#070709",
              fontFamily: monoFamily,
              fontSize: 28,
              letterSpacing: 0.4,
              fontWeight: 700,
            }}
          >
            {domain}
          </div>
          {cta ? (
            <div style={{ marginTop: 28, fontFamily, fontSize: 32, lineHeight: 1.3, color }}>{cta}</div>
          ) : null}
        </div>
      </div>
    );
  }
  const domainIndex = text.toLowerCase().indexOf(domain.toLowerCase());
  const before = domainIndex >= 0 ? text.slice(0, domainIndex) : text;
  const match = domainIndex >= 0 ? text.slice(domainIndex, domainIndex + domain.length) : "";
  const after = domainIndex >= 0 ? text.slice(domainIndex + domain.length) : "";
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "160px 84px 220px",
        background: `rgba(4,4,6,${0.78 * opacity})`,
        opacity,
      }}
    >
      <div style={{ transform: `translateY(${rise}px)`, textAlign: "center", maxWidth: 900 }}>
        <div
          style={{
            fontFamily: monoFamily,
            letterSpacing: 4,
            fontSize: 18,
            color: accent,
            marginBottom: 28,
            textTransform: "uppercase",
          }}
        >
          {domain}
        </div>
        <div style={{ fontFamily, fontWeight: 750, fontSize: 48, lineHeight: 1.28, color }}>
          {before}
          {match ? <span style={{ color: accent }}>{match}</span> : null}
          {after}
        </div>
      </div>
    </div>
  );
};
