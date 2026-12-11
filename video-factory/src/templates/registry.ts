export const TEMPLATE_TO_COMPOSITION: Record<string, string> = {
  "ritual-split": "RitualSplit",
  "editorial-shock": "EditorialShock",
  "editorial-reveal": "EditorialReveal",
  "story-hook": "StoryHook",
};

export function compositionForTemplate(template: string): string {
  const id = TEMPLATE_TO_COMPOSITION[template];
  if (!id) {
    throw new Error(`Unknown template "${template}". Known: ${Object.keys(TEMPLATE_TO_COMPOSITION).join(", ")}`);
  }
  return id;
}
