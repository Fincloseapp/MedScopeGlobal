import { visibleCount } from "../motion/cadence";

export const Typewriter: React.FC<{
  text: string;
  frame: number;
  start: number;
  end: number;
  seed: number;
  color: string;
  fontFamily: string;
  cursorColor?: string;
}> = ({ text, frame, start, end, seed, color, fontFamily, cursorColor }) => {
  const count = visibleCount(text, frame, start, end, seed);
  const shown = text.slice(0, count);
  const caretOn = frame % 10 < 6 && frame < end + 12;
  const cursor = cursorColor ?? color;
  return (
    <div style={{ fontFamily, fontSize: 46, lineHeight: 1.28, fontWeight: 600, color, minHeight: 280 }}>
      <span>{shown}</span>
      <span
        style={{
          opacity: caretOn ? 1 : 0.2,
          color: cursor,
          textShadow: `0 0 10px ${cursor}, 0 0 22px ${cursor}`,
        }}
      >
        ▌
      </span>
    </div>
  );
};
