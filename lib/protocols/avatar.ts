import type { ProtocolGender } from "@/lib/protocols/build";

export type SkinTone = "porcelain" | "warm" | "tan" | "deep";
export type HairColor = "blonde" | "brown" | "black" | "auburn" | "silver";
export type OutfitTone = "cream" | "sage" | "terracotta" | "slate";

export type FlowAvatar = {
  gender: ProtocolGender;
  skin: SkinTone;
  hair: HairColor;
  outfit: OutfitTone;
  ready: boolean;
};

/** v2 — male instructional sheet look (slate kit + silver hair) is the default for men. */
export const AVATAR_KEY = "vlv_flow_avatar_v2";

export const SKIN_HEX: Record<SkinTone, string> = {
  porcelain: "#f3d7c4",
  warm: "#e2b48c",
  tan: "#c48a5c",
  deep: "#8a5536",
};

export const HAIR_HEX: Record<HairColor, string> = {
  blonde: "#d4b06a",
  brown: "#6b4226",
  black: "#1f1712",
  auburn: "#8a3b24",
  // White/silver crown like male-60-realistic-v2 sheet.
  silver: "#d8d4ce",
};

export const OUTFIT_HEX: Record<OutfitTone, string> = {
  cream: "#efe2c8",
  sage: "#8ea08a",
  terracotta: "#b56a4a",
  // Muted blue-grey crew tee from male-60-realistic-v2.
  slate: "#6d7784",
};

export const DEFAULT_AVATAR: FlowAvatar = {
  gender: "female",
  skin: "warm",
  hair: "brown",
  outfit: "sage",
  ready: false,
};

/** Sheet-aligned starter look for protocol gender (male 60+ instructional panels). */
export function defaultAvatarFor(gender: ProtocolGender): FlowAvatar {
  if (gender === "male") {
    return { gender: "male", skin: "warm", hair: "silver", outfit: "slate", ready: false };
  }
  return { ...DEFAULT_AVATAR, gender: "female" };
}

export function isFlowAvatar(value: unknown): value is FlowAvatar {
  if (!value || typeof value !== "object") return false;
  const row = value as FlowAvatar;
  return (
    (row.gender === "female" || row.gender === "male") &&
    row.skin in SKIN_HEX &&
    row.hair in HAIR_HEX &&
    row.outfit in OUTFIT_HEX &&
    typeof row.ready === "boolean"
  );
}

export function readAvatar(): FlowAvatar {
  return readAvatarStored() ?? DEFAULT_AVATAR;
}

/** null when nothing valid is persisted yet (distinguishes from default female). */
export function readAvatarStored(): FlowAvatar | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(AVATAR_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    return isFlowAvatar(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function writeAvatar(avatar: FlowAvatar): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(AVATAR_KEY, JSON.stringify(avatar));
  window.dispatchEvent(new CustomEvent("vlv-avatar"));
}

export function avatarColors(avatar: FlowAvatar) {
  return {
    skin: SKIN_HEX[avatar.skin],
    hair: HAIR_HEX[avatar.hair],
    outfit: OUTFIT_HEX[avatar.outfit],
    ink: "#1c140c",
    accent: "#8a6a2f",
  };
}
