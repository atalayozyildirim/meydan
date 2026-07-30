import Link from "next/link";
import type { ReactNode } from "react";
import { getProfilePath } from "../lib/profile/profilePath";

export type MentionTextItem = {
  uid: string;
  username: string;
  displayName?: string;
};

function cleanMentionUsername(value: unknown) {
  return typeof value === "string"
    ? value
        .replace(/^@+/, "")
        .toLocaleLowerCase("tr-TR")
        .replace(/[^a-z0-9_]/g, "")
    : "";
}

export default function MentionText({
  text,
  mentions,
  linkMentions = true,
}: {
  text: string;
  mentions?: MentionTextItem[];
  linkMentions?: boolean;
}) {
  const mentionByUsername = new Map(
    (mentions ?? [])
      .map((mention) => [cleanMentionUsername(mention.username), mention] as const)
      .filter(([username, mention]) => Boolean(username && mention.uid)),
  );
  if (!text || mentionByUsername.size === 0) return <>{text}</>;

  const nodes: ReactNode[] = [];
  const mentionPattern = /(^|[^A-Za-z0-9_])@([A-Za-z0-9_]{3,24})(?![A-Za-z0-9_])/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = mentionPattern.exec(text))) {
    const prefix = match[1] ?? "";
    const username = cleanMentionUsername(match[2]);
    const mention = mentionByUsername.get(username);
    const mentionStart = match.index + prefix.length;

    if (!mention) continue;
    if (match.index > lastIndex) nodes.push(text.slice(lastIndex, match.index));
    if (prefix) nodes.push(prefix);

    const label = `@${username}`;
    nodes.push(
      linkMentions ? (
        <Link
          className="mention-link"
          href={getProfilePath({ uid: mention.uid, username: mention.username })}
          key={`${mention.uid}:${mentionStart}`}
          title={mention.displayName || label}
        >
          {label}
        </Link>
      ) : (
        <span className="mention-link" key={`${mention.uid}:${mentionStart}`}>
          {label}
        </span>
      ),
    );
    lastIndex = mentionStart + label.length;
  }

  if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
  return <>{nodes}</>;
}
