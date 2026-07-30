"use client";

import { formatCount, formatDate } from "../../util/studio/dashboardUtils";

type StudioCompactList = {
  items: Array<Record<string, any>>;
  total: number;
  hidden: number;
};

type StudioChatPanelViewModel = Record<string, any> & {
  visibleKickChat: StudioCompactList;
  visibleLiveChatters: StudioCompactList;
  visibleRecentChatters: StudioCompactList;
};

export function StudioChatPanelView({ model }: { model: StudioChatPanelViewModel }) {
  const {
    canUseCreatorTools,
    liveAudienceTotal,
    platform,
    tab,
    toolData,
    visibleKickChat,
    visibleLiveChatters,
    visibleRecentChatters,
  } = model;
  return (
    <>
      {canUseCreatorTools && tab === "chat" && (
        <div className="studio-tab-panel-inner studio-scroll-panel">
          <section className="creator-link-board studio-panel-section">
            <div className="creator-band-head">
              <div>
                <p className="eyebrow">People in the live stream</p>
                <h2>
                  {formatCount(liveAudienceTotal || visibleLiveChatters.total)} people
                </h2>
                <p className="copy studio-ai-sub">
                  {toolData?.liveChatters?.label ?? "Live chatter list"}
                </p>
              </div>
            </div>
            <div className="studio-chatter-grid">
              {visibleLiveChatters.items.map((item) => (
                <article key={item.id ?? item.viewerName}>
                  <div>
                    <strong>{item.viewerName || "Viewer"}</strong>
                    <small>{item.source === "twitch_api" ? "live" : "active"}</small>
                  </div>
                  <p>
                    {item.source === "twitch_api"
                      ? "In Twitch chat room"
                      : "In chat during the last 10 min"}
                  </p>
                  <span>{item.lastSeenAt ? formatDate(item.lastSeenAt) : "now"}</span>
                </article>
              ))}
              {visibleLiveChatters.total === 0 && (
                <p className="wallet-empty">
                  No live people list yet. For Twitch, reconnect and grant chatters permission; for Kick, the list fills as chat messages arrive.
                </p>
              )}
            </div>
            {visibleLiveChatters.hidden > 0 && (
              <p className="studio-list-cap-note">
                Showing first {formatCount(visibleLiveChatters.items.length)} active people
                shown · total {formatCount(visibleLiveChatters.total)}
              </p>
            )}
          </section>
          <section className="creator-link-board studio-panel-section">
            <div className="creator-band-head">
              <div>
                <p className="eyebrow">Last active chatters</p>
                <h2>{formatCount(visibleRecentChatters.total)} people</h2>
              </div>
            </div>
            <div className="studio-chatter-grid">
              {visibleRecentChatters.items.map((item) => (
                <article key={item.id ?? item.viewerName}>
                  <div>
                    <strong>{item.viewerName || "Viewer"}</strong>
                    <small>{item.messages ?? 0} messages</small>
                  </div>
                  <p>{item.lastMessage || "No last message"}</p>
                  <span>{formatDate(item.lastSeenAt)}</span>
                </article>
              ))}
              {visibleRecentChatters.total === 0 && (
                <p className="wallet-empty">No active chatters yet.</p>
              )}
            </div>
            {visibleRecentChatters.hidden > 0 && (
              <p className="studio-list-cap-note">
                Showing first {formatCount(visibleRecentChatters.items.length)} active people
                shown · total {formatCount(visibleRecentChatters.total)}
              </p>
            )}
          </section>
          <section className="creator-link-board studio-panel-section">
            <div className="creator-band-head">
              <div>
                <p className="eyebrow">Live chat</p>
                <h2>{platform.chatLabel}</h2>
              </div>
            </div>
            <div className="wallet-history-list">
              {visibleKickChat.items.map((item) => (
                <article key={item.id}>
                  <span>{item.viewerName || "Viewer"}</span>
                  <strong>{item.command ? `!${item.command}` : "message"}</strong>
                  <small>{item.message}</small>
                </article>
              ))}
              {visibleKickChat.total === 0 && (
                <p className="wallet-empty">No chat records yet.</p>
              )}
            </div>
            {visibleKickChat.hidden > 0 && (
              <p className="studio-list-cap-note">
                Last {formatCount(visibleKickChat.items.length)} messages shown ·
                total {formatCount(visibleKickChat.total)}
              </p>
            )}
          </section>
        </div>
      )}
    </>
  );
}
