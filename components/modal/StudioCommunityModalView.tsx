"use client";

import { AlertCircle, ImagePlus, Users, XCircle } from "lucide-react";
import { COMMUNITY_NAME_MAX_LENGTH } from "../../util/studio/dashboardUtils";

type StudioCommunityModalViewModel = Record<string, any>;

export function StudioCommunityModalView({
  model,
}: {
  model: StudioCommunityModalViewModel;
}) {
  const {
    canUseCreatorTools,
    clearCommunityAvatar,
    closeCommunityModal,
    communityAvatarInputRef,
    communityAvatarPreview,
    communityBusy,
    communityDescription,
    communityError,
    communityModalOpen,
    communityName,
    createCommunity,
    selectCommunityAvatar,
    setCommunityDescription,
    setCommunityName,
  } = model;
  return (
    <>
      {communityModalOpen && canUseCreatorTools && (
        <div
          className="studio-settings-backdrop"
          role="presentation"
          onMouseDown={closeCommunityModal}
        >
          <section
            className="studio-settings-modal studio-community-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Create community"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="report-modal-head">
              <div>
                <p className="eyebrow">Community</p>
                <h2>Create community</h2>
              </div>
              <button
                type="button"
                aria-label="Close"
                disabled={communityBusy}
                onClick={closeCommunityModal}
              >
                <XCircle aria-hidden="true" />
              </button>
            </div>
            <p className="copy studio-ai-sub">
              When members join, a badge with the community name is added to their profiles. The community appears in the Feed side panel.
            </p>
            <div className="studio-community-photo-row">
              <input
                ref={communityAvatarInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(event) =>
                  selectCommunityAvatar(event.currentTarget.files?.[0])
                }
              />
              <button
                type="button"
                className="studio-community-photo-picker"
                disabled={communityBusy}
                onClick={() => communityAvatarInputRef.current?.click()}
              >
                {communityAvatarPreview ? (
                  <img src={communityAvatarPreview} alt="Community photo" />
                ) : (
                  <>
                    <ImagePlus aria-hidden="true" />
                    <span>
                      <strong>Community photo</strong>
                      <small>JPG, PNG, WEBP veya GIF</small>
                    </span>
                  </>
                )}
              </button>
              {communityAvatarPreview && (
                <button
                  type="button"
                  className="outline-pill"
                  disabled={communityBusy}
                  onClick={clearCommunityAvatar}
                >
                  Remove
                </button>
              )}
            </div>
            <label>
              <span className="studio-community-field-head">
                <span>Community name</span>
                <small>
                  {communityName.trim().length}/{COMMUNITY_NAME_MAX_LENGTH}
                </small>
              </span>
              <input
                className="studio-field"
                value={communityName}
                onChange={(event) => setCommunityName(event.target.value)}
                placeholder="Example: Meydan Stream Team"
                maxLength={COMMUNITY_NAME_MAX_LENGTH}
                autoFocus
              />
            </label>
            <label>
              Short description
              <textarea
                className="studio-field studio-community-textarea"
                value={communityDescription}
                onChange={(event) => setCommunityDescription(event.target.value)}
                placeholder="Describe who this community is for"
                maxLength={180}
              />
            </label>
            {communityError && (
              <div
                style={{
                  padding: "12px 16px",
                  background: "rgba(239, 68, 68, 0.1)",
                  border: "1px solid rgba(239, 68, 68, 0.25)",
                  borderRadius: "12px",
                  color: "#ef4444",
                  fontSize: "0.85rem",
                  fontWeight: 600,
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  marginTop: "12px",
                  marginBottom: "12px",
                }}
              >
                <AlertCircle size={16} style={{ flexShrink: 0 }} />
                <span>{communityError}</span>
              </div>
            )}
            <div className="studio-giveaway-actions">
              <button
                className="outline-pill"
                type="button"
                disabled={communityBusy}
                onClick={closeCommunityModal}
              >
                Cancel
              </button>
              <button
                className="post-button"
                type="button"
                disabled={communityBusy || communityName.trim().length < 3}
                onClick={() => void createCommunity()}
              >
                <Users aria-hidden="true" />
                {communityBusy ? "Creating..." : "Create community"}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
