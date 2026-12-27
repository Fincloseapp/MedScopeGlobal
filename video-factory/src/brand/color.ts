export function pickColor(colors: Record<string, string>, keys: string[], fallback: string): string {
  for (const key of keys) {
    const value = colors[key];
    if (value) return value;
  }
  return fallback;
}

export function withAlpha(hex: string, alpha: number): string {
  const raw = hex.replace("#", "").trim();
  const full = raw.length === 3 ? raw.split("").map((char) => char + char).join("") : raw.slice(0, 6);
  const value = Number.parseInt(full, 16);
  if (!Number.isFinite(value) || full.length < 6) return `rgba(255,255,255,${alpha})`;
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r}, ${g}, ${b}, ${Math.min(1, Math.max(0, alpha))})`;
}

export function fontStack(requested: string, kind: "display" | "body" | "mono"): string {
  const key = requested.trim().toLowerCase();
  if (key === "inter") return '"Inter", "Segoe UI", sans-serif';
  if (key === "fraunces") return '"Fraunces", Georgia, "Times New Roman", serif';
  if (key === "jetbrains mono" || key === "jetbrainsmono") {
    return '"JetBrains Mono", ui-monospace, monospace';
  }
  if (kind === "mono") return `"${requested}", "JetBrains Mono", ui-monospace, monospace`;
  if (kind === "display") return `"${requested}", "Fraunces", "Inter", serif`;
  return `"${requested}", "Inter", sans-serif`;
}
