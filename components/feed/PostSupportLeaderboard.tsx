"use client";

import { Flame, Trophy } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { getProfilePath } from "../../lib/profile/profilePath";
import type { FeedSupportLeader } from "../../util/feed/feedDetailUtils";

export function PostSupportLeaderboard({
  leaders,
  supportTotal,
}: {
  leaders?: FeedSupportLeader[];
  supportTotal: number;
}) {
  const visibleLeaders = (leaders ?? []).filter((leader) => leader.amount > 0);
  if (visibleLeaders.length === 0) return null;

  return (
    <section className="post-support-leaderboard" aria-label="Fire destek liderleri">
      <div className="post-support-leaderboard-head">
        <span>
          <Trophy aria-hidden="true" />
        </span>
        <div>
          <strong>Fire liderleri</strong>
          <small>Bu postta toplam {supportTotal} Fire bırakıldı</small>
        </div>
      </div>
      <div className="post-support-leaderboard-list">
        {visibleLeaders.map((leader, index) => (
          <SupportLeaderRow
            index={index}
            key={leader.supporterId ?? `${leader.displayName}:${index}`}
            leader={leader}
          />
        ))}
      </div>
    </section>
  );
}

function SupportLeaderRow({
  index,
  leader,
}: {
  index: number;
  leader: FeedSupportLeader;
}) {
  const body = (
    <>
      <strong>{leader.displayName}</strong>
      {leader.username && <small>@{leader.username}</small>}
    </>
  );

  return (
    <article className="post-support-leader">
      <span className="post-support-rank">{index + 1}</span>
      <LinkOrSpan
        className="post-support-avatar"
        href={leader.supporterId}
        username={leader.username}
      >
        {leader.photoURL ? (
          <img
            src={leader.photoURL}
            alt={leader.displayName}
            referrerPolicy="no-referrer"
          />
        ) : (
          leader.displayName.charAt(0).toLocaleUpperCase("tr-TR")
        )}
      </LinkOrSpan>
      <div className="post-support-person">
        {leader.supporterId ? (
          <Link
            href={getProfilePath({
              uid: leader.supporterId,
              username: leader.username,
            })}
          >
            {body}
          </Link>
        ) : (
          body
        )}
      </div>
      <div className="post-support-amount">
        <strong>
          <Flame aria-hidden="true" />
          {leader.amount}
        </strong>
        <small>
          {leader.supportCount > 1
            ? `${leader.supportCount} destek · en yüksek ${leader.topAmount}`
            : "tek destek"}
        </small>
      </div>
    </article>
  );
}

function LinkOrSpan({
  children,
  className,
  href,
  username,
}: {
  children: ReactNode;
  className: string;
  href?: string;
  username?: string;
}) {
  if (!href) return <span className={className}>{children}</span>;
  return (
    <Link className={className} href={getProfilePath({ uid: href, username })}>
      {children}
    </Link>
  );
}
