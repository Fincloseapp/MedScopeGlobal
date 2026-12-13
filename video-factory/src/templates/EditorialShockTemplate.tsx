import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { fontStack, withAlpha } from "../brand/color";
import { EndCard } from "../components/EndCard";
import { GridBackdrop } from "../components/GridBackdrop";
import { KineticLine } from "../components/KineticLine";
import { Stage } from "../components/Stage";
import { Watermark } from "../components/Watermark";
import { curve } from "../motion/easing";
import type { FactoryProps } from "../types";

const YELLOW = "#FDE047";
const EMERALD = "#10B981";

export const EditorialShockTemplate: React.FC<FactoryProps> = (props) => {
  const frame = useCurrentFrame();
  const { brand, seed, easing, grade, durationInFrames } = props;
  const at = (ratio: number) => Math.round(ratio * (durationInFrames - 1));
  const ruleStart = at(0.12);
  const tensionStart = at(0.28);
  const gapStart = at(0.5);
  const endStart = at(0.78);
  const ease = curve(easing);
  const bg = "#071512";
  const deep = "#04110E";
  const slate = "#1A2E2A";
  const text = "#E8F7F2";
  const display = fontStack(brand.fonts.display, "display");
  const body = fontStack(brand.fonts.body, "body");
  const mono = fontStack(brand.fonts.mono, "mono");
  const rule = interpolate(frame, [ruleStart, ruleStart + 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const panel = interpolate(frame, [tensionStart, tensionStart + 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const gap = interpolate(frame, [gapStart, gapStart + 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const contentOut = interpolate(frame, [endStart - 4, endStart + 8], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const size = props.hook.length > 78 ? 58 : props.hook.length > 52 ? 68 : 76;
  const callouts = (props.highlightPhrases.length > 0 ? props.highlightPhrases : [props.payoff]).slice(0, 3);

  if (props.textFree) {
    return (
      <Stage bg={deep} grade={grade} seed={seed}>
        <AbsoluteFill style={{ background: `linear-gradient(180deg, ${deep} 0%, ${bg} 46%, ${deep} 100%)` }}>
          <GridBackdrop slate={slate} glow={EMERALD} seed={seed} />
        </AbsoluteFill>
      </Stage>
    );
  }

  return (
    <Stage bg={deep} grade={grade} seed={seed}>
      <AbsoluteFill style={{ background: `linear-gradient(180deg, ${deep} 0%, ${bg} 46%, ${deep} 100%)` }}>
        <GridBackdrop slate={slate} glow={EMERALD} seed={seed} />
        <Watermark domain={brand.domain} fontFamily={mono} opacity={contentOut * 0.8} />
        <div style={{ position: "absolute", left: 80, right: 80, top: 150, opacity: contentOut }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontFamily: mono, color: EMERALD, letterSpacing: 3, fontSize: 20 }}>
            <span>{props.eyebrow ?? "01  /  STUDY"}</span>
            <span>{brand.name.toUpperCase()}</span>
          </div>
          <div style={{ marginTop: 28, height: 3, width: "100%", background: withAlpha(slate, 0.8) }}>
            <div style={{ height: "100%", width: `${rule * 100}%`, background: YELLOW }} />
          </div>
          <div style={{ marginTop: 40 }}>
            <KineticLine
              text={props.hook}
              startFrame={0}
              punch
              fontFamily={display}
              fontSize={size}
              color={text}
              highlights={props.highlightPhrases}
              highlightColor={YELLOW}
              easing={easing}
              weight={700}
              lineHeight={1.2}
            />
          </div>
          <div
            style={{
              marginTop: 36,
              padding: "28px 32px",
              borderLeft: `6px solid ${EMERALD}`,
              background: withAlpha(slate, 0.72),
              opacity: panel,
              transform: `translateY(${(1 - panel) * 18}px)`,
            }}
          >
            <div style={{ fontFamily: body, fontSize: 34, lineHeight: 1.35, color: text }}>{props.tension}</div>
          </div>
          <div style={{ marginTop: 36, opacity: gap, transform: `translateY(${(1 - gap) * 16}px)` }}>
            <div style={{ fontFamily: mono, color: YELLOW, letterSpacing: 3, fontSize: 18, marginBottom: 12 }}>{props.kicker ?? "CLINICAL STUDY"}</div>
            <div style={{ fontFamily: display, fontSize: 42, lineHeight: 1.2, color: text }}>{props.payoff}</div>
          </div>
        </div>
        {callouts.map((phrase, index) => {
          const start = tensionStart + index * 16;
          const zoom = interpolate(frame, [start, start + 8, start + 22], [0.62, 1.22, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          const opacity = interpolate(frame, [start, start + 6, endStart - 6, endStart], [0, 1, 1, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          const tone = index % 2 === 0 ? YELLOW : EMERALD;
          const ink = index % 2 === 0 ? "#1A1402" : "#04281C";
          return (
            <div
              key={`${phrase}-${index}`}
              style={{
                position: "absolute",
                right: 72,
                top: 980 + index * 150,
                maxWidth: 520,
                opacity,
                transform: `scale(${zoom})`,
                transformOrigin: "right center",
                background: tone,
                color: ink,
                fontFamily: display,
                fontWeight: 750,
                fontSize: 32,
                lineHeight: 1.15,
                padding: "16px 22px",
                borderRadius: 18,
                boxShadow: `0 18px 40px ${withAlpha("#000000", 0.35)}`,
              }}
            >
              {phrase}
            </div>
          );
        })}
        <EndCard
          text="The study, without the scroll"
          domain={brand.domain}
          cta={brand.domain}
          pill
          frame={frame}
          start={endStart}
          accent={YELLOW}
          color={text}
          fontFamily={display}
          monoFamily={mono}
        />
      </AbsoluteFill>
    </Stage>
  );
};
