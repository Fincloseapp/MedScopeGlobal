import os from "node:os";
import path from "node:path";

export const PROJECT_DIR_NAME = "Synaptica-Tovarna-Videa";

export function brandFolderName(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) throw new Error("Brand name is empty");
  return words.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join("");
}

export function brandProjectDir(brand: { name: string }, home = os.homedir()): string {
  return path.join(home, "Desktop", PROJECT_DIR_NAME, brandFolderName(brand.name));
}
