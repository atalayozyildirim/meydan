"use client";

import { ShieldCheck, Trash2, UserPlus, XCircle } from "lucide-react";
import type { StudioModerator } from "../../util/studio/dashboardTypes";

type StudioSettingsModalViewModel = Record<string, any> & {
  moderators: StudioModerator[];
};

export function StudioSettingsModalView({
  model,
}: {
  model: StudioSettingsModalViewModel;
}) {
  const {
    addModerator,
    canManageStudioModerators,
    moderatorBusy,
    moderatorInput,
    moderatorPreview,
    moderatorPreviewStatus,
    moderators,
    removeModerator,
    setModeratorInput,
    setSettingsOpen,
    settingsOpen,
  } = model;
  return (
    <>
      {settingsOpen && canManageStudioModerators && (
        <div
          className="studio-settings-backdrop"
          role="presentation"
          onMouseDown={() => setSettingsOpen(false)}
        >
          <section
            className="studio-settings-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Stream moderator settings"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="creator-band-head">
              <div>
                <p className="eyebrow">Settings</p>
                <h2>Stream moderators</h2>
                <p className="copy studio-ai-sub">
                  This role can only use the Studio quiz panel. It does not grant links, analytics, chat list, or giveaway permissions.
                </p>
              </div>
              <button
                className="feed-refresh-icon"
                type="button"
                onClick={() => setSettingsOpen(false)}
                aria-label="Close settings"
              >
                <XCircle aria-hidden="true" />
              </button>
            </div>

            <div className="studio-moderator-add">
              <input
                className="studio-field"
                value={moderatorInput}
                onChange={(event) => setModeratorInput(event.target.value)}
                placeholder="Type @username"
              />
              <button
                className="post-button"
                type="button"
                disabled={!moderatorPreview || moderatorBusy === "add"}
                onClick={() => void addModerator()}
              >
                <UserPlus aria-hidden="true" /> Mod ver
              </button>
            </div>

            {(moderatorInput.trim() || moderatorPreviewStatus) && (
              <div
                className={`studio-moderator-preview${moderatorPreview ? " ready" : ""}`}
              >
                {moderatorPreview ? (
                  <>
                    <span className="studio-moderator-avatar">
                      {moderatorPreview.photoURL ? (
                        <img
                          src={moderatorPreview.photoURL}
                          alt=""
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <ShieldCheck aria-hidden="true" />
                      )}
                    </span>
                    <div>
                      <strong>
                        {moderatorPreview.displayName ||
                          moderatorPreview.username ||
                          moderatorPreview.uid}
                      </strong>
                      <small>
                        {moderatorPreview.username
                          ? `@${moderatorPreview.username}`
                          : moderatorPreview.uid}
                      </small>
                    </div>
                    <span>Is this the user?</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck aria-hidden="true" />
                    <span>{moderatorPreviewStatus || "Searching user..."}</span>
                  </>
                )}
              </div>
            )}

            <div className="studio-moderator-list">
              {moderators.map((item) => (
                <article key={item.uid}>
                  <span className="studio-moderator-avatar">
                    {item.photoURL ? (
                      <img src={item.photoURL} alt="" referrerPolicy="no-referrer" />
                    ) : (
                      <ShieldCheck aria-hidden="true" />
                    )}
                  </span>
                  <div>
                    <strong>{item.displayName || item.username || item.uid}</strong>
                    <small>{item.username ? `@${item.username}` : item.uid}</small>
                  </div>
                  <button
                    className="outline-pill danger"
                    type="button"
                    disabled={moderatorBusy === item.uid}
                    onClick={() => void removeModerator(item.uid)}
                  >
                    <Trash2 aria-hidden="true" /> Remove
                  </button>
                </article>
              ))}
              {moderators.length === 0 && (
                <p className="wallet-empty">No moderators assigned for this streamer.</p>
              )}
            </div>
          </section>
        </div>
      )}
    </>
  );
}
