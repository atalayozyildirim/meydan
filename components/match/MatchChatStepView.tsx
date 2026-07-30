"use client";

import {
  ArrowLeft,
  Flag,
  Flame,
  Heart,
  MessageCircle,
  Send,
  Sparkles,
  UsersRound,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { ChatMessage, OnlineUser } from "../../util/match/types";

type MatchChatStepViewModel = Record<string, any> & {
  messages: ChatMessage[];
  onlineUsers: OnlineUser[];
};

export function MatchChatStepView({ model }: { model: MatchChatStepViewModel }) {
  const {
    chatRef,
    chatStarted,
    choice,
    clientId,
    connection,
    draft,
    findNewMatch,
    formatMessageTime,
    handleDraftChange,
    handleSendMessage,
    isAta,
    istestTwo,
    matchState,
    messages,
    onlineUsers,
    openMatchReport,
    partner,
    partnerTyping,
    profilePic,
    router,
    sendSocket,
    setChatStarted,
    setChoice,
    showPhotoPreview,
    statusText,
    step,
  } = model;

  const partnerUserId = partner?.userId;
  const viewerUserId = model?.authUser?.uid;
  const partnerPhotoOwner = partnerUserId || partner?.name || "partner";

  const [followBusy, setFollowBusy] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);
  const [fireBusy, setFireBusy] = useState(false);
  const [isFirePanelOpen, setIsFirePanelOpen] = useState(false);
  const [actionStatus, setActionStatus] = useState("");
  const [failedPhotoKeys, setFailedPhotoKeys] = useState<Set<string>>(new Set());

  function photoKey(owner: string, photo?: string) {
    return `${owner}:${photo || ""}`;
  }

  function photoVisible(owner: string, photo?: string) {
    return Boolean(photo && !failedPhotoKeys.has(photoKey(owner, photo)));
  }

  function markPhotoFailed(owner: string, photo?: string) {
    if (!photo) return;
    setFailedPhotoKeys((current) => new Set(current).add(photoKey(owner, photo)));
  }

  function goBackToFeed() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      window.setTimeout(() => {
        if (window.location.pathname === "/match") router.push("/feed");
      }, 250);
      return;
    }
    router.push("/feed");
  }

  useEffect(() => {
    setActionStatus("");
    setIsFirePanelOpen(false);
  }, [partnerUserId]);

  useEffect(() => {
    const run = async () => {
      setIsFollowing(false);
      if (!partnerUserId || !viewerUserId) return;

      try {
        const res = await fetch(
          `/api/follows?targetId=${encodeURIComponent(partnerUserId)}&viewerId=${encodeURIComponent(viewerUserId)}`,
          { cache: "no-store" },
        );
        if (!res.ok) return;
        const data = (await res.json()) as { following?: boolean };
        setIsFollowing(Boolean(data.following));
      } catch {
        // ignore
      }
    };

    void run();
  }, [partnerUserId, viewerUserId]);

  const canActOnPartner = (label: string) => {
    if (!viewerUserId) {
      setActionStatus(`${label} icin giris yapmalisin.`);
      return false;
    }
    if (!partnerUserId || partner?.bot) {
      setActionStatus("Bu eslesmede bagli bir kullanici hesabi yok.");
      return false;
    }
    return true;
  };

  const toggleFollow = async () => {
    if (followBusy || !canActOnPartner("Takip")) return;

    setFollowBusy(true);
    setActionStatus("");
    try {
      const user = model?.authUser as
        | (typeof model.authUser & { uid: string; getIdToken: () => Promise<string> })
        | null;
      const token = await user?.getIdToken().catch(() => "");

      const res = await fetch("/api/follows", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          followerId: viewerUserId,
          followingId: partnerUserId,
          action: isFollowing ? "unfollow" : "follow",
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        following?: boolean;
      };
      if (!res.ok) throw new Error(data.error ?? "Takip islemi tamamlanamadi.");
      if (typeof data.following === "boolean") {
        setIsFollowing(data.following);
        setActionStatus(data.following ? "Takibe alindi." : "Takipten cikildi.");
      }
    } catch (error) {
      setActionStatus(
        error instanceof Error ? error.message : "Takip islemi tamamlanamadi.",
      );
    } finally {
      setFollowBusy(false);
    }
  };

  const sendMatchFire = async (amount: number) => {
    if (fireBusy || !canActOnPartner("Fire gondermek")) return;

    setFireBusy(true);
    setActionStatus("");
    try {
      const user = model?.authUser as
        | (typeof model.authUser & { uid: string; getIdToken: () => Promise<string> })
        | null;
      const token = await user?.getIdToken().catch(() => "");

      const res = await fetch("/api/fire", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          senderId: viewerUserId,
          receiverId: partnerUserId,
          amount,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Fire gonderilemedi.");

      await model?.refreshProfile?.();
      setIsFirePanelOpen(false);
      setActionStatus(`${amount} Fire gonderildi.`);
    } catch (error) {
      setActionStatus(error instanceof Error ? error.message : "Fire gonderilemedi.");
    } finally {
      setFireBusy(false);
    }
  };

  return (
    <>
      {step === "match" && (
        <section
          className={chatStarted ? "match-screen chatting" : "match-screen"}
          data-match-ui
          aria-label="Match ekranı"
        >
          <div className="match-bg" aria-hidden="true" />
          <div className="match-header">
            <button
              className="ghost match-back z-30"
              type="button"
              onClick={goBackToFeed}
              aria-label="Feed'e don"
            >
              <ArrowLeft aria-hidden="true" />
            </button>

            <div>
              <p className="eyebrow">
                {matchState === "matched" ? "Yeni eslesme" : "Eslesme aranıyor"}
              </p>
              <h2>
                {partner
                  ? istestTwo
                    ? "Ata ile eslestin"
                    : isAta
                      ? `${partner.name} ile eslestin`
                      : "Yeni biriyle eslestin"
                  : isAta
                    ? "testTwo bekleniyor"
                    : "Gercek eşlesme bekleniyor"}
              </h2>
            </div>

            <div className="match-pill">
              <Heart aria-hidden="true" />
              {partner ? partner.compatibility : "Canli"}
            </div>
          </div>

          {photoVisible("self", profilePic) && !chatStarted && (
            <div className="own-avatar-preview">
              <img
                src={profilePic}
                alt="Senin profil resmin"
                onClick={() => showPhotoPreview(profilePic)}
                onError={() => markPhotoFailed("self", profilePic)}
              />
            </div>
          )}

          <div
            className={
              matchState === "matched"
                ? "match-feedback found"
                : "match-feedback searching"
            }
            aria-live="polite"
          >
            <span className="loading-ring" aria-hidden="true" />
            <div>
              <strong>
                {matchState === "matched" ? "Bulundu" : "Eslesme araniyor"}
              </strong>
              <p>
                {matchState === "matched"
                  ? istestTwo
                    ? "Sana ayrilan eslesme acildi."
                    : isAta
                      ? "testTwo ile sohbet hazir."
                      : `${partner?.name ?? "Eslesmen"} hazir. Sohbet baslayabilir.`
                  : isAta
                    ? "testTwo girince ekran otomatik acilacak."
                    : "Uygun biri gelince ekran otomatik yenilenecek."}
              </p>
            </div>
          </div>

          <article className="profile-card">
            <div className={istestTwo && partner ? "avatar cinematic" : "avatar"}>
              {partner?.profilePic &&
              photoVisible(partnerPhotoOwner, partner.profilePic) ? (
                <img
                  src={partner.profilePic}
                  alt={`${partner.name} profil resmi`}
                  onClick={() => showPhotoPreview(partner.profilePic!)}
                  onError={() => markPhotoFailed(partnerPhotoOwner, partner.profilePic)}
                />
              ) : (
                (partner?.initial ?? "...")
              )}
            </div>

            <div>
              <h3>{partner ? partner.name : "Kuyrukta"}</h3>
              <p>
                {partner
                  ? partner.bot
                    ? "Bu eslesme sadece sana acildi; romantik kismini sistem bile fazla kurcalamiyor."
                    : isAta
                      ? "Ata olarak gercek zamanli sohbet ediyorsun."
                      : "Mesajlar iki tarafa anlik gider."
                  : statusText}
              </p>

              {partner?.city && !partner.bot && (
                <p>
                  {partner.city}
                  {typeof partner.distanceKm === "number"
                    ? ` · ${partner.distanceKm} km`
                    : ""}
                </p>
              )}
            </div>

            <div className="compatibility">
              <span>{partner?.compatibility ?? "--"}</span>
              <small>{partner ? "uyum" : "bekle"}</small>
            </div>
          </article>

          {istestTwo && partner && !chatStarted && (
            <div className="special-match-card">
              <Sparkles aria-hidden="true" />
              <div>
                <strong>Ata ile eslestin</strong>
                <p>Bu kart sadece sana acildi. Simdi sahne sohbetin.</p>
              </div>
            </div>
          )}

          {partner && !chatStarted && (
            <div className="decision-panel">
              <div className="presence">
                <span className="presence-dot" />
                {partner.name} online
              </div>

              <div className="decision-actions">
                {choice !== "Sevdim" && (
                  <button
                    className={
                      choice === "Sevdim" ? "love-choice active" : "love-choice"
                    }
                    type="button"
                    onClick={() => setChoice("Sevdim")}
                  >
                    Sevdim
                  </button>
                )}

                {choice !== (istestTwo ? "Sevdim-2" : "Sevmedim") && (
                  <button
                    className={
                      choice === (istestTwo ? "Sevdim-2" : "Sevmedim")
                        ? "love-choice muted active"
                        : "love-choice muted"
                    }
                    type="button"
                    onClick={() => {
                      const selected = istestTwo ? "Sevdim-2" : "Sevmedim";
                      setChoice(selected);
                      if (!istestTwo) findNewMatch();
                    }}
                  >
                    {istestTwo ? "Sevdim" : "Sevmedim"}
                  </button>
                )}

                <button
                  className="chat-start"
                  type="button"
                  disabled={!choice}
                  onClick={() => setChatStarted(true)}
                >
                  Sohbet baslat
                </button>

                {partnerUserId && !partner?.bot && (
                  <button
                    className="outline-pill follow-toggle"
                    type="button"
                    disabled={followBusy}
                    onClick={() => void toggleFollow()}
                  >
                    {followBusy
                      ? "Isleniyor..."
                      : isFollowing
                        ? "Takiptesin"
                        : "Takip et"}
                  </button>
                )}

                {partnerUserId && !partner?.bot && (
                  <button
                    className="outline-pill fire-send-button"
                    type="button"
                    disabled={fireBusy}
                    onClick={() => {
                      setActionStatus("");
                      setIsFirePanelOpen((current) => !current);
                    }}
                  >
                    <Flame aria-hidden="true" />
                    {fireBusy ? "Gonderiliyor..." : "Fire gonder"}
                  </button>
                )}

                {isFirePanelOpen && partnerUserId && !partner?.bot && (
                  <div className="match-fire-panel">
                    {[5, 10, 25, 50].map((amount) => (
                      <button
                        key={amount}
                        type="button"
                        disabled={fireBusy}
                        onClick={() => void sendMatchFire(amount)}
                      >
                        <Flame aria-hidden="true" />
                        {amount}
                      </button>
                    ))}
                  </div>
                )}

                {actionStatus && (
                  <p className="match-action-status" aria-live="polite">
                    {actionStatus}
                  </p>
                )}
              </div>
            </div>
          )}

          {isAta && (
            <section className="online-users-panel" aria-live="polite">
              <div className="online-users-head">
                <div>
                  <p className="eyebrow">Ata paneli</p>
                  <strong>Giris yapmislar</strong>
                </div>
                <span>
                  <UsersRound aria-hidden="true" />
                  {onlineUsers.length}
                </span>
              </div>

              <div className="online-users-list">
                {onlineUsers.length > 0 ? (
                  onlineUsers.map((user) => (
                    <article className="online-user" key={user.id}>
                      <div className="online-user-avatar">
                        {user.profilePic && photoVisible(user.id, user.profilePic) ? (
                          <img
                            src={user.profilePic}
                            alt={`${user.name} profil resmi`}
                            onClick={() => showPhotoPreview(user.profilePic!)}
                            onError={() => markPhotoFailed(user.id, user.profilePic)}
                          />
                        ) : (
                          user.initial
                        )}
                      </div>
                      <div>
                        <strong>{user.name}</strong>
                        <p>
                          {user.isAta
                            ? "Sen"
                            : user.matchedWith
                              ? `${user.matchedWith} ile eslesmis`
                              : user.status === "waiting"
                                ? "Eslesme bekliyor"
                                : "Online"}
                        </p>
                      </div>
                      <span
                        className={
                          user.status === "matched"
                            ? "user-status matched"
                            : "user-status"
                        }
                      >
                        {user.status === "matched" ? "Eslesmede" : "Bekliyor"}
                      </span>
                    </article>
                  ))
                ) : (
                  <p className="online-empty">Henuz giris yapan yok.</p>
                )}
              </div>
            </section>
          )}

          {(chatStarted || !partner) && (
            <div className={chatStarted ? "chat" : "chat locked"} ref={chatRef}>
              {messages.map((message) => {
                const isMine = message.from === clientId;
                const isMatched = matchState === "matched";

                return (
                  <div
                    className={isMine ? "bubble yours" : "bubble theirs"}
                    key={message.id}
                  >
                    <div className="bubble-head">
                      <strong>{isMine ? "Sen" : message.name}</strong>
                      <small className="message-meta">
                        {formatMessageTime(message.sentAt)}
                        {isMine && isMatched ? " · Goruldu" : ""}
                      </small>
                    </div>

                    <p className="bubble-text">{message.text}</p>

                    {message.from !== clientId && isMatched && (
                      <div className="reaction-buttons">
                        <button
                          className="reaction-btn"
                          type="button"
                          onClick={() =>
                            sendSocket({
                              type: "react",
                              messageId: message.id,
                              emoji: "❤️",
                            })
                          }
                          title="Kalp"
                        >
                          ❤️
                        </button>
                        <button
                          className="reaction-btn"
                          type="button"
                          onClick={() =>
                            sendSocket({
                              type: "react",
                              messageId: message.id,
                              emoji: "😊",
                            })
                          }
                          title="Gülücük"
                        >
                          😊
                        </button>
                      </div>
                    )}

                    {message.reactions && Object.keys(message.reactions).length > 0 && (
                      <div className="reactions-display">
                        {Object.entries(message.reactions).map(([emoji, count]) => (
                          <span key={emoji} className="reaction-count">
                            {emoji} {count}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              {partnerTyping && (
                <div className="typing-indicator">
                  <span />
                  <span />
                  <span />
                  {partner?.name} yaziyor
                </div>
              )}
            </div>
          )}

          <div className="action-row">
            {partner && (
              <button
                className="ghost report-match-button"
                type="button"
                onClick={openMatchReport}
              >
                <Flag aria-hidden="true" />
                Sikayet et
              </button>
            )}

            <button
              className="ghost"
              type="button"
              disabled={connection !== "connected" || matchState === "waiting"}
              onClick={findNewMatch}
            >
              {matchState === "waiting" ? "Araniyor..." : "Yeni eslesme ara"}
            </button>

            {chatStarted && (
              <div className="message-box">
                <MessageCircle aria-hidden="true" />
                <input
                  value={draft}
                  disabled={matchState !== "matched"}
                  onChange={(event) => handleDraftChange(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") handleSendMessage();
                  }}
                  placeholder={
                    matchState === "matched" ? "Mesaj yaz" : "Eslesme bekleniyor"
                  }
                />
                <button
                  type="button"
                  disabled={matchState !== "matched"}
                  onClick={handleSendMessage}
                  aria-label="Mesaj gonder"
                >
                  <Send aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </section>
      )}
    </>
  );
}
