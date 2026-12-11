import burnorwishJson from "../brands/burnorwish.json";
import vialongevitaJson from "../brands/vialongevita.json";
import { parseBrand } from "./brand/schema";
import { BURNORWISH_EN } from "./hooks/bank-burnorwish";
import { VIALONGEVITA_EN } from "./hooks/bank-vialongevita";
import type { BrandConfig, FactoryProps, HookCard, RitualMode } from "./types";

function preview(brand: BrandConfig, card: HookCard, mode?: RitualMode): FactoryProps {
  return {
    brand,
    hook: card.hook,
    tension: card.tension,
    payoff: card.payoff,
    typedText: card.typed,
    highlightPhrases: card.highlights,
    seed: 14021,
    durationInFrames: 402,
    easing: "smooth",
    grade: { contrast: 1.04, saturate: 1.02, brightness: 1, hueRotate: 0 },
    ritualMode: mode ?? card.mode ?? "confession",
  };
}

const burnorwish = parseBrand(burnorwishJson, "burnorwish.json");
const vialongevita = parseBrand(vialongevitaJson, "vialongevita.json");
const burnCard = BURNORWISH_EN[0];
const vitaCard = VIALONGEVITA_EN[0];
const storyCard = BURNORWISH_EN[3];

if (!burnCard || !vitaCard || !storyCard) {
  throw new Error("Preview hooks are missing");
}

export const burnorwishPreview = preview(burnorwish, burnCard);
export const vialongevitaPreview = preview(vialongevita, vitaCard, "wish");
export const storyPreview = preview(burnorwish, storyCard, "wish");
