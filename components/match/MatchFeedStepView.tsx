"use client";

import {
  Flame,
  Heart,
  LogOut,
  MessageCircle,
  PlusCircle,
  RefreshCw,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { FeedPost } from "../../util/match/types";

type MatchFeedStepViewModel = Record<string, any> & {
  feedPosts: FeedPost[];
};

export function MatchFeedStepView({ model }: { model: MatchFeedStepViewModel }) {
  const {
    authUser,
    feedDraft,
    feedError,
    feedPosts,
    formatMessageTime,
    handleSignOut,
    isFeedLoading,
    isPosting,
    loadFeed,
    mongoConfigured,
    name,
    openMatchGate,
    profilePic,
    publishPost,
    setFeedDraft,
    step,
  } = model;
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [failedPostAvatarKeys, setFailedPostAvatarKeys] = useState<Set<string>>(
    new Set(),
  );
  const avatarUrl = profilePic || authUser?.photoURL || "";
  const avatarFallback = (name || authUser?.displayName || "E").charAt(0);

  function postAvatarKey(post: FeedPost) {
    return `${post.authorId}:${post.authorPhoto || ""}`;
  }

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarUrl]);

  return (
    <>
      {step === "feed" && (
        <section className="feed-screen">
          <div className="feed-header">
            <div>
              <p className="eyebrow">Meydan.world</p>
              <h2>Yol meydani</h2>
            </div>
            <button
              className="icon-button"
              type="button"
              onClick={handleSignOut}
              aria-label="Cikis yap"
            >
              <LogOut aria-hidden="true" />
            </button>
          </div>

          <div className="feed-layout">
            <aside className="feed-sidebar">
              {!mongoConfigured && (
                <p className="feed-warning">
                  MongoDB baglantisi yok. Feed su an sadece bu sunucu oturumu icinde
                  tutuluyor.
                </p>
              )}

              <article className="composer">
                <div className="avatar small">
                  {avatarUrl && !avatarFailed ? (
                    <img
                      src={avatarUrl}
                      alt="Profil"
                      onError={() => setAvatarFailed(true)}
                    />
                  ) : (
                    avatarFallback
                  )}
                </div>
                <div>
                  <strong>{name || authUser?.displayName || "Meydan"}</strong>
                  <textarea
                    value={feedDraft}
                    onChange={(event) => setFeedDraft(event.target.value)}
                    maxLength={420}
                    placeholder="Meydana bir sey yaz"
                  />
                  <div className="composer-actions">
                    <span>{420 - feedDraft.length}</span>
                    <button
                      className="post-button"
                      type="button"
                      disabled={!feedDraft.trim() || isPosting}
                      onClick={publishPost}
                    >
                      <PlusCircle aria-hidden="true" />
                      Paylas
                    </button>
                  </div>
                </div>
              </article>

              <div className="feed-tools">
                <button className="ghost" type="button" onClick={openMatchGate}>
                  <Heart aria-hidden="true" />
                  Eşlesmeye geç
                </button>
                <button
                  className="ghost"
                  type="button"
                  disabled={isFeedLoading}
                  onClick={loadFeed}
                >
                  <RefreshCw aria-hidden="true" />
                  Yenile
                </button>
              </div>

              {feedError && <p className="error">{feedError}</p>}

              <section className="feed-side-card">
                <strong>Durum</strong>
                <p>
                  {feedPosts.length} paylaşim listeleniyor. Eşlesmeye girmek icin test
                  kapisi feed icinden acilir.
                </p>
              </section>
            </aside>

            <div className="feed-list" aria-live="polite">
              {feedPosts.length > 0 ? (
                feedPosts.map((post) => (
                  <article className="feed-post" key={post.id}>
                    <div className="avatar small">
                      {post.authorPhoto &&
                      !failedPostAvatarKeys.has(postAvatarKey(post)) ? (
                        <img
                          src={post.authorPhoto}
                          alt={post.authorName}
                          onError={() =>
                            setFailedPostAvatarKeys((current) =>
                              new Set(current).add(postAvatarKey(post)),
                            )
                          }
                        />
                      ) : (
                        post.authorName.charAt(0)
                      )}
                    </div>
                    <div>
                      <div className="post-meta">
                        <strong>{post.authorName}</strong>
                        <span>{formatMessageTime(post.createdAt)}</span>
                      </div>
                      <p>{post.text}</p>
                      <div className="post-stats">
                        <span>
                          <Flame aria-hidden="true" />
                          {post.likes}
                        </span>
                        <span>
                          <MessageCircle aria-hidden="true" />
                          {post.replies}
                        </span>
                      </div>
                    </div>
                  </article>
                ))
              ) : (
                <p className="feed-empty">
                  {isFeedLoading ? "Feed yukleniyor..." : "Henuz paylaşım yok."}
                </p>
              )}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
