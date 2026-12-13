import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { fontStack, withAlpha } from "../brand/color";
import { GridBackdrop } from "../components/GridBackdrop";
import { KineticLine } from "../components/KineticLine";
import { isLongevityVisual, LongevityVisuals, type LongevityVisual } from "../components/LongevityVisuals";
import { Stage } from "../components/Stage";
import { FPS } from "../format";
import type { FactoryProps } from "../types";

const BG = "#050A09";
const EMERALD = "#10B981";
const GOLD = "#F59E0B";
const CRIMSON = "#8E4548";
const TEXT = "#E7F6F1";

const at = (seconds: number) => Math.round(seconds * FPS);

export const EditorialShockTemplate: React.FC<FactoryProps> = (props) => {
  const frame = useCurrentFrame();
  const { brand, seed, easing, grade } = props;
  const display = fontStack(brand.fonts.display, "display");
  const body = fontStack(brand.fonts.body, "body");
  const mono = fontStack(brand.fonts.mono, "mono");
  const zoom = 1 + Math.min(frame, at(14)) / at(14) * 0.045;
  const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(frame / 5));
  const hookOn = interpolate(frame, [at(2.15), at(2.5)], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const middle = interpolate(frame, [at(2.5), at(2.9)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const middleOut = interpolate(frame, [at(9.15), at(9.5)], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const finale = interpolate(frame, [at(9.5), at(10.05)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const withoutBar = interpolate(frame, [at(2.8), at(7.2)], [0.08, 0.42], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const withBar = interpolate(frame, [at(3.2), at(8.6)], [0.08, 0.86], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const pill = brand.endCard.trim() || "Celý protokol a návod najdeš na vialongevita.com →";
  const theme = selectedVisual(props);
  const showMiddle = middle * middleOut;

  if (props.textFree) {
    return (
      <Stage bg={BG} grade={grade} seed={seed}>
        <AbsoluteFill style={{ background: BG, transform: `scale(${zoom})` }}>
          <GridBackdrop slate="#16332C" glow={EMERALD} seed={seed} />
          <Bokeh frame={frame} seed={seed} />
        </AbsoluteFill>
      </Stage>
    );
  }

  return (
    <Stage bg={BG} grade={grade} seed={seed}>
      <AbsoluteFill style={{ background: BG }}>
        <AbsoluteFill style={{ transform: `scale(${zoom})` }}>
          <GridBackdrop slate="#16332C" glow={EMERALD} seed={seed} />
          <Bokeh frame={frame} seed={seed} />
          <div style={{ position: "absolute", left: 72, right: 72, top: 620, opacity: hookOn }}>
            <KineticLine
              text={props.hook}
              startFrame={at(0.12)}
              punch
              fontFamily={display}
              fontSize={72}
              color={TEXT}
              highlights={props.highlightPhrases}
              highlightColor={GOLD}
              easing={easing}
              weight={700}
              align="center"
              lineHeight={1.12}
            />
          </div>
          <div style={{ position: "absolute", left: 80, right: 80, top: 168, opacity: showMiddle }}>
            <KineticLine
              text={props.tension}
              startFrame={at(2.5)}
              punch
              fontFamily={body}
              fontSize={36}
              color={TEXT}
              highlights={props.highlightPhrases}
              highlightColor={EMERALD}
              easing={easing}
              weight={560}
              align="center"
              lineHeight={1.25}
            />
          </div>
          <div style={{ position: "absolute", left: 0, right: 0, top: 300, display: "flex", justifyContent: "center", opacity: showMiddle }}>
            <LongevityVisuals theme={theme} frame={frame} />
          </div>
          <div
            style={{
              position: "absolute",
              left: 70,
              right: 70,
              bottom: 150,
              height: 460,
              opacity: showMiddle,
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "center",
              gap: 48,
            }}
          >
            <Bar label="Bez protokolu" amount={withoutBar} color={CRIMSON} accent={CRIMSON} font={mono} />
            <Bar label="Protokol ViaLongeVita" amount={withBar} color={EMERALD} accent={GOLD} font={mono} />
          </div>
        </AbsoluteFill>
        <div
          style={{
            position: "absolute",
            left: 48,
            right: 48,
            top: 72,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 14,
            fontFamily: mono,
            fontSize: 26,
            letterSpacing: 1.5,
            color: TEXT,
            fontWeight: 650,
          }}
        >
          <span
            style={{
              width: 18,
              height: 18,
              borderRadius: "50%",
              background: EMERALD,
              opacity: pulse,
              boxShadow: `0 0 16px ${EMERALD}`,
            }}
          />
          <span>KLINICKÝ PROTOKOL • VIALONGEVITA.COM</span>
        </div>
        <div
          style={{
            position: "absolute",
            left: 64,
            right: 64,
            top: 280,
            opacity: finale,
            padding: "42px 40px 36px",
            borderRadius: 28,
            background: "rgba(8,16,14,0.88)",
            border: `1px solid ${withAlpha(GOLD, 0.55)}`,
            boxShadow: "0 24px 60px rgba(0,0,0,0.45)",
          }}
        >
          <div style={{ fontFamily: mono, color: GOLD, letterSpacing: 3, fontSize: 20 }}>{props.kicker ?? "ČLÁNEK"}</div>
          <div style={{ marginTop: 22, fontFamily: display, fontSize: 48, lineHeight: 1.2, color: TEXT, fontWeight: 700 }}>{props.payoff}</div>
        </div>
        <div style={{ position: "absolute", left: 48, right: 48, bottom: 120, display: "flex", justifyContent: "center", opacity: finale }}>
          <div
            style={{
              padding: "22px 36px",
              borderRadius: 999,
              background: EMERALD,
              color: "#04281C",
              fontFamily: body,
              fontWeight: 750,
              fontSize: 30,
              lineHeight: 1.25,
              textAlign: "center",
            }}
          >
            {pill}
          </div>
        </div>
      </AbsoluteFill>
    </Stage>
  );
};

function selectedVisual(props: FactoryProps): LongevityVisual {
  if (isLongevityVisual(props.visual)) return props.visual;
  const listed = props.brand.visuals?.find((item) => isLongevityVisual(item));
  return listed ?? "vascular-flow-pulse";
}

function Bar({
  label,
  amount,
  color,
  accent,
  font,
}: {
  label: string;
  amount: number;
  color: string;
  accent: string;
  font: string;
}) {
  return (
    <div style={{ width: 360, height: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-end", alignItems: "center" }}>
      <div style={{ width: 168, height: `${amount * 100}%`, borderRadius: 24, background: `linear-gradient(180deg, ${accent} 0%, ${color} 42%)`, boxShadow: `0 0 28px ${withAlpha(accent, 0.35)}` }} />
      <div style={{ marginTop: 18, minHeight: 84, fontFamily: font, fontSize: 26, lineHeight: 1.25, color: TEXT, textAlign: "center" }}>{label}</div>
    </div>
  );
}

function Bokeh({ frame, seed }: { frame: number; seed: number }) {
  return (
    <>
      {Array.from({ length: 9 }, (_, index) => {
        const drift = Math.sin(frame / (28 + index * 3) + seed) * 24;
        const left = ((seed * 17 + index * 97) % 860) + 40;
        const top = ((seed * 13 + index * 140) % 1400) + 80;
        const size = 90 + (index % 4) * 46;
        return (
          <div
            key={index}
            style={{
              position: "absolute",
              left,
              top: top + drift,
              width: size,
              height: size,
              borderRadius: "50%",
              background:
                index % 2 === 0
                  ? `radial-gradient(circle, ${withAlpha(EMERALD, 0.22)} 0%, transparent 70%)`
                  : `radial-gradient(circle, ${withAlpha(GOLD, 0.16)} 0%, transparent 70%)`,
            }}
          />
        );
      })}
    </>
  );
}
