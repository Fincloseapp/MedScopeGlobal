"use client";

import Image from "next/image";
import type { DiagramId } from "@/lib/protocols/build";
import { EXERCISE_SHEETS } from "@/lib/protocols/exercise-sheets";
import "@/components/protocols/exercise-sheets.css";

// Unlinked polish harness — photo/render strips only (no Flow SVG).

const ROWS: { diagram: DiagramId; title: string }[] = [
  { diagram: "squat", title: "Squat" },
  { diagram: "hinge", title: "Hinge" },
  { diagram: "bridge", title: "Bridge" },
  { diagram: "calf", title: "Calf" },
  { diagram: "abduct", title: "Abduct" },
  { diagram: "zone2", title: "Zone 2" },
  { diagram: "walk", title: "Walk" },
  { diagram: "thoracic", title: "Thoracic" },
  { diagram: "press", title: "Press" },
  { diagram: "row", title: "Row" },
  { diagram: "wallslide", title: "Wall slide" },
  { diagram: "grip", title: "Grip" },
  { diagram: "carry", title: "Carry" },
  { diagram: "catcamel", title: "Cat-camel" },
  { diagram: "bird", title: "Bird-dog" },
  { diagram: "deadbug", title: "Dead bug" },
  { diagram: "balance", title: "Balance" },
];

export default function FigureLabPage() {
  return (
    <main style={{ margin: 0, padding: "1.25rem", background: "#f4efe6", fontFamily: "ui-sans-serif, system-ui, sans-serif" }}>
      <h1 style={{ fontSize: 18, margin: "0 0 12px" }}>Protocol exercise sheets (photo/render)</h1>
      <div style={{ display: "grid", gap: 14 }}>
        {ROWS.map(({ diagram, title }) => {
          const sheet = EXERCISE_SHEETS[diagram];
          return (
            <section key={diagram}>
              <h2 style={{ fontSize: 12, margin: "0 0 6px", letterSpacing: "0.04em", textTransform: "uppercase", color: "#456" }}>
                {title}
              </h2>
              <figure className="vlv-sheet-figure">
                <div className="vlv-sheet-frame">
                  <Image src={sheet.src} alt={title} width={1408} height={156} className="vlv-sheet-img" unoptimized />
                </div>
              </figure>
              {sheet.altSrc ? (
                <figure className="vlv-sheet-figure" style={{ marginTop: 8 }}>
                  <div className="vlv-sheet-frame">
                    <Image
                      src={sheet.altSrc}
                      alt={`${title} alt`}
                      width={1408}
                      height={156}
                      className="vlv-sheet-img"
                      unoptimized
                    />
                  </div>
                </figure>
              ) : null}
            </section>
          );
        })}
      </div>
    </main>
  );
}
