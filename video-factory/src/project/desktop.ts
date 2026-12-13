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

function windowsDesktopDir(): string | null {
  try {
    const out = execFileSync(
      "reg",
      ["query", "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Shell Folders", "/v", "Desktop"],
      { encoding: "utf8", windowsHide: true },
    );
    const match = out.match(/Desktop\s+REG_\w+\s+(.+)/);
    const folder = match?.[1]?.trim();
    if (folder && fs.existsSync(folder)) return folder;
  } catch {
    return null;
  }
  return null;
}

export function userDesktopDir(home = os.homedir()): string {
  if (process.platform === "win32") {
    return windowsDesktopDir() ?? path.join(process.env.USERPROFILE || home, "Desktop");
  }
  return path.join(home, "Desktop");
}

export function brandProjectDir(brand: { name: string }, home?: string): string {
  const desktop = home === undefined ? userDesktopDir() : path.join(home, "Desktop");
  return path.join(desktop, PROJECT_DIR_NAME, brandFolderName(brand.name));
}
