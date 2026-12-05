"use client";

import { useEffect, useId, useMemo, useRef } from "react";
import type { DiagramId, ProtocolGender } from "@/lib/protocols/build";
import { avatarColors, type FlowAvatar } from "@/lib/protocols/avatar";
import {
  bikeCrankEnds,
  FIGURE_ALT,
  FIGURE_CLIPS,
  locomotionPair,
  locomotionPhaseFromClock,
  LOCOMOTION_REST_PHASE,
  mixJointsPlanted,
  phaseFromClock,
  WALK_GROUND_Y,
  type BodyStance,
  type FigureJoints,
  type FigureProp,
} from "@/lib/protocols/figure-poses";

type Pt = { x: number; y: number };

const INK = "#2f3942";
const PAPER = "#fbfcfd";
const ARROW = "#8ea4b6";
const BOTTOM = "#2a3138";
/** Charcoal shorts for male instructional sheets (male-60-realistic-v2). */
const SHORTS_MALE = "#3a4149";
/** Bright school-illustration sneaker — stay off warm gray that reads as sock. */
const SHOE = "#ffffff";
const SHOE_SOLE = "#e6ebe8";
type Metrics = {
  male: boolean;
  headRx: number;
  headRy: number;
  thigh: number;
  calf: number;
  upper: number;
  lower: number;
  torso: number;
  sleeve: number;
};

type Seg = { d: string; fill: string; opacity: number; stroke: string; sw: number };

type Rib = { x: number; y: number; r: number };

function n2(n: number) {
  return n.toFixed(2);
}

function arcTo(center: Pt, from: Pt, to: Pt, r: number) {
  if (Math.hypot(to.x - from.x, to.y - from.y) < 0.35) return "";
  const cross = (from.x - center.x) * (to.y - center.y) - (from.y - center.y) * (to.x - center.x);
  const sweep = cross >= 0 ? 1 : 0;
  return `A${n2(r)} ${n2(r)} 0 0 ${sweep} ${n2(to.x)} ${n2(to.y)}`;
}

function capTo(center: Pt, from: Pt, to: Pt, r: number, awayFrom: Pt) {
  const fx = center.x - awayFrom.x;
  const fy = center.y - awayFrom.y;
  const fl = Math.hypot(fx, fy) || 1;
  const px = center.x + (fx / fl) * r;
  const py = center.y + (fy / fl) * r;
  const cross = (from.x - center.x) * (py - center.y) - (from.y - center.y) * (px - center.x);
  const sweep = cross >= 0 ? 1 : 0;
  return `A${n2(r)} ${n2(r)} 0 0 ${sweep} ${n2(to.x)} ${n2(to.y)}`;
}

/** One filled silhouette. Joints share a radius, so the outline is tangent — no wedge, notch, or point. */
function ribbon(raw: Rib[]): string {
  const pts = raw.filter((p, i) => i === 0 || Math.hypot(p.x - raw[i - 1].x, p.y - raw[i - 1].y) > 0.45);
  if (pts.length < 2) {
    const p = raw[0];
    const rr = Math.max(0.6, p.r);
    return `M${n2(p.x - rr)} ${n2(p.y)} a${n2(rr)} ${n2(rr)} 0 1 0 ${n2(rr * 2)} 0 a${n2(rr)} ${n2(rr)} 0 1 0 ${n2(-rr * 2)} 0`;
  }
  const left: { a: Pt; b: Pt }[] = [];
  const right: { a: Pt; b: Pt }[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    left.push({
      a: { x: a.x + nx * a.r, y: a.y + ny * a.r },
      b: { x: b.x + nx * b.r, y: b.y + ny * b.r },
    });
    right.push({
      a: { x: a.x - nx * a.r, y: a.y - ny * a.r },
      b: { x: b.x - nx * b.r, y: b.y - ny * b.r },
    });
  }
  const last = pts.length - 1;
  let d = `M${n2(left[0].a.x)} ${n2(left[0].a.y)}`;
  for (let i = 0; i < left.length; i++) {
    d += ` L${n2(left[i].b.x)} ${n2(left[i].b.y)}`;
    if (i < left.length - 1) d += ` ${arcTo(pts[i + 1], left[i].b, left[i + 1].a, pts[i + 1].r)}`;
  }
  d += ` ${capTo(pts[last], left[last - 1].b, right[last - 1].b, pts[last].r, pts[last - 1])}`;
  for (let i = right.length - 1; i >= 0; i--) {
    d += ` L${n2(right[i].a.x)} ${n2(right[i].a.y)}`;
    if (i > 0) d += ` ${arcTo(pts[i], right[i].a, right[i - 1].b, pts[i].r)}`;
  }
  d += ` ${capTo(pts[0], right[0].a, left[0].a, pts[0].r, pts[1])}Z`;
  return d;
}

function inset(pts: Rib[], fx: number, fy: number, shrinkExtra = 0.3): Rib[] {
  return pts.map((p) => {
    const dx = fx * p.r;
    const dy = fy * p.r;
    const shrink = Math.hypot(dx, dy) + p.r * shrinkExtra;
    return { x: p.x + dx, y: p.y + dy, r: Math.max(0.28, p.r - shrink) };
  });
}

/**
 * Modeled volume: soft underside shadow + restrained highlight.
 * Keep highlight opacity very low so hip/joint bulbs never flash a white crescent.
 */
function part(pts: Rib[], fill: string, opacity = 1): Seg[] {
  return [
    { d: ribbon(pts), fill, opacity, stroke: INK, sw: 1.05 },
    { d: ribbon(inset(pts, 0.24, 0.4, 0.2)), fill: "#1a120e", opacity: opacity * 0.22, stroke: "none", sw: 0 },
    { d: ribbon(inset(pts, -0.16, -0.2, 0.48)), fill: "#fff8f2", opacity: opacity * 0.08, stroke: "none", sw: 0 },
  ];
}

type Frame = {
  segs: Seg[];
  torso: string;
  neck: string;
  fold: string;
  head: Pt;
  ear: Pt;
  earOpacity: number;
  hair: string;
  tail: string;
  tailOpacity: number;
  beard: string;
  beardOpacity: number;
  eye: Pt;
  eyeHi: Pt;
  eye2: Pt;
  eye2Opacity: number;
  brow: string;
  nose: string;
  mouth: string;
  jaw: string;
  jawOpacity: number;
  hand: Pt;
  handFar: Pt;
  shadow: Pt;
  cloth: string;
  clothOpacity: number;
  hem: string;
  cuff: string;
};

function shade(hex: string, amount: number) {
  const n = hex.replace("#", "");
  if (n.length !== 6) return hex;
  const ch = (i: number) =>
    Math.max(0, Math.min(255, parseInt(n.slice(i, i + 2), 16) + amount))
      .toString(16)
      .padStart(2, "0");
  return `#${ch(0)}${ch(2)}${ch(4)}`;
}

function darkenPct(hex: string, pct: number) {
  const n = hex.replace("#", "");
  if (n.length !== 6) return hex;
  const f = 1 - pct;
  const ch = (i: number) =>
    Math.max(0, Math.min(255, Math.round(parseInt(n.slice(i, i + 2), 16) * f)))
      .toString(16)
      .padStart(2, "0");
  return `#${ch(0)}${ch(2)}${ch(4)}`;
}

function metricsFor(gender: ProtocolGender): Metrics {
  const male = gender === "male";
  return {
    male,
    // Fuller male proportions closer to male-60-realistic-v2 instructional panels.
    headRx: male ? 12.4 : 11.1,
    headRy: male ? 13.9 : 12.6,
    thigh: male ? 7.9 : 6.6,
    calf: male ? 5.4 : 4.6,
    upper: male ? 5.35 : 4.4,
    lower: male ? 4.0 : 3.3,
    torso: male ? 13.0 : 10.6,
    sleeve: male ? 6.5 : 5.4,
  };
}

function lineD(a: Pt, b: Pt) {
  return `M${a.x.toFixed(2)} ${a.y.toFixed(2)} L${b.x.toFixed(2)} ${b.y.toFixed(2)}`;
}

function lerp(a: Pt, b: Pt, t: number): Pt {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function faceOf(j: FigureJoints, stance: BodyStance): number {
  if (stance === "standing-front") return 0;
  return j.toe.x + 1 < j.ankle.x ? -1 : 1;
}

function farPoint(p: Pt, j: FigureJoints, stance: BodyStance, face: number): Pt {
  if (stance === "standing-front") {
    const mid = j.shoulder.x || 80;
    return { x: mid * 2 - p.x, y: p.y + 0.4 };
  }
  if (stance === "supine-side") return { x: p.x - face * 0.8, y: p.y + 1.1 };
  if (stance === "side-lying" || stance === "quadruped-side") return { x: p.x - face * 0.7, y: p.y + 1.6 };
  return { x: p.x - face * 0.8, y: p.y + 0.6 };
}

function farJoints(j: FigureJoints, stance: BodyStance, face: number): FigureJoints {
  const out = {} as FigureJoints;
  (Object.keys(j) as (keyof FigureJoints)[]).forEach((key) => {
    out[key] = farPoint(j[key], j, stance, face);
  });
  return out;
}

function hairCap(h: Pt, rx: number, ry: number, male: boolean, face: number): string {
  const x = h.x;
  const y = h.y;
  if (face === 0) {
    return [
      `M${x - rx * 0.98} ${y + ry * 0.06}`,
      `C${x - rx * 1.1} ${y - ry * 0.7} ${x - rx * 0.4} ${y - ry * 1.3} ${x} ${y - ry * 1.32}`,
      `C${x + rx * 0.4} ${y - ry * 1.3} ${x + rx * 1.1} ${y - ry * 0.7} ${x + rx * 0.98} ${y + ry * 0.06}`,
      `C${x + rx * 0.68} ${y - ry * 0.22} ${x + rx * 0.2} ${y - ry * 0.08} ${x} ${y - ry * 0.04}`,
      `C${x - rx * 0.2} ${y - ry * 0.08} ${x - rx * 0.68} ${y - ry * 0.22} ${x - rx * 0.98} ${y + ry * 0.06}Z`,
    ].join(" ");
  }
  const f = face;
  if (male) {
    // Short full crown crop (not balding) — male-ref-v2.
    return [
      `M${x + f * rx * 0.62} ${y - ry * 0.02}`,
      `C${x + f * rx * 0.28} ${y - ry * 0.55} ${x + f * rx * 0.08} ${y - ry * 1.18} ${x - f * rx * 0.35} ${y - ry * 1.22}`,
      `C${x - f * rx * 0.82} ${y - ry * 1.18} ${x - f * rx * 1.12} ${y - ry * 0.55} ${x - f * rx * 1.06} ${y + ry * 0.22}`,
      `C${x - f * rx * 0.98} ${y + ry * 0.48} ${x - f * rx * 0.7} ${y + ry * 0.5} ${x - f * rx * 0.52} ${y + ry * 0.28}`,
      `C${x - f * rx * 0.72} ${y - ry * 0.02} ${x - f * rx * 0.7} ${y - ry * 0.42} ${x - f * rx * 0.08} ${y - ry * 0.48}`,
      `C${x + f * rx * 0.22} ${y - ry * 0.52} ${x + f * rx * 0.42} ${y - ry * 0.28} ${x + f * rx * 0.62} ${y - ry * 0.02}Z`,
    ].join(" ");
  }
  return [
    `M${x + f * rx * 0.42} ${y - ry * 0.14}`,
    `C${x + f * rx * 0.04} ${y - ry * 0.66} ${x - f * rx * 0.2} ${y - ry * 1.26} ${x - f * rx * 0.6} ${y - ry * 1.18}`,
    `C${x - f * rx * 1.0} ${y - ry * 1.02} ${x - f * rx * 1.14} ${y - ry * 0.26} ${x - f * rx * 0.98} ${y + ry * 0.32}`,
    `C${x - f * rx * 0.84} ${y + ry * 0.54} ${x - f * rx * 0.4} ${y + ry * 0.24} ${x - f * rx * 0.22} ${y - ry * 0.02}`,
    `C${x - f * rx * 0.02} ${y - ry * 0.4} ${x + f * rx * 0.16} ${y - ry * 0.5} ${x + f * rx * 0.42} ${y - ry * 0.14}Z`,
  ].join(" ");
}

function ponytail(h: Pt, rx: number, ry: number, face: number): string {
  const back = face === 0 ? -1 : -face;
  // Mid-height ponytail like female-ref-v2.
  const x = h.x + back * rx * 0.46;
  const y = h.y - ry * 0.28;
  return [
    `M${x - back * rx * 0.1} ${y}`,
    `C${x + back * rx * 0.04} ${y + ry * 0.32} ${x + back * rx * 0.52} ${y + ry * 0.9} ${x + back * rx * 0.82} ${y + ry * 1.78}`,
    `C${x + back * rx * 1.1} ${y + ry * 2.4} ${x + back * rx * 0.32} ${y + ry * 2.2} ${x + back * rx * 0.1} ${y + ry * 1.5}`,
    `C${x - back * rx * 0.06} ${y + ry * 0.72} ${x - back * rx * 0.14} ${y + ry * 0.16} ${x - back * rx * 0.1} ${y}Z`,
  ].join(" ");
}

function beardPath(h: Pt, rx: number, ry: number, face: number): string {
  if (face === 0) {
    return [
      `M${h.x - rx * 0.52} ${h.y + ry * 0.18}`,
      `Q${h.x - rx * 0.3} ${h.y + ry * 0.88} ${h.x} ${h.y + ry * 1.04}`,
      `Q${h.x + rx * 0.3} ${h.y + ry * 0.88} ${h.x + rx * 0.52} ${h.y + ry * 0.18}`,
      `Q${h.x + rx * 0.2} ${h.y + ry * 0.7} ${h.x} ${h.y + ry * 0.78}`,
      `Q${h.x - rx * 0.2} ${h.y + ry * 0.7} ${h.x - rx * 0.52} ${h.y + ry * 0.18}Z`,
    ].join(" ");
  }
  const f = face;
  // Fuller short beard + cheek sideburn like male-ref-v2.
  const chin = `${h.x + f * rx * 0.28} ${h.y + ry * 1.02}`;
  return [
    `M${h.x - f * rx * 0.38} ${h.y + ry * 0.28}`,
    `Q${h.x - f * rx * 0.04} ${h.y + ry * 1.08} ${chin}`,
    `Q${h.x + f * rx * 0.62} ${h.y + ry * 0.82} ${h.x + f * rx * 0.72} ${h.y + ry * 0.48}`,
    `Q${h.x + f * rx * 0.5} ${h.y + ry * 0.72} ${h.x + f * rx * 0.22} ${h.y + ry * 0.82}`,
    `Q${h.x} ${h.y + ry * 0.78} ${h.x - f * rx * 0.38} ${h.y + ry * 0.28}Z`,
    `M${h.x + f * rx * 0.55} ${h.y + ry * 0.1}`,
    `Q${h.x + f * (rx + 1.5)} ${h.y + ry * 0.26} ${h.x + f * rx * 0.78} ${h.y + ry * 0.44}`,
    `Q${h.x + f * rx * 0.92} ${h.y + ry * 0.26} ${h.x + f * rx * 0.55} ${h.y + ry * 0.1}Z`,
  ].join(" ");
}

function nosePath(h: Pt, rx: number, ry: number, face: number): string {
  if (face === 0) {
    return [
      `M${h.x - 1.45} ${h.y}`,
      `Q${h.x} ${h.y + ry * 0.24} ${h.x + 1.45} ${h.y + 0.05}`,
      `Q${h.x} ${h.y + ry * 0.16} ${h.x - 1.45} ${h.y}Z`,
    ].join(" ");
  }
  const f = face;
  const y = h.y + ry * 0.02;
  // Soft school-illustration profile nose — short tip, not a comic beak.
  return [
    `M${h.x + f * rx * 0.42} ${y - ry * 0.18}`,
    `C${h.x + f * rx * 0.58} ${y - ry * 0.04} ${h.x + f * (rx + 0.55)} ${y + 0.25} ${h.x + f * (rx + 1.15)} ${y + ry * 0.1}`,
    `C${h.x + f * (rx + 1.4)} ${y + ry * 0.16} ${h.x + f * (rx + 0.45)} ${y + ry * 0.22} ${h.x + f * rx * 0.55} ${y + ry * 0.14}`,
    `C${h.x + f * rx * 0.44} ${y + ry * 0.06} ${h.x + f * rx * 0.38} ${y - ry * 0.02} ${h.x + f * rx * 0.42} ${y - ry * 0.18}Z`,
  ].join(" ");
}

function jawPath(h: Pt, rx: number, ry: number, face: number): string {
  if (face === 0) return "";
  const f = face;
  return [
    `M${h.x - f * rx * 0.62} ${h.y + ry * 0.16}`,
    `Q${h.x - f * rx * 0.1} ${h.y + ry * 1.08} ${h.x + f * rx * 0.34} ${h.y + ry * 0.96}`,
    `Q${h.x + f * rx * 0.78} ${h.y + ry * 0.76} ${h.x + f * rx * 0.86} ${h.y + ry * 0.4}`,
  ].join(" ");
}

function browPath(h: Pt, rx: number, ry: number, face: number): string {
  const y = h.y - ry * 0.36;
  if (face === 0) {
    return `M${h.x - 7.6} ${y + 0.5} Q${h.x - 4.5} ${y - 2.5} ${h.x - 1.1} ${y} M${h.x + 1.1} ${y} Q${h.x + 4.5} ${y - 2.5} ${h.x + 7.6} ${y + 0.5}`;
  }
  const x = h.x + face * rx * 0.3;
  return `M${x - face * 1.45} ${y + 0.9} Q${x + face * 1.7} ${y - 2.5} ${x + face * 5.1} ${y - 0.1}`;
}

function mouthPath(h: Pt, rx: number, ry: number, face: number): string {
  const y = h.y + ry * 0.46;
  if (face === 0) {
    return `M${h.x - 3.6} ${y} Q${h.x} ${y + 2.55} ${h.x + 3.6} ${y} Q${h.x} ${y + 1.15} ${h.x - 3.6} ${y}Z`;
  }
  const x = h.x + face * rx * 0.48;
  // Small calm mouth sitting above the beard line.
  return `M${x - face * 1.25} ${y} Q${x + face * 1.9} ${y + 1.55} ${x + face * 3.05} ${y + 0.2} Q${x + face * 1.35} ${y + 1.85} ${x - face * 1.25} ${y}Z`;
}

function arcBetween(p0: Pt, p1: Pt, bulge: number): string | null {
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const len = Math.hypot(dx, dy);
  if (len < 12) return null;
  const px = -dy / len;
  const py = dx / len;
  const c1x = p0.x + dx * 0.3 + px * bulge;
  const c1y = p0.y + dy * 0.3 + py * bulge;
  const c2x = p0.x + dx * 0.72 + px * bulge * 0.85;
  const c2y = p0.y + dy * 0.72 + py * bulge * 0.85;
  return `M${p0.x.toFixed(1)} ${p0.y.toFixed(1)} C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
}

function motionArcs(a: FigureJoints, b: FigureJoints): string[] {
  const keys: (keyof FigureJoints)[] = ["wrist", "knee", "ankle", "elbow", "hip", "head"];
  const ranked = keys
    .map((key) => ({ key, d: Math.hypot(b[key].x - a[key].x, b[key].y - a[key].y) }))
    .sort((p, q) => q.d - p.d);
  const arcs: string[] = [];
  for (const item of ranked) {
    const arc = arcBetween(a[item.key], b[item.key], Math.min(16, item.d * 0.26));
    if (!arc) continue;
    arcs.push(arc);
    if (arcs.length === 2) break;
  }
  return arcs;
}

function hemLine(a: Pt, b: Pt, radius: number): string {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const px = -dy / len;
  const py = dx / len;
  const h = radius * 0.92;
  return `M${(b.x + px * h).toFixed(2)} ${(b.y + py * h).toFixed(2)} L${(b.x - px * h).toFixed(2)} ${(b.y - py * h).toFixed(2)}`;
}

function footChain(ankle: Pt, toe: Pt, ankleR: number, bare: boolean): Rib[] {
  const dx = toe.x - ankle.x;
  const dy = toe.y - ankle.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  // Gradual taper — avoids the ankle “notch” from a sudden radius drop.
  const reach = bare ? 2.2 : 8.2;
  return [
    { x: ankle.x, y: ankle.y, r: ankleR * (bare ? 1 : 1.05) },
    {
      x: ankle.x + ux * len * 0.34,
      y: ankle.y + uy * len * 0.34 + (bare ? 0.7 : 0.95),
      r: ankleR * (bare ? 0.78 : 0.92),
    },
    {
      x: ankle.x + ux * len * 0.68,
      y: ankle.y + uy * len * 0.68 + (bare ? 1.05 : 1.35),
      r: ankleR * (bare ? 0.52 : 0.7),
    },
    {
      x: toe.x + ux * reach,
      y: toe.y + (bare ? 1.35 : 1.55),
      r: ankleR * (bare ? 0.34 : 0.46),
    },
  ];
}

function describe(
  j: FigureJoints,
  far: FigureJoints,
  m: Metrics,
  skin: string,
  skinFar: string,
  shirt: string,
  shirtFar: string,
  barefoot: boolean,
  stance: BodyStance,
  clothOn: boolean
): Frame {
  const face = faceOf(j, stance);
  const leg = m.male ? skin : BOTTOM;
  const legFar = m.male ? skinFar : shade(BOTTOM, 12);
  // Organic joint radii — elbow/ankle stay rounded; hip tapers into shorts (no white crescent bulb).
  const hipR = m.male ? 7.05 : 6.15;
  const waistR = m.male ? 6.25 : 5.45;
  const kneeR = m.male ? 5.55 : 4.9;
  const ankleR = m.male ? 3.75 : 3.3;
  const chestR = m.male ? 8.45 : 7.3;
  const elbowR = m.male ? 4.65 : 4.15;
  const wristR = m.male ? 2.55 : 2.25;
  const deltoid = m.male ? 4.85 : 4.25;
  const neckTop = m.male ? 3.35 : 2.95;
  const f = face === 0 ? 1 : face;
  const shoulder = j.shoulder;
  const hip = j.hip;
  const chest = lerp(shoulder, hip, 0.4);
  chest.x += f * 1.05;
  const midTorso = lerp(shoulder, hip, 0.72);
  midTorso.x += f * 0.55;
  const neckA = lerp(j.head, shoulder, 0.2);
  const foldA = lerp(shoulder, hip, 0.3);
  const foldB = lerp(shoulder, hip, 0.74);
  const eye = face === 0
    ? { x: j.head.x - 4.15, y: j.head.y - 0.7 }
    : { x: j.head.x + face * m.headRx * 0.42, y: j.head.y - m.headRy * 0.12 };
  const armOp = stance === "supine-side" ? 0 : 1;
  const legOf = (person: FigureJoints, fill: string, opacity = 1, shoeFill = SHOE): Seg[] => {
    const foot = footChain(person.ankle, person.toe, ankleR, barefoot);
    const midThigh = lerp(person.hip, person.knee, 0.48);
    const midCalf = lerp(person.knee, person.ankle, 0.52);
    // Continuous calf→ankle radius so the shoe overlap never notches.
    const limb: Rib[] = barefoot
      ? [
          { x: person.hip.x, y: person.hip.y, r: hipR * 0.92 },
          { x: midThigh.x, y: midThigh.y, r: (hipR + kneeR) * 0.48 },
          { x: person.knee.x, y: person.knee.y, r: kneeR },
          ...foot,
        ]
      : [
          { x: person.hip.x, y: person.hip.y, r: hipR * 0.92 },
          { x: midThigh.x, y: midThigh.y, r: (hipR + kneeR) * 0.48 },
          { x: person.knee.x, y: person.knee.y, r: kneeR },
          { x: midCalf.x, y: midCalf.y, r: (kneeR + ankleR) * 0.52 },
          { x: person.ankle.x, y: person.ankle.y, r: ankleR },
        ];
    const shoe = barefoot
      ? [{ x: person.ankle.x, y: person.ankle.y, r: 0.8 }, { x: person.toe.x, y: person.toe.y, r: 0.8 }]
      : foot;
    const sole = barefoot
      ? []
      : [
          {
            x: (person.ankle.x + person.toe.x) / 2,
            y: Math.max(person.ankle.y, person.toe.y) + 1.8,
            r: ankleR * 0.55,
          },
          {
            x: person.toe.x + (person.toe.x - person.ankle.x) * 0.12,
            y: person.toe.y + 2.2,
            r: ankleR * 0.32,
          },
        ];
    return [
      ...part(limb, fill, opacity),
      ...part(shoe, barefoot ? fill : shoeFill, barefoot ? 0 : opacity),
      ...(sole.length ? part(sole, SHOE_SOLE, barefoot ? 0 : opacity * 0.95) : []),
    ];
  };
  const armOf = (person: FigureJoints, skinFill: string, sleeve: string, opacity: number): Seg[] => {
    // Short sleeve ends mid-bicep (school refs), then skin through elbow to wrist.
    const cuff = lerp(person.shoulder, person.elbow, 0.55);
    const midSleeve = lerp(person.shoulder, cuff, 0.5);
    const midLower = lerp(person.elbow, person.wrist, 0.48);
    const midFore = lerp(cuff, person.elbow, 0.55);
    const sleeveSeg: Rib[] = [
      { x: person.shoulder.x, y: person.shoulder.y, r: deltoid },
      { x: midSleeve.x, y: midSleeve.y, r: (deltoid + elbowR) * 0.55 },
      { x: cuff.x, y: cuff.y, r: elbowR * 0.92 },
    ];
    const skinArm: Rib[] = [
      { x: cuff.x, y: cuff.y, r: elbowR * 0.88 },
      { x: midFore.x, y: midFore.y, r: elbowR * 0.95 },
      { x: person.elbow.x, y: person.elbow.y, r: elbowR },
      { x: midLower.x, y: midLower.y, r: (elbowR + wristR) * 0.55 },
      { x: person.wrist.x, y: person.wrist.y, r: wristR + 0.4 },
    ];
    return [...part(skinArm, skinFill, opacity), ...part(sleeveSeg, sleeve, opacity)];
  };
  // Torso ends at waist radius — shorts cover the hip bulb so no paper crescent shows.
  const torsoPts: Rib[] = [
    { x: shoulder.x, y: shoulder.y, r: chestR },
    { x: chest.x, y: chest.y, r: chestR * 0.92 },
    { x: midTorso.x, y: midTorso.y, r: waistR * 1.05 },
    { x: hip.x, y: hip.y - 1.2, r: waistR },
  ];
  const waist = lerp(hip, j.knee, 0.02);
  const shortsHem = lerp(hip, j.knee, 0.46);
  const rAt = (t: number) => hipR + (kneeR - hipR) * t;
  const shortsPts: Rib[] = [
    { x: waist.x, y: waist.y - 1.4, r: hipR * 0.98 },
    { x: waist.x, y: waist.y, r: rAt(0.05) },
    { x: shortsHem.x, y: shortsHem.y, r: rAt(0.46) },
  ];
  const neckPts: Rib[] = [
    { x: neckA.x, y: neckA.y, r: neckTop },
    { x: shoulder.x, y: shoulder.y + 1.1, r: neckTop + 1.2 },
  ];
  const hemAt = lerp(shoulder, hip, 0.82);
  const sleeveCuff = lerp(j.shoulder, j.elbow, 0.55);
  return {
    segs: [
      ...legOf(far, legFar, 1, shade(SHOE, -8)),
      ...armOf(far, skinFar, shirtFar, armOp),
      ...legOf(j, leg, 1),
      ...part(torsoPts, shirt, 1),
      ...part(shortsPts, m.male ? SHORTS_MALE : BOTTOM, m.male ? 1 : 0),
      ...armOf(j, skin, shirt, 1),
      ...part(neckPts, skin, 1),
    ],
    torso: "",
    neck: "",
    fold: `M${foldA.x + f * 1.2} ${foldA.y} Q${(foldA.x + foldB.x) / 2 + f * 2.4} ${(foldA.y + foldB.y) / 2} ${foldB.x + f * 0.6} ${foldB.y}`,
    head: j.head,
    ear: {
      x: j.head.x - (face === 0 ? m.headRx * 0.9 : face * m.headRx * 0.74),
      y: j.head.y + 1.55,
    },
    earOpacity: face === 0 ? 0.4 : 1,
    hair: hairCap(j.head, m.headRx, m.headRy, m.male, face),
    tail: ponytail(j.head, m.headRx, m.headRy, face),
    tailOpacity: m.male ? 0 : 1,
    beard: beardPath(j.head, m.headRx, m.headRy, face),
    beardOpacity: m.male ? 0.96 : 0,
    eye,
    eyeHi: { x: eye.x - 0.25, y: eye.y - 0.85 },
    eye2: { x: j.head.x + 3.95, y: j.head.y - 0.65 },
    eye2Opacity: face === 0 ? 1 : 0,
    brow: browPath(j.head, m.headRx, m.headRy, face),
    nose: nosePath(j.head, m.headRx, m.headRy, face),
    mouth: mouthPath(j.head, m.headRx, m.headRy, face),
    jaw: jawPath(j.head, m.headRx, m.headRy, face),
    // Male beard already draws the chin — keep jaw stroke light so it doesn’t read as glasses.
    jawOpacity: face === 0 ? 0 : m.male ? 0.35 : 0.85,
    hand: j.wrist,
    handFar: far.wrist,
    shadow: { x: (j.ankle.x + far.ankle.x) / 2, y: Math.max(j.ankle.y, far.ankle.y) + 5 },
    cloth: lineD(j.wrist, far.wrist),
    clothOpacity: clothOn ? 0.95 : 0,
    hem: hemLine(lerp(shoulder, hip, 0.72), hemAt, waistR * 1.05),
    cuff: hemLine(j.shoulder, sleeveCuff, elbowR * 0.92),
  };
}

function propNodes(prop: FigureProp) {
  if (prop.kind === "mat") {
    return <rect x="14" y={prop.y} width="132" height="12" rx="4" fill="#e7eef3" stroke="#d0dbe3" strokeWidth="1" />;
  }
  if (prop.kind === "wall") {
    return <rect x={prop.x} y="16" width="9" height="158" rx="1" fill="#eef3f6" stroke="#d3dde4" strokeWidth="1.05" />;
  }
  if (prop.kind === "door") {
    return (
      <g>
        <rect x={prop.x} y="12" width="18" height="164" rx="1.5" fill="#f8fafb" stroke="#d3dde4" strokeWidth="1.1" />
        <rect x={prop.x + 3.5} y="34" width="11" height="32" rx="1" fill="#e7eef2" stroke="#d3dde4" strokeWidth="0.7" />
        <circle cx={prop.x + 13} cy="92" r="1.35" fill="#8aa0ae" />
        <path d={`M${prop.x + 16} 78 h14`} stroke="#c5cfc6" strokeWidth="3.2" strokeLinecap="round" />
      </g>
    );
  }
  if (prop.kind === "bike") {
    const crank0 = bikeCrankEnds(0);
    return (
      <g fill="none" stroke="#8aa0ae" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="58" cy="158" r="14" />
        <circle cx="122" cy="158" r="14" />
        <circle cx="58" cy="158" r="2.2" fill="#8aa0ae" stroke="none" />
        <circle cx="122" cy="158" r="2.2" fill="#8aa0ae" stroke="none" />
        {/* Frame + saddle; stem + handlebars clearly ahead of the rider (faces right). */}
        <path d="M58 158 L84 122 L112 122 L122 158" />
        <path d="M84 122 L80 108" />
        <path d="M72 108 H88" />
        <path d="M84 122 L96 158" />
        <path d="M112 122 L118 96" />
        <path d="M108 96 H128" strokeWidth="2.35" />
        <circle cx="96" cy="158" r="3.2" />
        {/* Rotating crank + pedals — updated each frame from the locomotion tick. */}
        <path
          data-bike-crank="1"
          d={`M${crank0.ax.toFixed(1)} ${crank0.ay.toFixed(1)} L${crank0.bx.toFixed(1)} ${crank0.by.toFixed(1)}`}
          stroke="#5f7382"
          strokeWidth="2.2"
          opacity="0.95"
        />
        <circle data-bike-pedal-a="1" cx={crank0.ax} cy={crank0.ay} r="3.4" fill="#5f7382" stroke="none" />
        <circle data-bike-pedal-b="1" cx={crank0.bx} cy={crank0.by} r="3.4" fill="#5f7382" stroke="none" />
      </g>
    );
  }
  return null;
}

export function FlowFigure({
  diagram,
  avatar,
  gender,
  label,
  hint,
  compact = false,
  variant = "main",
  freezePhase,
}: {
  diagram: DiagramId;
  avatar: FlowAvatar;
  gender: ProtocolGender;
  label: string;
  hint?: string;
  compact?: boolean;
  variant?: "main" | "alt";
  /** When set (0–1), hold this A→B phase — used by figure lab screenshots. */
  freezePhase?: number;
}) {
  const reactId = useId().replace(/:/g, "");
  const skinId = `vlv-skin-${reactId}`;
  const shirtId = `vlv-shirt-${reactId}`;
  const arrowId = `vlv-arrow-${reactId}`;
  const clip = (variant === "alt" ? FIGURE_ALT[diagram] : undefined) ?? FIGURE_CLIPS[diagram] ?? FIGURE_CLIPS.squat;
  const stance = clip.stance;
  const metrics = useMemo(() => metricsFor(gender), [gender]);
  const colors = avatarColors(avatar);
  const skinFar = darkenPct(colors.skin, stance === "standing-front" ? 0.08 : 0.13);
  const shirtFar = shade(colors.outfit, -22);
  // Male instructional sheets are barefoot; female keeps sneakers.
  const barefoot = gender === "male";
  const plantFeet = Boolean(clip.plantFeet);
  const locomotion = clip.locomotion;
  const start = clip.a;
  const end = clip.b;
  // Locomotion never draws A→B swoosh arcs — those read as shuffle/slide.
  const arcs = useMemo(() => (locomotion ? [] : motionArcs(start, end)), [start, end, locomotion]);
  // Rest / SSR on a mid-stride phase so first paint is never “legs glued.”
  const initialPhase =
    freezePhase == null
      ? locomotion
        ? LOCOMOTION_REST_PHASE
        : 0
      : Math.max(0, Math.min(1, freezePhase));
  const initialPair = useMemo(() => {
    if (locomotion) return locomotionPair(locomotion, initialPhase);
    const pose = mixJointsPlanted(start, end, initialPhase, plantFeet);
    const face = faceOf(pose, stance);
    const far = farJoints(clip.stillFar ? start : pose, stance, face);
    return { near: pose, far };
  }, [locomotion, initialPhase, start, end, plantFeet, stance, clip.stillFar]);
  const frame0 = describe(
    initialPair.near,
    initialPair.far,
    metrics,
    `url(#${skinId})`,
    skinFar,
    `url(#${shirtId})`,
    shirtFar,
    barefoot,
    stance,
    clip.prop.kind === "towel"
  );

  const lines = useRef<(SVGPathElement | null)[]>(Array.from({ length: 48 }, () => null));
  const hemRef = useRef<SVGPathElement | null>(null);
  const cuffRef = useRef<SVGPathElement | null>(null);
  const torsoRef = useRef<SVGPathElement | null>(null);
  const neckRef = useRef<SVGPathElement | null>(null);
  const foldRef = useRef<SVGPathElement | null>(null);
  const headRef = useRef<SVGEllipseElement | null>(null);
  const earRef = useRef<SVGEllipseElement | null>(null);
  const hairRef = useRef<SVGPathElement | null>(null);
  const tailRef = useRef<SVGPathElement | null>(null);
  const beardRef = useRef<SVGPathElement | null>(null);
  const eyeWhiteRef = useRef<SVGEllipseElement | null>(null);
  const eyeRef = useRef<SVGCircleElement | null>(null);
  const eyeHiRef = useRef<SVGCircleElement | null>(null);
  const browRef = useRef<SVGPathElement | null>(null);
  const eye2WhiteRef = useRef<SVGEllipseElement | null>(null);
  const eye2Ref = useRef<SVGCircleElement | null>(null);
  const noseRef = useRef<SVGPathElement | null>(null);
  const mouthRef = useRef<SVGPathElement | null>(null);
  const jawRef = useRef<SVGPathElement | null>(null);
  const handRef = useRef<SVGCircleElement | null>(null);
  const handFarRef = useRef<SVGCircleElement | null>(null);
  const shadowRef = useRef<SVGEllipseElement | null>(null);
  const clothRef = useRef<SVGPathElement | null>(null);
  const labelA = useRef<SVGTextElement | null>(null);
  const labelB = useRef<SVGTextElement | null>(null);
  const hostRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    let frame = 0;
    let observer: IntersectionObserver | null = null;
    const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const skin = `url(#${skinId})`;
    const shirt = `url(#${shirtId})`;

    const apply = (phase: number) => {
      const pair = locomotion
        ? locomotionPair(locomotion, phase)
        : (() => {
            const pose = mixJointsPlanted(start, end, phase, plantFeet);
            const face = faceOf(pose, stance);
            const far = farJoints(clip.stillFar ? start : pose, stance, face);
            return { near: pose, far };
          })();
      if (locomotion === "bike" && hostRef.current) {
        const crank = bikeCrankEnds(phase);
        const arm = hostRef.current.querySelector("[data-bike-crank]");
        const pedalA = hostRef.current.querySelector("[data-bike-pedal-a]");
        const pedalB = hostRef.current.querySelector("[data-bike-pedal-b]");
        arm?.setAttribute(
          "d",
          `M${crank.ax.toFixed(1)} ${crank.ay.toFixed(1)} L${crank.bx.toFixed(1)} ${crank.by.toFixed(1)}`
        );
        pedalA?.setAttribute("cx", crank.ax.toFixed(1));
        pedalA?.setAttribute("cy", crank.ay.toFixed(1));
        pedalB?.setAttribute("cx", crank.bx.toFixed(1));
        pedalB?.setAttribute("cy", crank.by.toFixed(1));
      }
      const drawn = describe(
        pair.near,
        pair.far,
        metrics,
        skin,
        skinFar,
        shirt,
        shirtFar,
        barefoot,
        stance,
        clip.prop.kind === "towel"
      );
      drawn.segs.forEach((item, i) => {
        const node = lines.current[i];
        if (!node) return;
        node.setAttribute("d", item.d);
        node.setAttribute("fill", item.fill);
        node.setAttribute("stroke", item.stroke);
        node.setAttribute("stroke-width", String(item.sw));
        node.setAttribute("opacity", String(item.opacity));
      });
      torsoRef.current?.setAttribute("d", drawn.torso);
      neckRef.current?.setAttribute("d", drawn.neck);
      foldRef.current?.setAttribute("d", drawn.fold);
      if (hemRef.current) {
        hemRef.current.setAttribute("d", drawn.hem);
        hemRef.current.setAttribute("opacity", drawn.hem ? "0.85" : "0");
      }
      if (cuffRef.current) cuffRef.current.setAttribute("d", drawn.cuff);
      if (headRef.current) {
        headRef.current.setAttribute("cx", String(drawn.head.x));
        headRef.current.setAttribute("cy", String(drawn.head.y));
        headRef.current.setAttribute("stroke-opacity", drawn.jawOpacity ? "0" : "1");
      }
      if (earRef.current) {
        earRef.current.setAttribute("cx", String(drawn.ear.x));
        earRef.current.setAttribute("cy", String(drawn.ear.y));
        earRef.current.setAttribute("opacity", String(drawn.earOpacity));
      }
      hairRef.current?.setAttribute("d", drawn.hair);
      if (tailRef.current) {
        tailRef.current.setAttribute("d", drawn.tail);
        tailRef.current.setAttribute("opacity", String(drawn.tailOpacity));
      }
      if (beardRef.current) {
        beardRef.current.setAttribute("d", drawn.beard);
        beardRef.current.setAttribute("opacity", String(drawn.beardOpacity));
      }
      if (eyeWhiteRef.current) {
        eyeWhiteRef.current.setAttribute("cx", String(drawn.eye.x));
        eyeWhiteRef.current.setAttribute("cy", String(drawn.eye.y));
      }
      if (eyeRef.current) {
        eyeRef.current.setAttribute("cx", String(drawn.eye.x + 0.35));
        eyeRef.current.setAttribute("cy", String(drawn.eye.y + 0.05));
      }
      if (eyeHiRef.current) {
        eyeHiRef.current.setAttribute("cx", String(drawn.eyeHi.x));
        eyeHiRef.current.setAttribute("cy", String(drawn.eyeHi.y));
      }
      browRef.current?.setAttribute("d", drawn.brow);
      if (eye2WhiteRef.current) {
        eye2WhiteRef.current.setAttribute("cx", String(drawn.eye2.x));
        eye2WhiteRef.current.setAttribute("cy", String(drawn.eye2.y));
        eye2WhiteRef.current.setAttribute("opacity", String(drawn.eye2Opacity));
      }
      if (eye2Ref.current) {
        eye2Ref.current.setAttribute("cx", String(drawn.eye2.x + 0.3));
        eye2Ref.current.setAttribute("cy", String(drawn.eye2.y));
        eye2Ref.current.setAttribute("opacity", String(drawn.eye2Opacity));
      }
      noseRef.current?.setAttribute("d", drawn.nose);
      mouthRef.current?.setAttribute("d", drawn.mouth);
      if (jawRef.current) {
        jawRef.current.setAttribute("d", drawn.jaw);
        jawRef.current.setAttribute("opacity", String(drawn.jawOpacity));
      }
      if (handRef.current) {
        handRef.current.setAttribute("cx", String(drawn.hand.x));
        handRef.current.setAttribute("cy", String(drawn.hand.y));
      }
      if (handFarRef.current) {
        handFarRef.current.setAttribute("cx", String(drawn.handFar.x));
        handFarRef.current.setAttribute("cy", String(drawn.handFar.y));
        handFarRef.current.setAttribute("opacity", stance === "supine-side" ? "0" : "1");
      }
      if (shadowRef.current) {
        shadowRef.current.setAttribute("cx", String(drawn.shadow.x));
        shadowRef.current.setAttribute("cy", String(drawn.shadow.y));
      }
      if (clothRef.current) {
        clothRef.current.setAttribute("d", drawn.cloth);
        clothRef.current.setAttribute("opacity", String(drawn.clothOpacity));
      }
      if (!locomotion && labelA.current) {
        labelA.current.setAttribute("opacity", phase < 0.55 ? "1" : "0.28");
      }
      if (!locomotion && labelB.current) {
        labelB.current.setAttribute("opacity", phase > 0.45 ? "1" : "0.28");
      }
    };

    frame = requestAnimationFrame(() => {
      if (cancelled) return;
      if (freezePhase != null) {
        apply(Math.max(0, Math.min(1, freezePhase)));
        return;
      }
      // Locomotion starts mid-stride; A→B morph starts at A.
      apply(reduced ? (locomotion ? LOCOMOTION_REST_PHASE : 0.45) : locomotion ? LOCOMOTION_REST_PHASE : 0);
      if (reduced) return;
      let visible = true;
      // Seed clock so the first animated frame continues from REST (no jump to glued phase 0).
      const locoPeriod = locomotion === "bike" ? 2000 : locomotion === "walk" ? 1500 : 0;
      const started = performance.now() - (locoPeriod ? LOCOMOTION_REST_PHASE * locoPeriod : 0);
      const tick = (now: number) => {
        if (cancelled) return;
        if (visible) {
          const elapsed = now - started;
          apply(
            locomotion
              ? locomotionPhaseFromClock(elapsed, locomotion)
              : phaseFromClock(elapsed)
          );
        }
        frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
      if (hostRef.current && typeof IntersectionObserver !== "undefined") {
        observer = new IntersectionObserver(
          (entries) => {
            visible = entries.some((entry) => entry.isIntersecting);
          },
          { rootMargin: "120px", threshold: 0.02 }
        );
        observer.observe(hostRef.current);
      }
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [start, end, metrics, skinFar, shirtFar, barefoot, stance, plantFeet, clip.stillFar, clip.prop, skinId, shirtId, freezePhase, locomotion]);

  function strokes(indexes: number[]) {
    return indexes.map((i) => {
      const item = frame0.segs[i];
      return (
        <path
          key={i}
          ref={(node) => {
            lines.current[i] = node;
          }}
          d={item.d}
          fill={item.fill}
          stroke={item.stroke}
          strokeWidth={item.sw}
          strokeLinejoin="round"
          strokeLinecap="round"
          opacity={item.opacity}
        />
      );
    });
  }

  return (
    <figure
      ref={hostRef}
      className={`vlv-flow-figure${compact ? " is-compact" : ""}${metrics.male ? " is-male" : " is-female"}`}
      data-gender={gender}
      data-diagram={diagram}
      data-view={clip.viewAngle}
      data-stance={stance}
    >
      <svg viewBox="4 2 152 186" role="img" aria-label={label}>
        <defs>
          <radialGradient id={skinId} cx="0.28" cy="0.18" r="1.05" fx="0.22" fy="0.12" gradientUnits="objectBoundingBox">
            <stop offset="0%" stopColor={shade(colors.skin, 48)} />
            <stop offset="28%" stopColor={shade(colors.skin, 14)} />
            <stop offset="62%" stopColor={colors.skin} />
            <stop offset="100%" stopColor={shade(colors.skin, -52)} />
          </radialGradient>
          <radialGradient id={shirtId} cx="0.26" cy="0.16" r="1.08" fx="0.2" fy="0.1" gradientUnits="objectBoundingBox">
            <stop offset="0%" stopColor={shade(colors.outfit, 44)} />
            <stop offset="38%" stopColor={shade(colors.outfit, 6)} />
            <stop offset="72%" stopColor={colors.outfit} />
            <stop offset="100%" stopColor={shade(colors.outfit, -46)} />
          </radialGradient>
          <marker id={arrowId} markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto">
            <path d="M0 0.8 L9 5 L0 9.2 Z" fill={ARROW} />
          </marker>
          <filter id={`vlv-ink-${reactId}`} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" x="-8" y="-8" width="176" height="210">
            <feMorphology in="SourceAlpha" operator="dilate" radius="0.6" result="dilated" />
            <feFlood floodColor={INK} result="flood" />
            <feComposite in="flood" in2="dilated" operator="in" result="outline" />
            <feMerge>
              <feMergeNode in="outline" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <rect x="4" y="2" width="152" height="186" rx="14" fill={PAPER} />
        <ellipse ref={shadowRef} cx={frame0.shadow.x} cy={frame0.shadow.y} rx="32" ry="3.4" fill="#24303a" opacity="0.07" />
        {locomotion === "walk" ? (
          // Quiet floor only — no dashed “swoosh” streaks (those read as shuffle/slide).
          <path
            aria-hidden
            d={`M28 ${WALK_GROUND_Y + 2} H132`}
            fill="none"
            stroke="#d5dee5"
            strokeWidth="1.35"
            strokeLinecap="round"
            opacity="0.85"
          />
        ) : null}
        {propNodes(clip.prop)}
        {!compact
          ? arcs.map((d, i) => (
              <path
                key={d}
                d={d}
                fill="none"
                stroke={ARROW}
                strokeWidth="2.35"
                strokeLinecap="round"
                opacity={i === 0 ? 0.92 : 0.78}
                markerEnd={`url(#${arrowId})`}
              />
            ))
          : null}
        <g>
        {strokes(frame0.segs.map((_, i) => i))}
        <ellipse
          ref={earRef}
          cx={frame0.ear.x}
          cy={frame0.ear.y}
          rx="2.4"
          ry="3.45"
          fill={`url(#${skinId})`}
          stroke={INK}
          strokeWidth="0.8"
          opacity={frame0.earOpacity}
        />
        <path ref={tailRef} d={frame0.tail} fill={colors.hair} stroke={INK} strokeWidth="0.7" opacity={frame0.tailOpacity} />
          <ellipse
          ref={headRef}
          cx={frame0.head.x}
          cy={frame0.head.y}
          rx={metrics.headRx}
          ry={metrics.headRy}
          fill={`url(#${skinId})`}
          stroke={INK}
          strokeWidth="1.15"
          strokeOpacity={frame0.jawOpacity ? 0 : 1}
        />
        <path ref={hairRef} d={frame0.hair} fill={colors.hair} stroke={INK} strokeWidth="0.85" />
        <path ref={beardRef} d={frame0.beard} fill={colors.hair} opacity={frame0.beardOpacity} />
        </g>
        <path ref={jawRef} d={frame0.jaw} fill="none" stroke={INK} strokeWidth="1.15" strokeLinecap="round" opacity={frame0.jawOpacity} />
        <ellipse ref={eyeWhiteRef} cx={frame0.eye.x} cy={frame0.eye.y} rx="3.15" ry="2.1" fill="#fffdfb" stroke={INK} strokeWidth="0.7" />
        <circle ref={eyeRef} cx={frame0.eye.x + 0.45} cy={frame0.eye.y + 0.05} r="1.42" fill="#2a3640" />
        <circle ref={eyeHiRef} cx={frame0.eyeHi.x} cy={frame0.eyeHi.y} r="0.55" fill="#fff" />
        <ellipse ref={eye2WhiteRef} cx={frame0.eye2.x} cy={frame0.eye2.y} rx="2.95" ry="1.95" fill="#fffdfb" stroke={INK} strokeWidth="0.7" opacity={frame0.eye2Opacity} />
        <circle ref={eye2Ref} cx={frame0.eye2.x + 0.35} cy={frame0.eye2.y + 0.05} r="1.3" fill="#2a3640" opacity={frame0.eye2Opacity} />
        <path ref={browRef} d={frame0.brow} fill="none" stroke={colors.hair} strokeWidth="1.7" strokeLinecap="round" />
        <path ref={foldRef} d={frame0.fold} fill="none" stroke={shade(colors.outfit, -36)} strokeWidth="0.9" opacity="0.55" strokeLinecap="round" />
        <path ref={hemRef} d={frame0.hem} fill="none" stroke={INK} strokeWidth="1.05" strokeLinecap="round" opacity={frame0.hem ? 0.8 : 0} />
        <path ref={cuffRef} d={frame0.cuff} fill="none" stroke={INK} strokeWidth="1" strokeLinecap="round" opacity="0.75" />
        <path ref={clothRef} d={frame0.cloth} fill="none" stroke="#c5cfc4" strokeWidth="3.2" strokeLinecap="round" opacity={frame0.clothOpacity} />
        <path ref={noseRef} d={frame0.nose} fill={`url(#${skinId})`} stroke={INK} strokeWidth="1.15" strokeLinejoin="round" />
        <path ref={mouthRef} d={frame0.mouth} fill="#c48b86" stroke={INK} strokeWidth="0.95" strokeLinejoin="round" />
        <circle
          ref={handFarRef}
          cx={frame0.handFar.x}
          cy={frame0.handFar.y}
          r={locomotion === "bike" ? (metrics.male ? 3.6 : 3.25) : metrics.male ? 3.1 : 2.75}
          fill={skinFar}
          stroke={INK}
          strokeWidth="0.85"
          opacity={stance === "supine-side" ? 0 : 1}
        />
        <circle
          ref={handRef}
          cx={frame0.hand.x}
          cy={frame0.hand.y}
          r={locomotion === "bike" ? (metrics.male ? 3.9 : 3.5) : metrics.male ? 3.35 : 2.95}
          fill={`url(#${skinId})`}
          stroke={INK}
          strokeWidth="0.95"
        />
        {!compact && !locomotion ? (
          <g fontFamily="ui-sans-serif, system-ui, sans-serif">
            <text ref={labelA} x="14" y="24" fontSize="17" fontWeight="800" fill="#24303a" letterSpacing="0.02em">
              A
            </text>
            <text ref={labelB} x="132" y="24" fontSize="17" fontWeight="800" fill={ARROW} opacity="0.34">
              B
            </text>
          </g>
        ) : null}
      </svg>
      {hint ? <figcaption>{hint}</figcaption> : null}
    </figure>
  );
}

export function FlowIdlePreview({
  avatar,
  gender,
  label,
}: {
  avatar: FlowAvatar;
  gender: ProtocolGender;
  label: string;
}) {
  return <FlowFigure diagram="squat" avatar={avatar} gender={gender} label={label} compact />;
}
