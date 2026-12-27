import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseBrand } from "./schema";
import type { BrandConfig } from "../types";

const moduleDir = path.dirname(fileURLToPath(import.meta.url));

export const factoryRoot = path.resolve(moduleDir, "../..");
export const brandsDir = path.join(factoryRoot, "brands");

export function listBrandIds(): string[] {
  if (!fs.existsSync(brandsDir)) return [];
  return fs
    .readdirSync(brandsDir)
    .filter((name) => name.endsWith(".json"))
    .map((name) => name.slice(0, -".json".length))
    .sort();
}

export function loadBrand(id: string): BrandConfig {
  const slug = id.trim().toLowerCase();
  const known = listBrandIds();
  const unknown = `Unknown brand "${id}". JSON plugins in brands/: ${known.join(", ") || "(none)"}`;
  if (!/^[a-z0-9-]+$/.test(slug)) throw new Error(unknown);
  const file = path.join(brandsDir, `${slug}.json`);
  if (!fs.existsSync(file)) throw new Error(unknown);
  const raw: unknown = JSON.parse(fs.readFileSync(file, "utf8"));
  const brand = parseBrand(raw, file);
  if (brand.id !== slug) {
    throw new Error(`${file} id is "${brand.id}" but the filename is ${slug}.json`);
  }
  return brand;
}

export function loadAllBrands(): BrandConfig[] {
  const ids = listBrandIds();
  if (ids.length === 0) throw new Error(`No brand JSON files in ${brandsDir}`);
  return ids.map((id) => loadBrand(id));
}
