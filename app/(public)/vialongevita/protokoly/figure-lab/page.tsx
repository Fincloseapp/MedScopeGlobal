"use client";

import { FlowFigure } from "@/components/protocols/flow-figure";
import { DEFAULT_AVATAR, type FlowAvatar } from "@/lib/protocols/avatar";
import type { DiagramId, ProtocolGender } from "@/lib/protocols/build";

// Unlinked polish harness — keep out of magazine chrome / sitemaps.

const male: FlowAvatar = { ...DEFAULT_AVATAR, gender: "male", skin: "warm", hair: "brown", outfit: "sage", ready: true };
const female: FlowAvatar = { ...DEFAULT_AVATAR, gender: "female", skin: "warm", hair: "brown", outfit: "sage", ready: true };

const ROWS: { diagram: DiagramId; title: string; genders: ProtocolGender[] }[] = [
  { diagram: "squat", title: "Squat", genders: ["male", "female"] },
  { diagram: "bridge", title: "Bridge", genders: ["male"] },
  { diagram: "press", title: "Wall push-up", genders: ["female"] },
  { diagram: "bird", title: "Bird-dog", genders: ["male"] },
  { diagram: "row", title: "Door row", genders: ["female"] },
];

function avatarFor(gender: ProtocolGender): FlowAvatar {
  return gender === "male" ? male : female;
}

export default function FigureLabPage() {
  return (
    <main
      style={{
        margin: 0,
        padding: "1.25rem",
        background: "#f4f1ea",
        color: "#1c140c",
        fontFamily: "Georgia, 'Times New Roman', serif",
        minHeight: "100dvh",
      }}
    >
      <h1 style={{ margin: "0 0 0.35rem", fontSize: "1.45rem" }}>VLV Flow figure lab</h1>
      <p style={{ margin: "0 0 1.25rem", opacity: 0.72, maxWidth: "40rem" }}>
        Frozen A/B frames for school-illustration style match. Local only — do not link from production chrome.
      </p>
      {ROWS.map((row) => (
        <section key={row.diagram} style={{ marginBottom: "1.75rem" }}>
          <h2 style={{ margin: "0 0 0.65rem", fontSize: "1.05rem" }}>{row.title}</h2>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(11rem, 1fr))",
              gap: "0.75rem",
            }}
          >
            {row.genders.flatMap((gender) =>
              ([0, 1] as const).map((phase) => (
                <div key={`${row.diagram}-${gender}-${phase}`} style={{ background: "#fff", borderRadius: 16, padding: 8 }}>
                  <p style={{ margin: "0 0 0.35rem", fontSize: "0.78rem", letterSpacing: "0.04em" }}>
                    {gender === "male" ? "Muž" : "Žena"} · {phase === 0 ? "A" : "B"}
                  </p>
                  <FlowFigure
                    diagram={row.diagram}
                    avatar={avatarFor(gender)}
                    gender={gender}
                    label={`${row.title} ${gender} ${phase === 0 ? "A" : "B"}`}
                    freezePhase={phase}
                  />
                </div>
              ))
            )}
          </div>
        </section>
      ))}
      <section style={{ marginBottom: "1.75rem" }}>
        <h2 style={{ margin: "0 0 0.65rem", fontSize: "1.05rem" }}>Compact picker preview</h2>
        <div style={{ display: "flex", gap: "1.25rem", alignItems: "end" }}>
          <FlowFigure diagram="squat" avatar={male} gender="male" label="Male compact" compact freezePhase={1} />
          <FlowFigure diagram="squat" avatar={female} gender="female" label="Female compact" compact freezePhase={1} />
        </div>
      </section>
    </main>
  );
}
