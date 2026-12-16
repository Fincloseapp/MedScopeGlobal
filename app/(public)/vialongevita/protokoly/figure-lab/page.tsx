"use client";

import Image from "next/image";
import type { DiagramId } from "@/lib/protocols/build";
import { EXERCISE_SHEETS } from "@/lib/protocols/exercise-sheets";
import "@/components/protocols/exercise-sheets.css";

const ROWS: { diagram: DiagramId; title: string }[] = [
  { diagram: "squat", title: "Squat (day1 1–4)" },
  { diagram: "hinge", title: "Hinge (day1 1–4)" },
  { diagram: "zone2", title: "Zone 2 walk 1–4 + bike" },
  { diagram: "thoracic", title: "Thoracic (day2 1–4)" },
  { diagram: "press", title: "Press (day3 1–4)" },
  { diagram: "bird", title: "Bird-dog (day4 1–4)" },
  { diagram: "balance", title: "Balance (day4 1–4)" },
];

export default function FigureLabPage() {
  return (
    <main style={{ margin: 0, padding: "1.25rem", background: "#f4efe6", fontFamily: "ui-sans-serif, system-ui, sans-serif" }}>
      <h1 style={{ fontSize: 18, margin: "0 0 12px" }}>Protocol sheet panels — day 1–4 phases</h1>
      <div style={{ display: "grid", gap: 18 }}>
        {ROWS.map(({ diagram, title }) => {
          const sheet = EXERCISE_SHEETS[diagram];
          return (
            <section key={diagram}>
              <h2 style={{ fontSize: 12, margin: "0 0 8px", letterSpacing: "0.04em", textTransform: "uppercase", color: "#456" }}>
                {title}
              </h2>
              {sheet.phases ? (
                <div className="vlv-sheet-steps">
                  {sheet.phases.map((src, i) => (
                    <div key={`${src}-${i}`} className="vlv-sheet-step">
                      <span className="vlv-sheet-step-num">{i + 1}</span>
                      <div className="vlv-sheet-frame">
                        <Image src={src} alt={`${title} ${i + 1}`} width={520} height={560} className="vlv-sheet-img" unoptimized />
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
              {sheet.single ? (
                <div className="vlv-sheet-stack" style={{ maxWidth: 280, marginTop: 10 }}>
                  <div className="vlv-sheet-frame is-hero">
                    <Image
                      src={sheet.single}
                      alt={sheet.singleLabel ? `${title} (${sheet.singleLabel})` : title}
                      width={520}
                      height={560}
                      className="vlv-sheet-img"
                      unoptimized
                    />
                  </div>
                </div>
              ) : null}
              {sheet.altPhases ? (
                <div className="vlv-sheet-steps" style={{ marginTop: 10 }}>
                  {sheet.altPhases.map((src, i) => (
                    <div key={`${src}-${i}`} className="vlv-sheet-step">
                      <span className="vlv-sheet-step-num">{i + 1}</span>
                      <div className="vlv-sheet-frame">
                        <Image src={src} alt={`${title} alt ${i + 1}`} width={520} height={560} className="vlv-sheet-img" unoptimized />
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </section>
          );
        })}
      </div>
    </main>
  );
}
