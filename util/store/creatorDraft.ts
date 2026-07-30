import type { CreatorApplicationDraft } from "./types";

export const CREATOR_DRAFT_KEY = "meydan:creator-application-draft";

export function readCreatorDraft(): CreatorApplicationDraft {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(
      window.localStorage.getItem(CREATOR_DRAFT_KEY) ?? "{}",
    ) as CreatorApplicationDraft;
  } catch {
    return {};
  }
}

export function persistCreatorDraft(draft: CreatorApplicationDraft) {
  window.localStorage.setItem(CREATOR_DRAFT_KEY, JSON.stringify(draft));
}

export function clearCreatorDraft() {
  window.localStorage.removeItem(CREATOR_DRAFT_KEY);
}

export function normalizeCreatorPlatform(value?: string) {
  return value === "twitch" || value === "kick" ? value : "kick";
}

export function normalizeE164TurkishPhone(value: string) {
  const digits = value.replace(/\D/g, "");
  if (digits.startsWith("90") && digits.length === 12) return `+${digits}`;
  if (digits.length === 10) return `+90${digits}`;
  return "";
}
