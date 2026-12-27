import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { EasingName } from "../types";
import { motionConfig, staggerFor } from "../motion/easing";
import { markPhrases } from "../motion/mark";

export const KineticLine: React.FC<{
  text: string;
  startFrame: number;
  fontFamily: string;
  fontSize: number;
  color: string;
  highlights?: string[];
  highlightColor?: string;
  easing: EasingName;
  weight?: number;
  align?: "left" | "center";
  lineHeight?: number;
  punch?: boolean;
}> = ({
  text,
  startFrame,
  fontFamily,
  fontSize,
  color,
  highlights = [],
  highlightColor = "#FDE047",
  easing,
  weight = 700,
  align = "left",
  lineHeight = 1.16,
  punch = false,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tokens = markPhrases(text, highlights);
  const stagger = staggerFor(easing);
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        justifyContent: align === "center" ? "center" : "flex-start",
        columnGap: "0.28em",
        rowGap: "0.22em",
        fontFamily,
        fontWeight: weight,
        fontSize,
        lineHeight,
        color,
      }}
    >
      {tokens.map((token) => {
        const local = frame - (startFrame + token.wordIndex * stagger);
        const enter = spring({ frame: local, fps, config: motionConfig(easing) });
        const visible = local >= 0;
        const punchY = interpolate(local, [0, 4], [20, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        const mark = token.marked
          ? interpolate(local, [2, 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
          : 0;
        return (
          <span
            key={`${token.wordIndex}-${token.words.join(" ")}`}
            style={{
              position: "relative",
              display: "inline-block",
              opacity: punch ? (visible ? 1 : 0) : enter,
              transform: punch ? `translateY(${visible ? punchY : 20}px)` : `translateY(${(1 - enter) * 36}px)`,
            }}
          >
            {token.marked ? (
              <span
                style={{
                  position: "absolute",
                  left: "-0.04em",
                  right: "-0.04em",
                  bottom: "0.08em",
                  height: "0.28em",
                  background: highlightColor,
                  transform: `scaleX(${mark})`,
                  transformOrigin: "left center",
                  borderRadius: 4,
                  zIndex: 0,
                  opacity: 0.92,
                }}
              />
            ) : null}
            <span style={{ position: "relative", zIndex: 1 }}>{token.words.join(" ")}</span>
          </span>
        );
      })}
    </div>
  );
};
