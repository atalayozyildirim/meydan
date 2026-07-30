import { normalizeUsername } from "./username";

export function getProfilePath(input: { uid?: string; username?: string }) {
  const username = normalizeUsername(input.username);
  return username ? `/${username}` : `/users/${encodeURIComponent(input.uid || "")}`;
}
