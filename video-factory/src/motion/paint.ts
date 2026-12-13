import { withAlpha } from "../brand/color";
import { mulberry32 } from "../prng";

type Particle = {
  x: number;
  speed: number;
  drift: number;
  size: number;
  phase: number;
  heat: number;
};

function particles(seed: number, count: number): Particle[] {
  const rng = mulberry32(seed);
  return Array.from({ length: count }, () => ({
    x: rng(),
    speed: 0.35 + rng() * 1.1,
    drift: (rng() - 0.5) * 2,
    size: 1.5 + rng() * 6.5,
    phase: rng() * Math.PI * 2,
    heat: rng(),
  }));
}

export function paintFire(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  frame: number,
  seed: number,
  progress: number,
  ember: string,
  gold: string,
): void {
  ctx.clearRect(0, 0, width, height);
  const amount = Math.min(1, Math.max(0, progress));
  if (amount <= 0.01) return;

  const glow = ctx.createRadialGradient(width / 2, height * 0.78, 8, width / 2, height * 0.72, width * 0.72);
  glow.addColorStop(0, withAlpha(gold, 0.55 * amount));
  glow.addColorStop(0.35, withAlpha(ember, 0.38 * amount));
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  const time = frame / 30;
  for (let tongue = 0; tongue < 6; tongue += 1) {
    const px = width * (0.22 + (tongue / 5) * 0.56);
    const sway = Math.sin(time * 5.5 + tongue * 1.3) * 18;
    const flameHeight = height * (0.18 + amount * 0.48) * (0.72 + 0.28 * Math.sin(time * 7 + tongue));
    const gradient = ctx.createLinearGradient(px, height, px, height - flameHeight);
    gradient.addColorStop(0, withAlpha(gold, 0.95 * amount));
    gradient.addColorStop(0.42, withAlpha(ember, 0.8 * amount));
    gradient.addColorStop(1, withAlpha(ember, 0));
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(px - 46, height + 8);
    ctx.quadraticCurveTo(px - 28 + sway, height - flameHeight * 0.45, px + sway * 0.4, height - flameHeight);
    ctx.quadraticCurveTo(px + 34 + sway * 0.2, height - flameHeight * 0.5, px + 52, height + 8);
    ctx.closePath();
    ctx.fill();
  }

  for (const flake of particles(seed + 91, 36)) {
    const life = (frame * flake.speed * 0.006 + flake.phase) % 1;
    const y = height * (0.2 + life * 0.85);
    const x = width * flake.x + Math.sin(frame * 0.04 + flake.phase) * 30;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(flake.phase + frame * 0.02);
    ctx.fillStyle = withAlpha(flake.heat > 0.5 ? "#D4D4D8" : "#52525B", (1 - life) * 0.55 * amount);
    ctx.fillRect(0, 0, flake.size * 1.4, flake.size * 0.7);
    ctx.restore();
  }

  for (const particle of particles(seed, 86)) {
    const life = (frame * particle.speed * 0.012 + particle.phase) % 1;
    const y = height * (1.02 - life * (0.35 + amount * 0.7));
    const x = width * particle.x + Math.sin(frame * 0.07 + particle.phase) * 26 * particle.drift;
    const alpha = Math.sin(life * Math.PI) * amount * (0.35 + particle.heat * 0.65);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-1.2 + particle.drift * 0.2);
    ctx.fillStyle = particle.heat > 0.62 ? withAlpha(gold, alpha) : withAlpha(ember, alpha);
    ctx.fillRect(-particle.size * 0.45, 0, particle.size * 0.9, particle.size * (2.4 + particle.heat * 3.2));
    ctx.restore();
  }
}

export function paintSprout(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  frame: number,
  seed: number,
  progress: number,
  gold: string,
  leaf: string,
): void {
  ctx.clearRect(0, 0, width, height);
  const grow = Math.min(1, Math.max(0, progress));
  if (grow <= 0.01) return;
  const eased = 1 - (1 - grow) ** 3;
  const stem = height * 0.58 * eased;

  const glow = ctx.createRadialGradient(width / 2, height * 0.72, 10, width / 2, height * 0.62, width * 0.62);
  glow.addColorStop(0, withAlpha(gold, 0.4 * grow));
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(width / 2, height * 0.9);
  const rootReach = 70 + eased * 90;
  ctx.strokeStyle = withAlpha(gold, 0.9 * grow);
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  for (const [bend, spread] of [[-40, -1], [0, 0.15], [36, 1]] as Array<[number, number]>) {
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.bezierCurveTo(bend * 0.3, rootReach * 0.35, bend, rootReach * 0.7, bend + spread * 24, rootReach);
    ctx.stroke();
  }
  ctx.strokeStyle = gold;
  ctx.lineWidth = 14;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-18, -stem * 0.28, 16, -stem * 0.62, 0, -stem);
  ctx.stroke();

  const leafScale = Math.min(1, Math.max(0, (eased - 0.28) / 0.45));
  if (leafScale > 0) {
    const pairs: Array<[number, number, number]> = [
      [-8, 0.58, -0.9],
      [10, 0.58, 0.85],
      [-4, 0.34, -0.55],
      [6, 0.34, 0.6],
    ];
    pairs.forEach(([x, along, rotation], index) => {
      const local = Math.min(1, Math.max(0, leafScale * 1.25 - index * 0.08));
      if (local <= 0) return;
      ctx.save();
      ctx.translate(x, -stem * along);
      ctx.rotate(rotation);
      ctx.scale(local, local);
      ctx.fillStyle = index % 2 === 0 ? withAlpha(leaf, 0.95) : withAlpha(gold, 0.9);
      ctx.beginPath();
      ctx.ellipse(0, 0, 78 - index * 8, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  if (eased > 0.62) {
    ctx.fillStyle = withAlpha("#FFF7ED", Math.min(1, (eased - 0.62) / 0.3));
    ctx.beginPath();
    ctx.ellipse(0, -stem - 4, 16, 24, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  for (const particle of particles(seed + 17, 48)) {
    const life = (frame * particle.speed * 0.008 + particle.phase) % 1;
    const y = height * (0.92 - life * 0.75 * grow);
    const x = width * (0.35 + particle.x * 0.3) + Math.sin(frame * 0.05 + particle.phase) * 18;
    ctx.beginPath();
    ctx.fillStyle = withAlpha(particle.heat > 0.5 ? "#FFFBEB" : gold, Math.sin(life * Math.PI) * 0.75 * grow);
    ctx.arc(x, y, particle.size * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
}
