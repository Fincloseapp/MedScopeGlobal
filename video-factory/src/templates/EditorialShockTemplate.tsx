import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { fontStack, pickColor, withAlpha } from "../brand/color";
import { EndCard } from "../components/EndCard";
import { GridBackdrop } from "../components/GridBackdrop";
import { KineticLine } from "../components/KineticLine";
import { Stage } from "../components/Stage";
import { Watermark } from "../components/Watermark";
import { curve } from "../motion/easing";
import type { FactoryProps } from "../types";

export const EditorialShockTemplate: React.FC<FactoryProps> = (props) => {
  const frame = useCurrentFrame();
  const { brand, seed, easing, grade, durationInFrames } = props;
  const at = (ratio: number) => Math.round(ratio * (durationInFrames - 1));
  const ruleStart = at(0.18);
  const tensionStart = at(0.34);
  const gapStart = at(0.58);
  const endStart = at(0.8);
  const ease = curve(easing);
  const bg = pickColor(brand.colors, ["bg"], "#071512");
  const deep = pickColor(brand.colors, ["deep", "bg"], "#04110E");
  const slate = pickColor(brand.colors, ["slate", "surface", "emerald"], "#1A2E2A");
  const glow = pickColor(brand.colors, ["glow", "emerald", "gold"], "#34D399");
  const highlight = pickColor(brand.colors, ["highlight", "gold"], "#FDE047");
  const text = pickColor(brand.colors, ["text"], "#E8F7F2");
  const display = fontStack(brand.fonts.display, "display");
  const body = fontStack(brand.fonts.body, "body");
  const mono = fontStack(brand.fonts.mono, "mono");
  const rule = interpolate(frame, [ruleStart, ruleStart + 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const panel = interpolate(frame, [tensionStart, tensionStart + 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const gap = interpolate(frame, [gapStart, gapStart + 16], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const contentOut = interpolate(frame, [endStart - 4, endStart + 10], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const size = props.hook.length > 78 ? 58 : props.hook.length > 52 ? 68 : 76;

  return (
    <Stage bg={deep} grade={grade} seed={seed}>
      <AbsoluteFill style={{ background: `linear-gradient(180deg, ${deep} 0%, ${bg} 46%, ${deep} 100%)` }}>
        <GridBackdrop slate={slate} glow={glow} seed={seed} />
        <Watermark domain={brand.domain} fontFamily={mono} opacity={contentOut * 0.8} />
        <div style={{ position: "absolute", left: 80, right: 80, top: 168, opacity: contentOut }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontFamily: mono, color: glow, letterSpacing: 3, fontSize: 20 }}>
            <span>{props.eyebrow ?? "01  /  BRIEF"}</span>
            <span>{brand.name.toUpperCase()}</span>
          </div>
          <div style={{ marginTop: 28, height: 3, width: "100%", background: withAlpha(slate, 0.8) }}>
            <div style={{ height: "100%", width: `${rule * 100}%`, background: highlight }} />
          </div>
          <div style={{ marginTop: 48 }}>
            <KineticLine
              text={props.hook}
              startFrame={6}
              fontFamily={display}
              fontSize={size}
              color={text}
              highlights={props.highlightPhrases}
              highlightColor={highlight}
              easing={easing}
              weight={700}
              lineHeight={1.2}
            />
          </div>
          <div
            style={{
              marginTop: 48,
              padding: "28px 32px",
              borderLeft: `6px solid ${glow}`,
              background: withAlpha(slate, 0.72),
              opacity: panel,
              transform: `translateY(${(1 - panel) * 24}px)`,
            }}
          >
            <div style={{ fontFamily: body, fontSize: 34, lineHeight: 1.35, color: text }}>{props.tension}</div>
          </div>
          <div style={{ marginTop: 56, opacity: gap, transform: `translateY(${(1 - gap) * 20}px)` }}>
            <div style={{ fontFamily: mono, color: highlight, letterSpacing: 3, fontSize: 18, marginBottom: 12 }}>{props.kicker ?? "THE PART THEY SKIP"}</div>
            <div style={{ fontFamily: display, fontSize: 42, lineHeight: 1.2, color: text }}>{props.payoff}</div>
          </div>
        </div>
        <EndCard
          text={brand.endCard}
          domain={brand.domain}
          frame={frame}
          start={endStart}
          accent={highlight}
          color={text}
          fontFamily={display}
          monoFamily={mono}
        />
      </AbsoluteFill>
    </Stage>
  );
};
