"use client";

import { FlowFigure } from "@/components/protocols/flow-figure";
import type { DiagramId, ProtocolGender } from "@/lib/protocols/build";
import type { FlowAvatar } from "@/lib/protocols/avatar";
import { FIGURE_ALT, FIGURE_CLIPS, type LocomotionKind } from "@/lib/protocols/figure-poses";

function locomotionOf(diagram: DiagramId, variant: "main" | "alt"): LocomotionKind | undefined {
  const clip = (variant === "alt" ? FIGURE_ALT[diagram] : undefined) ?? FIGURE_CLIPS[diagram];
  return clip?.locomotion;
}

function hintFor(
  diagram: DiagramId,
  variant: "main" | "alt",
  moveHint: string,
  walkHint: string,
  bikeHint: string
): string {
  const kind = locomotionOf(diagram, variant);
  if (kind === "walk") return walkHint;
  if (kind === "bike") return bikeHint;
  return moveHint;
}

export function ExerciseMedia({
  diagram,
  name,
  gender,
  avatar,
  diagramLabel,
  moveHint,
  walkHint,
  bikeHint,
}: {
  diagram: DiagramId;
  name: string;
  gender: ProtocolGender;
  avatar: FlowAvatar;
  diagramLabel: string;
  moveHint: string;
  walkHint: string;
  bikeHint: string;
}) {
  const label = `${diagramLabel}: ${name}`;
  if (!FIGURE_ALT[diagram]) {
    return (
      <FlowFigure
        diagram={diagram}
        avatar={avatar}
        gender={gender}
        label={label}
        hint={hintFor(diagram, "main", moveHint, walkHint, bikeHint)}
      />
    );
  }
  return (
    <div className="vlv-flow-duo">
      <FlowFigure
        diagram={diagram}
        avatar={avatar}
        gender={gender}
        label={label}
        hint={hintFor(diagram, "main", moveHint, walkHint, bikeHint)}
      />
      <FlowFigure
        diagram={diagram}
        avatar={avatar}
        gender={gender}
        label={label}
        hint={hintFor(diagram, "alt", moveHint, walkHint, bikeHint)}
        variant="alt"
      />
    </div>
  );
}
