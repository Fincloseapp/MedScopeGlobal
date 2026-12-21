import { useCurrentFrame } from "remotion";
import { mulberry32 } from "../prng";
import { withAlpha } from "../brand/color";

export const DustField: React.FC<{ seed: number; color: string; count?: number }> = ({ seed, color, count = 42 }) => {
  const frame = useCurrentFrame();
  const rng = mulberry32(seed);
  const specks = Array.from({ length: count }, () => ({
    x: rng(),
    y: rng(),
    size: 1.2 + rng() * 3.4,
    speed: 0.15 + rng() * 0.55,
    drift: rng() * Math.PI * 2,
    alpha: 0.15 + rng() * 0.45,
  }));
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {specks.map((speck, index) => {
        const y = (speck.y * 100 - frame * speck.speed * 0.12) % 110;
        const x = speck.x * 100 + Math.sin(frame * 0.02 + speck.drift) * 1.4;
        return (
          <div
            key={index}
            style={{
              position: "absolute",
              left: `${x}%`,
              top: `${y < 0 ? y + 110 : y}%`,
              width: speck.size,
              height: speck.size,
              borderRadius: "50%",
              background: withAlpha(color, speck.alpha),
            }}
          />
        );
      })}
    </div>
  );
};
