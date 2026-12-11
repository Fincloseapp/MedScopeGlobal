import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { fontStack, pickColor, withAlpha } from "../brand/color";
import { DustField } from "../components/DustField";
import { EndCard } from "../components/EndCard";
import { KineticLine } from "../components/KineticLine";
import { Stage } from "../components/Stage";
import { curve } from "../motion/easing";
import type { FactoryProps } from "../types";

export const StoryHookTemplate: React.FC<FactoryProps> = (props) => {
  const frame = useCurrentFrame();
  const { brand, seed, easing, grade, durationInFrames } = props;
  const at = (ratio: number) => Math.round(ratio * (durationInFrames - 1));
  const act2 = at(0.3);
  const act3 = at(0.62);
  const endStart = at(0.84);
  const ease = curve(easing);
  const bg = pickColor(brand.colors, ["bg"], "#070709");
  const accent = pickColor(brand.colors, ["gold", "highlight", "glow", "ember"], "#F59E0B");
  const text = pickColor(brand.colors, ["text"], "#F8FAFC");
  const muted = pickColor(brand.colors, ["muted"], "#A1A1AA");
  const display = fontStack(brand.fonts.display, "display");
  const mono = fontStack(brand.fonts.mono, "mono");
  const zoom = interpolate(frame, [0, durationInFrames], [1, 1.12], {
    easing: ease,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const hookOpacity = interpolate(frame, [0, 8, act2 - 8, act2 + 8], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const tensionOpacity = interpolate(frame, [act2, act2 + 10, act3 - 8, act3 + 8], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const payoffOpacity = interpolate(frame, [act3, act3 + 12, endStart - 6, endStart + 8], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const act = frame < act2 ? "01  HOOK" : frame < act3 ? "02  TENSION" : "03  PAYOFF";
  const dust = pickColor(brand.colors, ["gold", "text", "glow"], "#F8FAFC");

  return (
    <Stage bg={bg} grade={grade} seed={seed}>
      <AbsoluteFill style={{ transform: `scale(${zoom})`, background: `radial-gradient(circle at 50% 42%, ${withAlpha(accent, 0.18)}, transparent 58%)` }}>
        <DustField seed={seed} color={dust} />
        <div style={{ position: "absolute", top: 150, left: 80, fontFamily: mono, letterSpacing: 4, color: accent, fontSize: 22 }}>
          {act}
        </div>
        <div style={{ position: "absolute", left: 80, right: 80, top: 460 }}>
          <div style={{ opacity: hookOpacity }}>
            <KineticLine text={props.hook} startFrame={4} fontFamily={display} fontSize={78} color={text} highlights={props.highlightPhrases} highlightColor={accent} easing={easing} align="left" />
          </div>
          <div style={{ position: "absolute", inset: 0, opacity: tensionOpacity }}>
            <KineticLine text={props.tension} startFrame={act2} fontFamily={display} fontSize={64} color={text} easing={easing} weight={600} />
          </div>
          <div style={{ position: "absolute", inset: 0, opacity: payoffOpacity }}>
            <KineticLine text={props.payoff} startFrame={act3} fontFamily={display} fontSize={60} color={text} easing={easing} />
            <div
              style={{
                marginTop: 36,
                display: "inline-flex",
                border: `1.5px solid ${accent}`,
                color: text,
                fontFamily: mono,
                letterSpacing: 2,
                fontSize: 26,
                padding: "16px 28px",
                borderRadius: 999,
                background: withAlpha(accent, 0.12),
              }}
            >
              {brand.domain}
            </div>
          </div>
        </div>
        <div style={{ position: "absolute", left: 80, bottom: 180, color: muted, fontFamily: mono, letterSpacing: 3, fontSize: 18 }}>
          {brand.watermark}
        </div>
      </AbsoluteFill>
      <EndCard
        text={brand.endCard}
        domain={brand.domain}
        frame={frame}
        start={endStart}
        accent={accent}
        color={text}
        fontFamily={display}
        monoFamily={mono}
      />
    </Stage>
  );
};
