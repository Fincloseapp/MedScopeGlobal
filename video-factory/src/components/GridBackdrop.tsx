import { useCurrentFrame } from "remotion";
import { withAlpha } from "../brand/color";

export const GridBackdrop: React.FC<{ slate: string; glow: string; seed: number }> = ({ slate, glow, seed }) => {
  const frame = useCurrentFrame();
  const speed = 0.22 + (seed % 7) * 0.035;
  const x = 80 + (seed % 40);
  const y = 180 + (seed % 80);
  return (
    <>
      <div
        style={{
          position: "absolute",
          inset: -80,
          backgroundImage: `linear-gradient(${withAlpha(slate, 0.85)} 1px, transparent 1px), linear-gradient(90deg, ${withAlpha(slate, 0.85)} 1px, transparent 1px)`,
          backgroundSize: "84px 84px",
          backgroundPosition: `${-frame * speed}px ${frame * speed * 0.65}px`,
          opacity: 0.45,
        }}
      />
      <div
        style={{
          position: "absolute",
          width: 720,
          height: 720,
          left: x,
          top: y,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${withAlpha(glow, 0.28)} 0%, transparent 68%)`,
          transform: `translate(${Math.sin(frame / 48) * 24}px, ${Math.cos(frame / 62) * 18}px)`,
        }}
      />
    </>
  );
};
