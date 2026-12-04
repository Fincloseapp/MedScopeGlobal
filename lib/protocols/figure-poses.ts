import type { DiagramId } from "@/lib/protocols/build";

/** 2D skeletal joints for a single keyframe (viewBox ~ 0–160 × 0–200). */
export type FigureJoints = {
  head: { x: number; y: number };
  neck: { x: number; y: number };
  shoulder: { x: number; y: number };
  hip: { x: number; y: number };
  elbow: { x: number; y: number };
  wrist: { x: number; y: number };
  knee: { x: number; y: number };
  ankle: { x: number; y: number };
  toe: { x: number; y: number };
};

export type FigureProp =
  | { kind: "mat"; y: number }
  | { kind: "wall"; x: number }
  | { kind: "door"; x: number }
  | { kind: "dumbbells" }
  | { kind: "band" }
  | { kind: "towel" }
  | { kind: "bike" }
  | { kind: "none" };

/**
 * Body stance at frame A — each exercise starts in its real teaching position.
 * standing-side | standing-front | wall-or-door | supine-side | side-lying | quadruped-side | bike-side
 */
export type BodyStance =
  | "standing-side"
  | "standing-front"
  | "wall-or-door"
  | "supine-side"
  | "side-lying"
  | "quadruped-side"
  | "bike-side";

export type ViewAngle = "side" | "front" | "three-quarter" | "isometric-floor";

export type LocomotionKind = "walk" | "bike";

export type FigureClip = {
  a: FigureJoints;
  b: FigureJoints;
  prop: FigureProp;
  stance: BodyStance;
  viewAngle: ViewAngle;
  plantFeet?: boolean;
  /** Front-view: far leg stays on the A pose so only the near leg lifts. */
  stillFar?: boolean;
  /**
   * Continuous gait / pedal cycle (not A↔B pose morph).
   * Near and far limbs stay opposite so the figure actually walks or cycles.
   */
  locomotion?: LocomotionKind;
};

function J(
  hx: number,
  hy: number,
  nx: number,
  ny: number,
  sx: number,
  sy: number,
  px: number,
  py: number,
  ex: number,
  ey: number,
  wx: number,
  wy: number,
  kx: number,
  ky: number,
  ax: number,
  ay: number,
  tx: number,
  ty: number
): FigureJoints {
  return {
    head: { x: hx, y: hy },
    neck: { x: nx, y: ny },
    shoulder: { x: sx, y: sy },
    hip: { x: px, y: py },
    elbow: { x: ex, y: ey },
    wrist: { x: wx, y: wy },
    knee: { x: kx, y: ky },
    ankle: { x: ax, y: ay },
    toe: { x: tx, y: ty },
  };
}

/**
 * Stance map:
 * - standing-side: squat, hinge, calf, zone2 walk, calm walk, scapular walk, towel squeeze
 * - standing-front: standing abduction, single-leg stand (+ ankle/sitstand)
 * - wall-or-door: wall push-up, wall slide, towel door pull
 * - supine-side: glute bridge, dead bug
 * - side-lying: thoracic rotation, side-lying abduction (alt of abduct)
 * - quadruped-side: cat-camel, bird-dog
 * - bike-side: zone2 bike (alt)
 */
export const FIGURE_CLIPS: Record<DiagramId, FigureClip> = {
  squat: {
    stance: "standing-side",
    viewAngle: "side",
    plantFeet: true,
    prop: { kind: "mat", y: 166 },
    // A stand tall; B deep squat — torso ~45°, arms forward at shoulder height (male-ref-v2).
    a: J(82, 26, 82, 38, 82, 48, 82, 94, 72, 74, 74, 104, 84, 128, 80, 164, 98, 168),
    b: J(90, 56, 84, 66, 78, 74, 60, 114, 108, 72, 132, 70, 106, 130, 80, 164, 98, 168),
  },
  hinge: {
    stance: "standing-side",
    viewAngle: "side",
    plantFeet: true,
    prop: { kind: "mat", y: 166 },
    a: J(82, 26, 82, 38, 82, 48, 82, 94, 74, 72, 78, 100, 84, 128, 80, 164, 98, 168),
    b: J(126, 74, 116, 78, 106, 82, 78, 100, 112, 104, 118, 126, 92, 134, 80, 164, 98, 168),
  },
  calf: {
    stance: "standing-side",
    viewAngle: "side",
    plantFeet: false,
    prop: { kind: "mat", y: 166 },
    a: J(82, 26, 82, 38, 82, 48, 82, 94, 74, 72, 78, 100, 84, 128, 80, 164, 98, 168),
    b: J(82, 12, 82, 24, 82, 34, 82, 80, 70, 56, 74, 82, 86, 114, 90, 148, 106, 166),
  },
  walk: {
    stance: "standing-side",
    viewAngle: "side",
    plantFeet: false,
    locomotion: "walk",
    prop: { kind: "none" },
    // Keyframes kept for lab freezes / motion arcs; live loop uses locomotionPair().
    a: J(88, 28, 88, 40, 86, 50, 88, 94, 102, 72, 112, 98, 68, 128, 56, 164, 70, 168),
    b: J(88, 26, 88, 38, 86, 48, 88, 94, 74, 74, 64, 100, 110, 122, 124, 160, 140, 164),
  },
  interval: {
    stance: "standing-side",
    viewAngle: "side",
    plantFeet: false,
    prop: { kind: "none" },
    a: J(68, 30, 68, 42, 70, 52, 74, 96, 88, 74, 92, 102, 58, 120, 50, 158, 66, 164),
    b: J(112, 22, 112, 34, 110, 44, 104, 90, 92, 58, 88, 82, 122, 112, 132, 148, 148, 152),
  },
  carry: {
    stance: "standing-side",
    viewAngle: "side",
    plantFeet: false,
    prop: { kind: "none" },
    a: J(74, 26, 74, 38, 74, 48, 74, 94, 66, 70, 62, 96, 70, 128, 66, 164, 82, 168),
    b: J(106, 26, 106, 38, 106, 48, 104, 94, 96, 68, 92, 94, 112, 126, 116, 164, 132, 168),
  },
  grip: {
    stance: "standing-side",
    viewAngle: "side",
    plantFeet: true,
    prop: { kind: "towel" },
    a: J(86, 26, 86, 38, 86, 48, 86, 94, 70, 70, 58, 92, 84, 128, 80, 164, 98, 168),
    b: J(86, 26, 86, 38, 86, 48, 86, 94, 78, 66, 74, 86, 84, 128, 80, 164, 98, 168),
  },
  zone2: {
    stance: "standing-side",
    viewAngle: "side",
    plantFeet: false,
    locomotion: "walk",
    prop: { kind: "none" },
    a: J(88, 28, 88, 40, 86, 50, 88, 94, 102, 72, 112, 98, 68, 128, 56, 164, 70, 168),
    b: J(88, 26, 88, 38, 86, 48, 88, 94, 74, 74, 64, 100, 110, 122, 124, 160, 140, 164),
  },
  balance: {
    stance: "standing-front",
    viewAngle: "front",
    plantFeet: false,
    stillFar: true,
    prop: { kind: "mat", y: 166 },
    a: J(80, 26, 80, 38, 80, 48, 80, 94, 58, 70, 50, 100, 68, 128, 66, 164, 78, 168),
    b: J(80, 26, 80, 38, 80, 48, 80, 94, 58, 70, 50, 100, 104, 96, 108, 72, 112, 68),
  },
  sitstand: {
    stance: "standing-front",
    viewAngle: "front",
    plantFeet: true,
    prop: { kind: "mat", y: 166 },
    a: J(80, 74, 80, 86, 80, 94, 80, 118, 62, 110, 54, 128, 66, 144, 64, 164, 78, 168),
    b: J(80, 26, 80, 38, 80, 48, 80, 94, 58, 70, 50, 100, 68, 128, 66, 164, 78, 168),
  },
  press: {
    stance: "wall-or-door",
    viewAngle: "side",
    plantFeet: true,
    prop: { kind: "wall", x: 12 },
    // A long lean, arms straight; B elbows bend, chest toward wall (female-ref-v2 wall push-up).
    a: J(72, 54, 64, 64, 54, 72, 100, 108, 38, 76, 24, 74, 110, 132, 122, 164, 106, 168),
    b: J(48, 78, 44, 88, 38, 96, 92, 118, 30, 100, 22, 96, 108, 138, 122, 164, 106, 168),
  },
  ankle: {
    stance: "standing-front",
    viewAngle: "front",
    plantFeet: false,
    prop: { kind: "mat", y: 166 },
    a: J(80, 26, 80, 38, 80, 48, 80, 94, 58, 70, 50, 100, 70, 130, 68, 164, 82, 168),
    b: J(80, 26, 80, 38, 80, 48, 80, 94, 58, 70, 50, 100, 78, 132, 96, 156, 112, 154),
  },
  wallslide: {
    stance: "wall-or-door",
    viewAngle: "side",
    plantFeet: true,
    prop: { kind: "wall", x: 58 },
    a: J(92, 28, 88, 40, 84, 50, 86, 96, 70, 38, 62, 22, 84, 130, 80, 164, 96, 168),
    b: J(92, 28, 88, 40, 84, 50, 86, 96, 68, 80, 58, 106, 84, 130, 80, 164, 96, 168),
  },
  row: {
    stance: "wall-or-door",
    viewAngle: "side",
    plantFeet: true,
    prop: { kind: "door", x: 22 },
    a: J(114, 52, 106, 62, 98, 72, 88, 104, 74, 78, 48, 80, 82, 136, 74, 164, 58, 168),
    b: J(116, 50, 108, 60, 100, 70, 90, 104, 104, 64, 116, 58, 84, 136, 74, 164, 58, 168),
  },
  bridge: {
    stance: "supine-side",
    viewAngle: "side",
    plantFeet: true,
    prop: { kind: "mat", y: 124 },
    // A supine knees bent; B hips lift to knee–shoulder line (male-ref-v2 glute bridge).
    a: J(38, 114, 52, 114, 68, 116, 106, 122, 84, 114, 100, 118, 130, 100, 150, 120, 162, 118),
    b: J(40, 108, 54, 102, 70, 98, 118, 72, 90, 94, 110, 96, 136, 92, 150, 120, 162, 118),
  },
  deadbug: {
    stance: "supine-side",
    viewAngle: "side",
    plantFeet: false,
    prop: { kind: "mat", y: 120 },
    a: J(38, 108, 52, 108, 68, 108, 104, 114, 84, 86, 98, 66, 126, 96, 142, 108, 152, 104),
    b: J(38, 108, 52, 108, 68, 108, 104, 114, 46, 104, 22, 102, 128, 108, 158, 96, 172, 94),
  },
  thoracic: {
    stance: "side-lying",
    viewAngle: "isometric-floor",
    plantFeet: true,
    stillFar: true,
    prop: { kind: "mat", y: 148 },
    a: J(46, 104, 60, 102, 74, 100, 104, 112, 94, 96, 116, 100, 122, 128, 140, 148, 154, 146),
    b: J(46, 100, 60, 100, 76, 98, 104, 112, 112, 72, 134, 48, 122, 128, 140, 148, 154, 146),
  },
  abduct: {
    stance: "standing-front",
    viewAngle: "front",
    plantFeet: false,
    stillFar: true,
    prop: { kind: "mat", y: 166 },
    a: J(80, 26, 80, 38, 80, 48, 80, 94, 58, 70, 50, 100, 68, 128, 66, 164, 78, 168),
    b: J(80, 26, 80, 38, 80, 48, 80, 94, 58, 70, 50, 100, 118, 118, 136, 146, 150, 144),
  },
  catcamel: {
    stance: "quadruped-side",
    viewAngle: "side",
    plantFeet: true,
    prop: { kind: "mat", y: 152 },
    a: J(124, 112, 114, 108, 104, 108, 78, 112, 112, 128, 122, 150, 78, 132, 64, 152, 50, 154),
    b: J(134, 82, 120, 92, 106, 100, 78, 116, 114, 112, 124, 148, 78, 134, 64, 154, 50, 156),
  },
  bird: {
    stance: "quadruped-side",
    viewAngle: "side",
    plantFeet: true,
    stillFar: true,
    prop: { kind: "mat", y: 150 },
    a: J(128, 100, 118, 102, 108, 104, 80, 106, 116, 124, 126, 150, 80, 130, 66, 150, 52, 152),
    b: J(140, 92, 128, 94, 116, 96, 86, 104, 138, 92, 158, 90, 52, 98, 32, 96, 20, 96),
  },
};

/** Second teaching view for exercises whose name is “or” (stand/side, walk/bike). */
export const FIGURE_ALT: Partial<Record<DiagramId, FigureClip>> = {
  abduct: {
    stance: "side-lying",
    viewAngle: "isometric-floor",
    plantFeet: true,
    stillFar: true,
    prop: { kind: "mat", y: 148 },
    a: J(44, 108, 58, 106, 74, 104, 104, 114, 92, 92, 108, 86, 122, 130, 140, 148, 154, 146),
    b: J(44, 108, 58, 106, 74, 104, 104, 114, 92, 92, 108, 86, 118, 96, 132, 72, 144, 66),
  },
  zone2: {
    stance: "bike-side",
    viewAngle: "side",
    plantFeet: false,
    locomotion: "bike",
    prop: { kind: "bike" },
    // Lab freezes only — live loop uses locomotionPair(); wrists on bars, natural knees.
    a: J(100, 62, 96, 74, 92, 84, 84, 122, 103, 100, 117, 97, 100, 136, 110, 152, 116, 155),
    b: J(100, 62, 96, 74, 92, 84, 84, 122, 103, 100, 117, 97, 96, 140, 82, 152, 76, 155),
  },
};

export function mixJoints(a: FigureJoints, b: FigureJoints, t: number): FigureJoints {
  const keys = Object.keys(a) as (keyof FigureJoints)[];
  const out = {} as FigureJoints;
  for (const key of keys) {
    out[key] = {
      x: a[key].x + (b[key].x - a[key].x) * t,
      y: a[key].y + (b[key].y - a[key].y) * t,
    };
  }
  return out;
}

export function mixJointsPlanted(
  a: FigureJoints,
  b: FigureJoints,
  t: number,
  plantFeet: boolean
): FigureJoints {
  const mixed = mixJoints(a, b, t);
  if (!plantFeet) return mixed;
  return { ...mixed, ankle: { ...a.ankle }, toe: { ...a.toe } };
}

export function cubicBezierEase(t: number, x1 = 0.4, y1 = 0, x2 = 0.2, y2 = 1): number {
  let u = t;
  for (let i = 0; i < 6; i += 1) {
    const cx = 3 * x1;
    const bx = 3 * (x2 - x1) - cx;
    const ax = 1 - cx - bx;
    const x = ((ax * u + bx) * u + cx) * u - t;
    const dx = (3 * ax * u + 2 * bx) * u + cx;
    if (Math.abs(dx) < 1e-6) break;
    u -= x / dx;
  }
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  return ((ay * u + by) * u + cy) * u;
}

/** A→B with ~0.6s hold at B. */
export function phaseFromClock(elapsedMs: number): number {
  const go = 1050;
  const holdB = 600;
  const back = 1050;
  const holdA = 350;
  const total = go + holdB + back + holdA;
  const c = ((elapsedMs % total) + total) % total;
  if (c < go) return cubicBezierEase(c / go);
  if (c < go + holdB) return 1;
  if (c < go + holdB + back) return 1 - cubicBezierEase((c - go - holdB) / back);
  return 0;
}

/** Continuous 0→1 loop for walk / bike (no A↔B holds that look like posing). */
export function locomotionPhaseFromClock(elapsedMs: number, kind: LocomotionKind = "walk"): number {
  // Readable tempo — clear stride / pedal without looking frantic.
  const period = kind === "bike" ? 2000 : 1500;
  return (((elapsedMs % period) + period) % period) / period;
}

/**
 * Never freeze / SSR at phase 0 or 0.5 — those frames put both ankles under the hip
 * (sagittal “pass”) and read as glued legs / shuffle. Mid-stride is the readable pose.
 */
export const LOCOMOTION_REST_PHASE = 0.22;

export const BIKE_CRANK = { x: 96, y: 158 };
/** Short crank + saddle height sized so knee stays ~70–155° all cycle. */
export const BIKE_PEDAL_R = 11;
export const WALK_GROUND_Y = 166;

function pt(x: number, y: number) {
  return { x, y };
}

/** Hip→ankle reach limits for a readable 2D knee (≈70–165° interior). */
function reachLimits(thigh: number, shin: number) {
  const maxReach = thigh + shin - 2.8;
  const minFlex = Math.cos((72 * Math.PI) / 180);
  const minReach = Math.sqrt(
    Math.max(0, thigh * thigh + shin * shin - 2 * thigh * shin * minFlex)
  );
  return { maxReach, minReach };
}

/**
 * Side-view leg IK (figure faces +x).
 * Clamps reach so knees never hyperextend or fold acute (“lamou nohy”);
 * picks the anterior solution so joints never break backward.
 */
function solveKnee(
  hip: { x: number; y: number },
  ankle: { x: number; y: number },
  thigh: number,
  shin: number
): { x: number; y: number } {
  const dx = ankle.x - hip.x;
  const dy = ankle.y - hip.y;
  const dist = Math.hypot(dx, dy) || 0.001;
  const { maxReach, minReach } = reachLimits(thigh, shin);
  const reach = Math.min(maxReach, Math.max(minReach, dist));
  const ux = dx / dist;
  const uy = dy / dist;
  const cosA = (thigh * thigh + reach * reach - shin * shin) / (2 * thigh * reach);
  const a = Math.acos(Math.max(-1, Math.min(1, cosA)));
  const base = Math.atan2(uy, ux);
  const k1 = pt(hip.x + Math.cos(base - a) * thigh, hip.y + Math.sin(base - a) * thigh);
  const k2 = pt(hip.x + Math.cos(base + a) * thigh, hip.y + Math.sin(base + a) * thigh);
  // Near-straight: stay close to the hip–ankle chord (avoids a popped / hyperextended look).
  // Flexed: keep the anterior (higher-x) knee so the joint never folds backward.
  if (a < 0.28) {
    const mid = pt(hip.x + ux * thigh * 0.92, hip.y + uy * thigh * 0.92);
    const d1 = Math.hypot(k1.x - mid.x, k1.y - mid.y);
    const d2 = Math.hypot(k2.x - mid.x, k2.y - mid.y);
    return d1 <= d2 ? k1 : k2;
  }
  if (Math.abs(k1.x - k2.x) < 0.4) return k1.y >= k2.y ? k1 : k2;
  return k1.x >= k2.x ? k1 : k2;
}

/** Place ankle on the hip→target ray at a reach the IK can solve naturally. */
function clampAnkle(
  hip: { x: number; y: number },
  target: { x: number; y: number },
  thigh: number,
  shin: number
): { x: number; y: number } {
  const dx = target.x - hip.x;
  const dy = target.y - hip.y;
  const dist = Math.hypot(dx, dy) || 0.001;
  const { maxReach, minReach } = reachLimits(thigh, shin);
  const reach = Math.min(maxReach, Math.max(minReach, dist));
  return pt(hip.x + (dx / dist) * reach, hip.y + (dy / dist) * reach);
}

function walkLimb(
  hip: { x: number; y: number },
  shoulder: { x: number; y: number },
  phase: number
): Pick<FigureJoints, "elbow" | "wrist" | "knee" | "ankle" | "toe"> {
  const a = phase * Math.PI * 2;
  const swing = Math.sin(a);
  const stance = Math.max(0, Math.cos(a));
  const flight = Math.pow(Math.max(0, -Math.cos(a)), 1.05);
  // Fixed bone lengths — mid-swing shortening made knees spike / look broken.
  const thigh = 36;
  const shin = 34;
  const stride = 34;
  const target = pt(
    hip.x + swing * stride,
    WALK_GROUND_Y - 1.4 - flight * 18 + stance * 0.5
  );
  const ankle = clampAnkle(hip, target, thigh, shin);
  const knee = solveKnee(hip, ankle, thigh, shin);
  const toe = pt(ankle.x + 12 + swing * 3 - flight * 2, ankle.y + 2.4 - flight * 3);
  const arm = -swing;
  const wrist = pt(shoulder.x + arm * 20, shoulder.y + 44 + Math.abs(arm) * 2);
  const elbow = pt(shoulder.x + arm * 10 + 2, shoulder.y + 22 + Math.abs(arm) * 2);
  return { elbow, wrist, knee, ankle, toe };
}

function bikeLimb(
  hip: { x: number; y: number },
  phase: number
): Pick<FigureJoints, "knee" | "ankle" | "toe"> {
  const a = phase * Math.PI * 2;
  const pedal = pt(
    BIKE_CRANK.x + Math.cos(a) * BIKE_PEDAL_R,
    BIKE_CRANK.y + Math.sin(a) * BIKE_PEDAL_R
  );
  const thigh = 32;
  const shin = 30;
  const ankle = clampAnkle(hip, pedal, thigh, shin);
  const knee = solveKnee(hip, ankle, thigh, shin);
  const toe = pt(ankle.x + Math.cos(a) * 4.5, ankle.y + Math.sin(a) * 1.8 + 1.2);
  return { knee, ankle, toe };
}

/** Front handlebar grip (bike faces right — wrists on these bars). */
export const BIKE_BAR = { x: 118, y: 96 };

/** Elbows drop, forearms reach forward onto the bars — never folded back to the hips. */
function bikeHands(shoulder: { x: number; y: number }): Pick<FigureJoints, "elbow" | "wrist"> {
  const wrist = pt(BIKE_BAR.x, BIKE_BAR.y + 1);
  // Clear forward shelf: elbow well ahead of shoulder, then straightish to the bar.
  const elbow = pt(shoulder.x + 14, shoulder.y + 12);
  return { elbow, wrist };
}

/**
 * Near + far poses for continuous locomotion.
 * Far limbs run half a cycle ahead so the figure walks / pedals instead of sliding one silhouette.
 */
export function locomotionPair(
  kind: LocomotionKind,
  t: number
): { near: FigureJoints; far: FigureJoints } {
  const phase = ((t % 1) + 1) % 1;
  const a = phase * Math.PI * 2;
  if (kind === "bike") {
    // Seated bob — lean into the bars; saddle height keeps knees in a natural arc.
    const bob = Math.sin(a * 2) * 0.4;
    const head = pt(102, 58 + bob);
    const neck = pt(98, 70 + bob);
    const shoulder = pt(94, 80 + bob);
    const hip = pt(90, 112 + bob * 0.25);
    const hands = bikeHands(shoulder);
    const nearLeg = bikeLimb(hip, phase);
    const farLeg = bikeLimb(hip, phase + 0.5);
    const near: FigureJoints = { head, neck, shoulder, hip, ...hands, ...nearLeg };
    const far: FigureJoints = {
      head: pt(head.x - 2.2, head.y + 0.9),
      neck: pt(neck.x - 2.2, neck.y + 0.9),
      shoulder: pt(shoulder.x - 2.2, shoulder.y + 0.9),
      hip: pt(hip.x - 2.2, hip.y + 0.9),
      // Far hand also on the bar — slight depth only, still ahead of the shoulder.
      elbow: pt(hands.elbow.x - 2.2, hands.elbow.y + 1),
      wrist: pt(hands.wrist.x - 2.4, hands.wrist.y + 1.1),
      knee: pt(farLeg.knee.x - 3.2, farLeg.knee.y + 1.2),
      ankle: pt(farLeg.ankle.x - 3.2, farLeg.ankle.y + 1.2),
      toe: pt(farLeg.toe.x - 3.2, farLeg.toe.y + 1.2),
    };
    return { near, far };
  }

  // Vertical bob (2× step) + light forward lean — walking, not sliding.
  const bob = (1 - Math.cos(2 * a)) * 1.1;
  const lean = Math.sin(a) * 1.2;
  const head = pt(88 + lean * 0.35, 24 + bob);
  const neck = pt(88 + lean * 0.4, 36 + bob);
  const shoulder = pt(86 + lean * 0.55, 46 + bob);
  const hip = pt(88 + lean * 0.2, 94 + bob * 0.4);
  const nearLimb = walkLimb(hip, shoulder, phase);
  const farLimb = walkLimb(hip, shoulder, phase + 0.5);
  const near: FigureJoints = { head, neck, shoulder, hip, ...nearLimb };
  const far: FigureJoints = {
    head: pt(head.x - 2.4, head.y + 1),
    neck: pt(neck.x - 2.4, neck.y + 1),
    shoulder: pt(shoulder.x - 2.4, shoulder.y + 1),
    hip: pt(hip.x - 2.4, hip.y + 1),
    elbow: pt(farLimb.elbow.x - 3, farLimb.elbow.y + 1.1),
    wrist: pt(farLimb.wrist.x - 3, farLimb.wrist.y + 1.1),
    knee: pt(farLimb.knee.x - 3.4, farLimb.knee.y + 1.2),
    ankle: pt(farLimb.ankle.x - 3.4, farLimb.ankle.y + 1.2),
    toe: pt(farLimb.toe.x - 3.4, farLimb.toe.y + 1.2),
  };
  return { near, far };
}

/** Crank arm endpoints for the rotating bike prop (near pedal phase). */
export function bikeCrankEnds(phase: number): { ax: number; ay: number; bx: number; by: number } {
  const a = (((phase % 1) + 1) % 1) * Math.PI * 2;
  return {
    ax: BIKE_CRANK.x + Math.cos(a) * BIKE_PEDAL_R,
    ay: BIKE_CRANK.y + Math.sin(a) * BIKE_PEDAL_R,
    bx: BIKE_CRANK.x + Math.cos(a + Math.PI) * BIKE_PEDAL_R,
    by: BIKE_CRANK.y + Math.sin(a + Math.PI) * BIKE_PEDAL_R,
  };
}
