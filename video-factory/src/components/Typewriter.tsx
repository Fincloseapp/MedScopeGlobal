import { visibleCount } from "../motion/cadence";

export const Typewriter: React.FC<{
  text: string;
  frame: number;
  start: number;
  end: number;
  seed: number;
  color: string;
  fontFamily: string;
}> = ({ text, frame, start, end, seed, color, fontFamily }) => {
  const count = visibleCount(text, frame, start, end, seed);
  const shown = text.slice(0, count);
  const caretOn = frame % 16 < 9 && frame < end + 8;
  return (
    <div style={{ fontFamily, fontSize: 46, lineHeight: 1.28, fontWeight: 600, color, minHeight: 280 }}>
      <span>{shown}</span>
      <span style={{ opacity: caretOn ? 1 : 0, color }}>▌</span>
    </div>
  );
};
