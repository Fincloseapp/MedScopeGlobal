"use client";

import { FlowFigure } from "@/components/protocols/flow-figure";
import type { DiagramId, ProtocolGender } from "@/lib/protocols/build";
import type { FlowAvatar } from "@/lib/protocols/avatar";
import { FIGURE_ALT } from "@/lib/protocols/figure-poses";

export function ExerciseMedia({
  diagram,
  name,
  gender,
  avatar,
  diagramLabel,
  moveHint,
}: {
  diagram: DiagramId;
  name: string;
  gender: ProtocolGender;
  avatar: FlowAvatar;
  diagramLabel: string;
  moveHint: string;
}) {
  const label = `${diagramLabel}: ${name}`;
  if (!FIGURE_ALT[diagram]) {
    return <FlowFigure diagram={diagram} avatar={avatar} gender={gender} label={label} hint={moveHint} />;
  }
  return (
    <div className="vlv-flow-duo">
      <FlowFigure diagram={diagram} avatar={avatar} gender={gender} label={label} hint={moveHint} />
      <FlowFigure
        diagram={diagram}
        avatar={avatar}
        gender={gender}
        label={label}
        hint={moveHint}
        variant="alt"
      />
    </div>
  );
}
