import { cleanText } from "./shared";
import type { TwitchIrcMessage } from "./types";

export function parseTwitchPrivmsg(line: string): TwitchIrcMessage | null {
  if (!line.includes(" PRIVMSG ")) return null;
  const tags: Record<string, string> = {};
  const tagMatch = line.match(/^@([^ ]+) /);
  if (tagMatch) {
    for (const pair of tagMatch[1].split(";")) {
      const [key, value = ""] = pair.split("=");
      tags[key] = value;
    }
  }
  const userMatch = line.match(/display-name=([^;]*)/) ?? line.match(/:([^!]+)!/);
  const messageMatch = line.match(/ PRIVMSG #[^ ]+ :([\s\S]*)$/);
  const viewerName = cleanText(userMatch?.[1]?.replace(/\\s/g, " "), 120);
  const message = cleanText(messageMatch?.[1], 500);
  if (!viewerName || !message) return null;
  return {
    viewerName,
    message,
    externalId: cleanText(tags.id, 120),
    createdAt: tags["tmi-sent-ts"] ? new Date(Number(tags["tmi-sent-ts"])) : undefined,
  };
}
