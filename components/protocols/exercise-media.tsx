"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import type { DiagramId } from "@/lib/protocols/build";
import { sheetFor, type ExerciseSheet } from "@/lib/protocols/exercise-sheets";
import "./exercise-sheets.css";

const STEP_LABELS = ["1", "2", "3", "4"] as const;

function PhaseGrid({
  phases,
  label,
  hint,
  badge,
}: {
  phases: [string, string, string, string];
  label: string;
  hint?: string;
  badge?: string;
}) {
  return (
    <figure className="vlv-sheet-figure" data-diagram-sheet="1">
      {badge ? <span className="vlv-sheet-badge">{badge}</span> : null}
      <div className="vlv-sheet-steps" role="group" aria-label={label}>
        {phases.map((src, i) => (
          <div key={`${src}-${i}`} className="vlv-sheet-step">
            <span className="vlv-sheet-step-num" aria-hidden>
              {STEP_LABELS[i]}
            </span>
            <div className="vlv-sheet-frame">
              <Image
                src={src}
                alt={`${label} — krok ${STEP_LABELS[i]}`}
                width={520}
                height={560}
                className="vlv-sheet-img"
                sizes="(max-width: 640px) 46vw, 240px"
                unoptimized
              />
            </div>
          </div>
        ))}
      </div>
      {hint ? <figcaption className="vlv-sheet-caption">{hint}</figcaption> : null}
    </figure>
  );
}

function SinglePanel({
  src,
  label,
  hint,
  badge,
}: {
  src: string;
  label: string;
  hint?: string;
  badge?: string;
}) {
  return (
    <figure className="vlv-sheet-figure is-single" data-diagram-sheet="1">
      {badge ? <span className="vlv-sheet-badge">{badge}</span> : null}
      <div className="vlv-sheet-frame is-hero">
        <Image
          src={src}
          alt={label}
          width={520}
          height={560}
          className="vlv-sheet-img"
          sizes="(max-width: 640px) 92vw, 360px"
          unoptimized
        />
      </div>
      {hint ? <figcaption className="vlv-sheet-caption">{hint}</figcaption> : null}
    </figure>
  );
}

function renderSheet(
  sheet: ExerciseSheet,
  label: string,
  mainHint: string,
  altHint: string
) {
  const blocks: ReactNode[] = [];

  if (sheet.phases) {
    blocks.push(
      <PhaseGrid key="phases" phases={sheet.phases} label={label} hint={mainHint} />
    );
  }

  if (sheet.altPhases) {
    blocks.push(
      <PhaseGrid
        key="alt-phases"
        phases={sheet.altPhases}
        label={`${label} (${sheet.altLabel ?? "alt"})`}
        hint={mainHint}
        badge={sheet.altLabel}
      />
    );
  }

  if (sheet.companionPhases) {
    blocks.push(
      <PhaseGrid
        key="companion"
        phases={sheet.companionPhases}
        label={`${label} (${sheet.companionLabel ?? "alt"})`}
        hint={altHint}
        badge={sheet.companionLabel}
      />
    );
  }

  // Companion still only when there is no 1–4 crop (zone2 bike).
  if (sheet.single && !sheet.phases) {
    blocks.push(
      <SinglePanel
        key="single"
        src={sheet.single}
        label={sheet.singleLabel ? `${label} (${sheet.singleLabel})` : label}
        hint={mainHint}
        badge={sheet.singleLabel}
      />
    );
  } else if (sheet.single) {
    blocks.push(
      <SinglePanel
        key="single-companion"
        src={sheet.single}
        label={sheet.singleLabel ? `${label} (${sheet.singleLabel})` : label}
        hint={altHint}
        badge={sheet.singleLabel}
      />
    );
  }

  if (blocks.length === 0) {
    return <PhaseGrid phases={sheetFor("squat").phases!} label={label} hint={mainHint} />;
  }

  if (blocks.length === 1) return blocks[0];
  return <div className="vlv-sheet-stack">{blocks}</div>;
}

export function ExerciseMedia({
  diagram,
  name,
  gender,
  diagramLabel,
  moveHint,
  walkHint,
  bikeHint,
}: {
  diagram: DiagramId;
  name: string;
  gender?: string;
  avatar?: unknown;
  diagramLabel: string;
  moveHint: string;
  walkHint: string;
  bikeHint: string;
}) {
  const sheet = sheetFor(diagram, gender);
  const label = `${diagramLabel}: ${name}`;
  const mainHint =
    diagram === "zone2" || diagram === "walk" || diagram === "interval" || diagram === "carry"
      ? walkHint
      : moveHint;
  const altHint = diagram === "zone2" ? bikeHint : mainHint;
  return <div className="vlv-exercise-media">{renderSheet(sheet, label, mainHint, altHint)}</div>;
}
