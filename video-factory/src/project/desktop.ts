import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const PROJECT_DIR_NAME = "Synaptica-Tovarna-Videa";

export function brandFolderName(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) throw new Error("Brand name is empty");
  return words.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join("");
}

function existingDir(folder: string | undefined): string | null {
  const trimmed = folder?.trim();
  if (!trimmed) return null;
  return fs.existsSync(trimmed) ? trimmed : null;
}

function powershellDesktopDir(): string | null {
  try {
    const out = execFileSync(
      "powershell",
      ["-NoProfile", "-Command", "[Environment]::GetFolderPath('Desktop')"],
      { encoding: "utf8", windowsHide: true },
    );
    return existingDir(out.trim());
  } catch {
    return null;
  }
}

function windowsDesktopDir(home: string): string {
  const oneDrive = process.env.OneDrive ? path.join(process.env.OneDrive, "Desktop") : undefined;
  return existingDir(oneDrive) ?? powershellDesktopDir() ?? path.join(home, "Desktop");
}

export function userDesktopDir(home = os.homedir()): string {
  if (process.platform === "win32") return windowsDesktopDir(home);
  return path.join(home, "Desktop");
}

export function brandProjectDir(brand: { name: string }, home?: string): string {
  const desktop = home === undefined ? userDesktopDir() : path.join(home, "Desktop");
  return path.join(desktop, PROJECT_DIR_NAME, brandFolderName(brand.name));
}
