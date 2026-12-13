import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { fontStack } from "../brand/color";
import { EndCard } from "../components/EndCard";
import { KineticLine } from "../components/KineticLine";
import { PhoneShell } from "../components/PhoneShell";
import { RitualCanvas } from "../components/RitualCanvas";
import { Stage } from "../components/Stage";
import { Thumbprint } from "../components/Thumbprint";
import { Typewriter } from "../components/Typewriter";
import { Watermark } from "../components/Watermark";
import { FPS } from "../format";
import type { FactoryProps } from "../types";

const CRIMSON = "#EF4444";
const GOLD = "#F59E0B";
const EMERALD = "#10B981";
const BG = "#070709";

const at = (seconds: number) => Math.round(seconds * FPS);

export const RitualSplitTemplate: React.FC<FactoryProps> = (props) => {
  const frame = useCurrentFrame();
  const { brand, seed, easing, grade, ritualMode } = props;
  const wish = ritualMode === "wish";
  const typeStart = at(0.35);
  const typeEnd = at(5.2);
  const ritualStart = at(5.5);
  const cardStart = at(10.5);
  const ritualSpan = Math.max(1, cardStart - ritualStart);
  const ritual = interpolate(frame, [ritualStart, cardStart], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const copyFade = interpolate(frame, [ritualStart, ritualStart + 10], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const shock = interpolate(frame, [ritualStart, ritualStart + Math.round(ritualSpan * 0.55)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const text = "#FAFAFA";
  const muted = "#A1A1AA";
  const display = fontStack(brand.fonts.display, "display");
  const body = fontStack(brand.fonts.body, "body");
  const mono = fontStack(brand.fonts.mono, "mono");
  const accent = wish ? GOLD : CRIMSON;
  const light = wish ? EMERALD : CRIMSON;
  const label = ritual > 0.98 ? (wish ? "Planted" : "Released") : wish ? "Hold to plant" : "Hold to release";
  const minute = String(seed % 60).padStart(2, "0");
  const hour = 18 + (seed % 5);
  const watermark = interpolate(frame, [cardStart, cardStart + 8], [0.75, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const headline = wish
    ? "Subconscious RAS Locked • +1 Real Tree Planted"
    : "Weight Released • 0 Bytes Saved • +1 Real Tree Planted";
  const cta = wish ? "Plant your wish in reality → Link in Bio" : "Release what hurts tonight → Link in Bio";

  return (
    <Stage bg={BG} grade={grade} seed={seed}>
      <AbsoluteFill>
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: `radial-gradient(circle at 18% 22%, ${light}55, transparent 42%), radial-gradient(circle at 78% 80%, ${accent}44, transparent 46%)`,
          }}
        />
        <Watermark domain={brand.domain} fontFamily={mono} opacity={watermark} />
        <div
          style={{
            position: "absolute",
            left: 64,
            right: 64,
            top: 96,
          }}
        >
          <KineticLine
            text={props.hook}
            startFrame={0}
            punch
            fontFamily={display}
            fontSize={46}
            color={text}
            highlights={props.highlightPhrases}
            highlightColor={wish ? GOLD : CRIMSON}
            easing={easing}
            weight={800}
            align="center"
          />
        </div>
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 280,
            display: "flex",
            justifyContent: "center",
            perspective: 1600,
          }}
        >
          <div
            style={{
              transform: "rotateX(11deg) rotateY(-18deg) rotateZ(-7deg)",
              transformStyle: "preserve-3d",
            }}
          >
            <PhoneShell accent={accent} light={light} glass>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "52px 36px 0", color: muted, fontFamily: mono, fontSize: 20 }}>
                <span>{hour}:{minute}</span>
                <span>{40 + (seed % 50)}%</span>
              </div>
              <div style={{ padding: "28px 40px 0", display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <div style={{ fontFamily: display, fontWeight: 800, letterSpacing: 6, fontSize: 28, color: accent }}>
                  {wish ? "WISH" : "BURN"}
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
                    cursorColor={accent}
                  />
                  <div style={{ marginTop: 18, color: muted, fontFamily: body, fontSize: 24, opacity: 0.85 }}>{props.tension}</div>
                </div>
                <div style={{ position: "absolute", inset: 0, opacity: ritual }}>
                  <RitualCanvas
                    mode={ritualMode}
                    frame={frame}
                    seed={seed}
                    progress={ritual}
                    ember={CRIMSON}
                    gold={GOLD}
                    leaf={EMERALD}
                  />
                </div>
              </div>
              <Thumbprint progress={ritual} shock={shock} color={accent} fontFamily={mono} label={label} />
            </PhoneShell>
          </div>
        </div>
        <EndCard
          text={headline}
          domain={brand.domain}
          cta={cta}
          pill
          frame={frame}
          start={cardStart}
          accent={accent}
          color={text}
          fontFamily={display}
          monoFamily={mono}
        />
      </AbsoluteFill>
    </Stage>
  );
};
