import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { fontStack, pickColor } from "../brand/color";
import { EndCard } from "../components/EndCard";
import { KineticLine } from "../components/KineticLine";
import { PhoneShell } from "../components/PhoneShell";
import { RitualCanvas } from "../components/RitualCanvas";
import { Stage } from "../components/Stage";
import { Thumbprint } from "../components/Thumbprint";
import { Typewriter } from "../components/Typewriter";
import { Watermark } from "../components/Watermark";
import { curve } from "../motion/easing";
import type { FactoryProps } from "../types";

export const RitualSplitTemplate: React.FC<FactoryProps> = (props) => {
  const frame = useCurrentFrame();
  const { brand, seed, easing, grade, ritualMode, durationInFrames } = props;
  const at = (ratio: number) => Math.round(ratio * (durationInFrames - 1));
  const introEnd = at(0.1);
  const typeStart = at(0.12);
  const typeEnd = at(0.48);
  const holdEnd = at(0.68);
  const climaxStart = at(0.6);
  const endStart = at(0.82);
  const ease = curve(easing);
  const phoneIn = interpolate(frame, [0, introEnd], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const phoneOut = interpolate(frame, [endStart - 4, endStart + 12], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const hold = interpolate(frame, [typeEnd, holdEnd], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const climax = interpolate(frame, [climaxStart, endStart - 4], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const copyFade = interpolate(frame, [climaxStart, climaxStart + 16], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const ember = pickColor(brand.colors, ["ember", "accent"], "#EF4444");
  const gold = pickColor(brand.colors, ["gold", "highlight"], "#F59E0B");
  const leaf = pickColor(brand.colors, ["leaf", "gold"], "#FDE68A");
  const bg = pickColor(brand.colors, ["bg"], "#070709");
  const text = pickColor(brand.colors, ["text"], "#FAFAFA");
  const muted = pickColor(brand.colors, ["muted"], "#A1A1AA");
  const display = fontStack(brand.fonts.display, "display");
  const body = fontStack(brand.fonts.body, "body");
  const mono = fontStack(brand.fonts.mono, "mono");
  const accent = ritualMode === "wish" ? gold : ember;
  const label = hold > 0.98 ? (ritualMode === "wish" ? "Planted" : "Released") : ritualMode === "wish" ? "Hold to plant" : "Hold to release";
  const minute = String(seed % 60).padStart(2, "0");
  const hour = 18 + (seed % 5);
  const watermark = interpolate(frame, [endStart, endStart + 10], [0.75, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <Stage bg={bg} grade={grade} seed={seed}>
      <AbsoluteFill>
        <div style={{ position: "absolute", inset: 0, background: `radial-gradient(circle at 50% 80%, ${accent}22, transparent 55%)` }} />
        <Watermark domain={brand.domain} fontFamily={mono} opacity={watermark} />
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 128,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            opacity: phoneIn * phoneOut,
            transform: `translateY(${(1 - phoneIn) * 36 + ((seed % 13) - 6)}px) scale(${0.84 + phoneIn * 0.02})`,
          }}
        >
          <div style={{ width: 860, marginBottom: 22 }}>
            <KineticLine
              text={props.hook}
              startFrame={4}
              fontFamily={display}
              fontSize={40}
              color={text}
              highlights={props.highlightPhrases}
              highlightColor={gold}
              easing={easing}
              weight={700}
              align="center"
            />
          </div>
          <PhoneShell accent={accent}>
            <div style={{ display: "flex", justifyContent: "space-between", padding: "52px 36px 0", color: muted, fontFamily: mono, fontSize: 20 }}>
              <span>{hour}:{minute}</span>
              <span>{40 + (seed % 50)}%</span>
            </div>
            <div style={{ padding: "28px 40px 0", display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <div style={{ fontFamily: display, fontWeight: 800, letterSpacing: 6, fontSize: 28, color: accent }}>
                {ritualMode === "wish" ? "WISH" : "BURN"}
              </div>
              <div style={{ fontFamily: mono, fontSize: 16, color: muted }}>{brand.domain}</div>
            </div>
            <div style={{ position: "relative", flex: 1, margin: "18px 28px 8px" }}>
              <div style={{ position: "absolute", inset: 0, opacity: copyFade, padding: "8px 8px 0" }}>
                <Typewriter
                  text={props.typedText}
                  frame={frame}
                  start={typeStart}
                  end={typeEnd}
                  seed={seed}
                  color={text}
                  fontFamily={body}
                />
                <div style={{ marginTop: 18, color: muted, fontFamily: body, fontSize: 24, opacity: 0.85 }}>{props.tension}</div>
              </div>
              <div style={{ position: "absolute", inset: 0, opacity: climax }}>
                <RitualCanvas
                  mode={ritualMode}
                  frame={frame}
                  seed={seed}
                  progress={climax}
                  ember={ember}
                  gold={gold}
                  leaf={leaf}
                />
              </div>
            </div>
            <Thumbprint progress={hold} color={accent} fontFamily={mono} label={label} />
          </PhoneShell>
        </div>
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
      </AbsoluteFill>
    </Stage>
  );
};
