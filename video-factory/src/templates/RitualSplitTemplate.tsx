import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { fontStack } from "../brand/color";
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

function wavePoints(frame: number, calm: number): string {
  const points: string[] = [];
  for (let step = 0; step <= 56; step += 1) {
    const x = (step / 56) * 860;
    const erratic = Math.sin(step * 0.85 + frame * 0.85) * 22 + Math.sin(step * 2.6 + frame * 1.45) * 12;
    const sine = Math.sin(step * 0.42 + frame * 0.22) * 18;
    const y = 36 + erratic * (1 - calm) + sine * calm;
    points.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return `M ${points.join(" L ")}`;
}

export const RitualSplitTemplate: React.FC<FactoryProps> = (props) => {
  const frame = useCurrentFrame();
  const { brand, seed, easing, grade, ritualMode } = props;
  const wish = ritualMode === "wish";
  const loopStart = at(1.5);
  const ritualStart = at(5.5);
  const cardStart = at(10.5);
  const ritual = interpolate(frame, [ritualStart, cardStart], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const calm = interpolate(frame, [ritualStart, ritualStart + 18], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const hudIn = interpolate(frame, [loopStart, loopStart + 8], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const hudOut = interpolate(frame, [cardStart - 8, cardStart], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const finale = interpolate(frame, [cardStart, cardStart + 12], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const shimmer = 0.35 + Math.sin(frame / 7) * 0.15;
  const display = fontStack(brand.fonts.display, "display");
  const body = fontStack(brand.fonts.body, "body");
  const mono = fontStack(brand.fonts.mono, "mono");
  const accent = wish ? GOLD : CRIMSON;
  const light = wish ? EMERALD : CRIMSON;
  const wave = calm > 0.5 ? EMERALD : CRIMSON;
  const headline = wish
    ? "Subconscious RAS Reprogramming • +1 Real Tree Planted"
    : "Neuro-Somatic Release • 0 Bytes Saved • +1 Real Tree Planted";
  const hudLabel = calm > 0.55 ? "Nervous System Reset • RAS Locked" : "Mental Loop Active";
  const label = ritual > 0.92 ? (wish ? "Planted" : "Released") : wish ? "Hold to plant" : "Hold to release";
  if (props.textFree) {
    const span = Math.max(1, props.durationInFrames);
    const cycle = frame / span;
    const progress = 0.2 + 0.8 * (0.5 - 0.5 * Math.cos(cycle * Math.PI * 2));
    return (
      <Stage bg={BG} grade={grade} seed={seed}>
        <AbsoluteFill>
          <RitualCanvas
            mode={ritualMode}
            frame={frame}
            seed={seed}
            progress={progress}
            ember={CRIMSON}
            gold={GOLD}
            leaf={EMERALD}
            width={1080}
            height={1920}
          />
        </AbsoluteFill>
      </Stage>
    );
  }
  const minute = String(seed % 60).padStart(2, "0");
  const hour = 18 + (seed % 5);
  const hero = staticFile("hero-split.png");

  return (
    <Stage bg={BG} grade={grade} seed={seed}>
      <AbsoluteFill>
        <Img
          src={hero}
          style={{
            position: "absolute",
            width: "100%",
            height: "100%",
            objectFit: "cover",
            transform: `scale(${1.08 - finale * 0.06}) translateY(${Math.sin(frame / 40) * 8}px)`,
            opacity: 0.55 + finale * 0.45,
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: `rgba(7,7,9,${0.72 * (1 - finale)})`,
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            opacity: finale * shimmer,
            background: "linear-gradient(115deg, transparent 30%, rgba(255,255,255,0.28) 48%, transparent 62%)",
            transform: `translateX(${(frame % 40) * 8 - 160}px)`,
          }}
        />
        {Array.from({ length: 18 }, (_, index) => {
          const life = ((frame * 0.8 + index * 17) % 120) / 120;
          const x = ((seed + index * 97) % 1000) / 1000;
          return (
            <div
              key={index}
              style={{
                position: "absolute",
                left: `${x * 100}%`,
                top: `${(1 - life) * 100}%`,
                width: 6 + (index % 4) * 3,
                height: 6 + (index % 4) * 3,
                borderRadius: "50%",
                background: index % 2 === 0 ? "#FDBA74" : GOLD,
                opacity: finale * (1 - life) * 0.85,
                boxShadow: "0 0 10px #EF4444",
              }}
            />
          );
        })}
        <Watermark domain={brand.domain} fontFamily={mono} opacity={(1 - finale) * 0.7} />
        <div style={{ position: "absolute", left: 64, right: 64, top: 88, opacity: 1 - finale }}>
          <KineticLine
            text={props.hook}
            startFrame={0}
            punch
            fontFamily={display}
            fontSize={44}
            color="#FAFAFA"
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
            left: 70,
            right: 70,
            top: 250,
            opacity: hudIn * hudOut,
          }}
        >
          <svg width="100%" height="78" viewBox="0 0 860 78">
            <path d={wavePoints(frame, calm)} fill="none" stroke={wave} strokeWidth="4" strokeLinecap="round" />
          </svg>
          <div style={{ fontFamily: mono, letterSpacing: 2, fontSize: 18, color: wave, textAlign: "center" }}>{hudLabel}</div>
        </div>
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 360,
            display: "flex",
            justifyContent: "center",
            perspective: 1600,
            opacity: 1 - finale,
          }}
        >
          <div style={{ transform: "rotateX(11deg) rotateY(-18deg) rotateZ(-7deg)", transformStyle: "preserve-3d" }}>
            <PhoneShell accent={accent} light={light} glass>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "52px 36px 0", color: "#A1A1AA", fontFamily: mono, fontSize: 20 }}>
                <span>{hour}:{minute}</span>
                <span>{40 + (seed % 50)}%</span>
              </div>
              <div style={{ padding: "22px 40px 0", display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <div style={{ fontFamily: display, fontWeight: 800, letterSpacing: 6, fontSize: 28, color: accent }}>
                  {wish ? "WISH" : "BURN"}
                </div>
                <div style={{ fontFamily: mono, fontSize: 16, color: "#A1A1AA" }}>{brand.domain}</div>
              </div>
              <div style={{ position: "relative", flex: 1, margin: "12px 28px 8px" }}>
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    padding: "8px 8px 0",
                    opacity: 1 - ritual * 0.92,
                    filter: wish ? `blur(${ritual * 0.4}px)` : `blur(${ritual * 1.4}px)`,
                    textShadow: wish
                      ? `0 ${ritual * 14}px 0 ${EMERALD}`
                      : `0 ${ritual * 22}px 14px ${CRIMSON}`,
                  }}
                >
                  <Typewriter
                    text={props.typedText}
                    frame={frame}
                    start={at(0.4)}
                    end={at(5.1)}
                    seed={seed}
                    color="#FAFAFA"
                    fontFamily={body}
                    cursorColor={accent}
                  />
                  <div style={{ marginTop: 16, color: "#A1A1AA", fontFamily: body, fontSize: 22 }}>{props.tension}</div>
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
              <Thumbprint progress={ritual} shock={ritual} color={accent} fontFamily={mono} label={label} />
            </PhoneShell>
          </div>
        </div>
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 150,
            display: "flex",
            justifyContent: "center",
            opacity: finale,
          }}
        >
          <div
            style={{
              padding: "18px 42px",
              borderRadius: 999,
              background: "rgba(7,7,9,0.72)",
              border: "1px solid rgba(255,255,255,0.45)",
              color: "#FAFAFA",
              fontFamily: mono,
              fontSize: 32,
              letterSpacing: 3,
              fontWeight: 700,
            }}
          >
            BURNORWISH.COM
          </div>
        </div>
        <div
          style={{
            position: "absolute",
            left: 72,
            right: 72,
            top: 120,
            textAlign: "center",
            opacity: finale,
            fontFamily: display,
            fontWeight: 750,
            fontSize: 46,
            lineHeight: 1.25,
            color: "#FAFAFA",
            textShadow: "0 8px 28px rgba(0,0,0,0.65)",
          }}
        >
          {headline}
        </div>
      </AbsoluteFill>
    </Stage>
  );
};
