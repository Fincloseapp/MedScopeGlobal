export const Grain: React.FC<{ seed: number }> = ({ seed }) => (
  <svg
    width="100%"
    height="100%"
    style={{ position: "absolute", inset: 0, opacity: 0.16, mixBlendMode: "overlay", pointerEvents: "none" }}
  >
    <filter id={`grain-${seed}`} x="-20%" y="-20%" width="140%" height="140%">
      <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed={seed % 500} stitchTiles="stitch" />
    </filter>
    <rect width="100%" height="100%" filter={`url(#grain-${seed})`} />
  </svg>
);
