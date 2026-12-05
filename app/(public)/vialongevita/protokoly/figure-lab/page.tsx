"use client";

import Image from "next/image";
import type { DiagramId } from "@/lib/protocols/build";
import { EXERCISE_SHEETS } from "@/lib/protocols/exercise-sheets";
import "@/components/protocols/exercise-sheets.css";

const ROWS: { diagram: DiagramId; title: string }[] = [
  { diagram: "squat", title: "Squat" },
  { diagram: "hinge", title: "Hinge" },
  { diagram: "bridge", title: "Bridge" },
  { diagram: "zone2", title: "Zone 2" },
  { diagram: "press", title: "Press" },
  { diagram: "bird", title: "Bird-dog" },
  { diagram: "balance", title: "Balance" },
];

export default function FigureLabPage() {
  return (
    <main style={{ margin: 0, padding: "1.25rem", background: "#f4efe6", fontFamily: "ui-sans-serif, system-ui, sans-serif" }}>
      <h1 style={{ fontSize: 18, margin: "0 0 12px" }}>Readable 1–4 sheet panels</h1>
      <div style={{ display: "grid", gap: 18 }}>
        {ROWS.map(({ diagram, title }) => {
          const sheet = EXERCISE_SHEETS[diagram];
          return (
            <section key={diagram}>
              <h2 style={{ fontSize: 12, margin: "0 0 8px", letterSpacing: "0.04em", textTransform: "uppercase", color: "#456" }}>
                {title}
              </h2>
              <div className="vlv-sheet-steps">
                {sheet.phases.map((src, i) => (
                  <div key={src} className="vlv-sheet-step">
                    <span className="vlv-sheet-step-num">{i + 1}</span>
                    <div className="vlv-sheet-frame">
                      <Image src={src} alt={`${title} ${i + 1}`} width={520} height={560} className="vlv-sheet-img" unoptimized />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </main>
  );
}
