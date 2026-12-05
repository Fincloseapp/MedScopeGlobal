"use client";

import Image from "next/image";
import type { DiagramId } from "@/lib/protocols/build";
import { sheetFor } from "@/lib/protocols/exercise-sheets";
import "./exercise-sheets.css";

function SheetFigure({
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
    <figure className="vlv-sheet-figure" data-diagram-sheet="1">
      {badge ? <span className="vlv-sheet-badge">{badge}</span> : null}
      <div className="vlv-sheet-frame">
        <Image
          src={src}
          alt={label}
          width={1408}
          height={156}
          className="vlv-sheet-img"
          sizes="(max-width: 720px) 100vw, 640px"
          unoptimized
        />
      </div>
      {hint ? <figcaption>{hint}</figcaption> : null}
    </figure>
  );
}

export function ExerciseMedia({
  diagram,
  name,
  diagramLabel,
  moveHint,
  walkHint,
  bikeHint,
}: {
  diagram: DiagramId;
  name: string;
  /** Kept for call-site compatibility; sheets are gender-agnostic instructional photos. */
  gender?: string;
  avatar?: unknown;
  diagramLabel: string;
  moveHint: string;
  walkHint: string;
  bikeHint: string;
}) {
  const sheet = sheetFor(diagram);
  const label = `${diagramLabel}: ${name}`;
  const mainHint =
    diagram === "zone2" || diagram === "walk" || diagram === "interval" || diagram === "carry"
      ? walkHint
      : moveHint;

  if (!sheet.altSrc) {
    return <SheetFigure src={sheet.src} label={label} hint={mainHint} />;
  }

  const altHint = diagram === "zone2" ? bikeHint : mainHint;
  return (
    <div className="vlv-sheet-duo" data-diagram={diagram}>
      <SheetFigure src={sheet.src} label={label} hint={mainHint} badge={diagram === "zone2" ? "chůze" : undefined} />
      <SheetFigure
        src={sheet.altSrc}
        label={`${label} (${sheet.altLabel ?? "alt"})`}
        hint={altHint}
        badge={sheet.altLabel}
      />
    </div>
  );
}
