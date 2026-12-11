import { Easing } from "remotion";
import type { EasingName } from "../types";

export function motionConfig(easing: EasingName): { damping: number; mass: number; stiffness: number } {
  switch (easing) {
    case "snap":
      return { damping: 18, mass: 0.45, stiffness: 190 };
    case "drift":
      return { damping: 26, mass: 1.15, stiffness: 62 };
    case "punch":
      return { damping: 9, mass: 0.55, stiffness: 170 };
    default:
      return { damping: 16, mass: 0.72, stiffness: 120 };
  }
}

export function curve(easing: EasingName): (t: number) => number {
  switch (easing) {
    case "snap":
      return Easing.out(Easing.exp);
    case "drift":
      return Easing.inOut(Easing.sin);
    case "punch":
      return Easing.out(Easing.back(1.4));
    default:
      return Easing.inOut(Easing.cubic);
  }
}

export function staggerFor(easing: EasingName): number {
  switch (easing) {
    case "snap":
    case "punch":
      return 2;
    case "drift":
      return 5;
    default:
      return 3;
  }
}
