export function batchLayout(keys: readonly string[]): { current: string[]; archive: string[] } {
  const parsed = keys.flatMap((key) => {
    const match = /^batches\/([a-z0-9-]+)\/(\d{4}-\d{2}-\d{2}_\d{2}-\d{2})\.json$/.exec(key);
    if (!match?.[1] || !match[2]) return [];
    return [{ brand: match[1], stamp: match[2], relative: `${match[1]}/${match[2]}.json` }];
  });
  const newest = new Map<string, string>();
  for (const item of parsed) {
    const prev = newest.get(item.brand);
    if (!prev || item.stamp > prev) newest.set(item.brand, item.stamp);
  }
  return {
    archive: parsed.map((item) => item.relative),
    current: parsed.filter((item) => newest.get(item.brand) === item.stamp).map((item) => item.relative),
  };
}

export function keysFromList(stdout: string): string[] {
  const trimmed = stdout.trim();
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    const parsed: unknown = JSON.parse(trimmed);
    const found: string[] = [];
    const walk = (value: unknown) => {
      if (!value || typeof value !== "object") return;
      if (Array.isArray(value)) {
        for (const item of value) walk(item);
        return;
      }
      const record = value as { key?: unknown };
      if (typeof record.key === "string" && record.key.startsWith("batches/") && record.key.endsWith(".json")) found.push(record.key);
      for (const nested of Object.values(record)) walk(nested);
    };
    walk(parsed);
    return [...new Set(found)].sort();
  }
  const keys = trimmed
    .split(/\r?\n/)
    .map((line) => /batches\/[a-z0-9-]+\/\d{4}-\d{2}-\d{2}_\d{2}-\d{2}\.json/.exec(line)?.[0] ?? "")
    .filter(Boolean);
  return [...new Set(keys)].sort();
}
