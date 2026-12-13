import { useCallback } from "react";
import { paintFire, paintSprout } from "../motion/paint";
import type { RitualMode } from "../types";

export const RitualCanvas: React.FC<{
  mode: RitualMode;
  frame: number;
  seed: number;
  progress: number;
  ember: string;
  gold: string;
  leaf: string;
  width?: number;
  height?: number;
}> = ({ mode, frame, seed, progress, ember, gold, leaf, width = 820, height = 860 }) => {
  const paint = useCallback(
    (node: HTMLCanvasElement | null) => {
      if (!node) return;
      const ctx = node.getContext("2d");
      if (!ctx) return;
      if (mode === "wish") paintSprout(ctx, node.width, node.height, frame, seed, progress, gold, leaf);
      else paintFire(ctx, node.width, node.height, frame, seed, progress, ember, gold);
    },
    [ember, frame, gold, leaf, mode, progress, seed],
  );
  return <canvas ref={paint} width={width} height={height} style={{ width: "100%", height: "100%", display: "block" }} />;
};
