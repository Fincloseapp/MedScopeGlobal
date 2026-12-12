import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill } from "remotion";
import { gradeFilter } from "../variation";
import type { Grade } from "../types";
import { Grain } from "./Grain";

export const Stage: React.FC<{ bg: string; grade: Grade; seed: number; children: ReactNode }> = ({
  bg,
  grade,
  seed,
  children,
}) => (
  <AbsoluteFill style={{ background: bg, overflow: "hidden" }}>
    <AbsoluteFill style={{ filter: gradeFilter(grade) }}>{children}</AbsoluteFill>
    <Grain seed={seed} />
  </AbsoluteFill>
);

export const full: CSSProperties = { position: "absolute", inset: 0 };
