import { AbsoluteFill, OffthreadVideo, staticFile, useCurrentFrame } from "remotion";
import { fontStack } from "../brand/color";
import { kineticSubtitle } from "../footage/subtitle";
import type { FactoryProps } from "../types";
import { KineticLine } from "./KineticLine";

export const FootageCut: React.FC<FactoryProps & { highlightColor: string }> = (props) => {
  const frame = useCurrentFrame();
  const duration = Math.max(1, props.durationInFrames);
  const zoomOut = props.zoomOut === true;
  const progress = frame / duration;
  const scale = zoomOut ? 1.14 - progress * 0.1 : 1.04 + progress * 0.1;
  const display = fontStack(props.brand.fonts.display, "display");
  const body = fontStack(props.brand.fonts.body, "body");
  const src = typeof props.footageSrc === "string" ? props.footageSrc : "";
  const startFrom = typeof props.footageStart === "number" ? Math.max(0, Math.round(props.footageStart)) : 0;
  const beats = [props.hook, props.tension, props.payoff];
  const beatIndex = Math.min(2, Math.floor((frame / duration) * 3));
  const beatStart = Math.round((duration / 3) * beatIndex);
  const shown = kineticSubtitle(beats[beatIndex] ?? props.hook, props.highlightPhrases);

  return (
    <AbsoluteFill style={{ background: "#050A09", overflow: "hidden" }}>
      {src ? (
        <AbsoluteFill style={{ transform: `scale(${scale})` }}>
          <OffthreadVideo
            src={staticFile(src)}
            startFrom={startFrom}
            volume={0}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              filter: "contrast(1.14) saturate(0.9) brightness(0.88)",
            }}
          />
        </AbsoluteFill>
      ) : null}
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(180deg, rgba(0,0,0,0.18) 0%, rgba(0,0,0,0) 30%, rgba(0,0,0,0.12) 52%, rgba(0,0,0,0.84) 100%)",
        }}
      />
      {props.textFree ? null : (
        <>
          <div style={{ position: "absolute", left: 72, right: 72, bottom: 250 }}>
            <KineticLine
              key={`${beatIndex}-${shown.line}`}
              text={shown.line}
              startFrame={beatStart}
              punch
              fontFamily={display}
              fontSize={62}
              color="#F4F7F6"
              highlights={shown.highlights}
              highlightColor={props.highlightColor}
              easing={props.easing}
              weight={800}
              align="center"
              lineHeight={1.12}
            />
          </div>
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 110, display: "flex", justifyContent: "center" }}>
            <div
              style={{
                padding: "16px 34px",
                borderRadius: 999,
                background: "rgba(255,255,255,0.14)",
                border: "1px solid rgba(255,255,255,0.4)",
                boxShadow: "0 12px 32px rgba(0,0,0,0.3)",
                color: "#F7FBF9",
                fontFamily: body,
                fontWeight: 700,
                fontSize: 30,
                letterSpacing: 0.2,
              }}
            >
              {props.brand.domain}
            </div>
          </div>
        </>
      )}
    </AbsoluteFill>
  );
};
