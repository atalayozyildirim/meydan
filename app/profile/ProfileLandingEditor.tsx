"use client";

import {
  BadgeCheck,
  ExternalLink,
  Image as ImageIcon,
  Images,
  Link as LinkIcon,
  Palette,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { type CSSProperties } from "react";
import { useI18n } from "../../context/I18nContext";
import type { CreatorLanding, CreatorLandingSection } from "./profilePageUtils";

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

type ProfileLandingEditorModel = Record<string, any> & {
  landing: CreatorLanding;
  landingMediaUrls: string[];
  setLanding: StateSetter<CreatorLanding>;
};

export function ProfileLandingEditor({ model }: { model: ProfileLandingEditorModel }) {
  const { t } = useI18n();
  const {
    MAX_LANDING_MEDIA,
    addLandingSection,
    landing,
    landingMediaUrls,
    landingMediaUsesLocal,
    moveLandingMedia,
    removeLandingGalleryImage,
    removeLandingSection,
    setLanding,
    setLandingMediaCover,
    updateLandingSection,
    uploadLandingGallery,
    uploadLandingImage,
    uploadingTarget,
  } = model;
  return (
    <div className="creator-landing-editor">
      <div className="creator-landing-editor-head">
        <div>
          <p className="eyebrow">{t("profileLanding.eyebrow")}</p>
          <h3>{t("profileLanding.title")}</h3>
        </div>
        <label className="toggle-field">
          <input
            type="checkbox"
            checked={landing.enabled ?? true}
            onChange={(event) =>
              setLanding((current) => ({
                ...current,
                enabled: event.target.checked,
              }))
            }
          />
          {t("profileLanding.enabled")}
        </label>
        <label className="toggle-field">
          <input
            type="checkbox"
            checked={landing.show_support_feed ?? true}
            onChange={(event) =>
              setLanding((current) => ({
                ...current,
                show_support_feed: event.target.checked,
              }))
            }
          />
          {t("profileLanding.recentSupport")}
        </label>
      </div>
      <div
        className="creator-palette-row"
        aria-label={t("profileLanding.colorPaletteAria")}
      >
        {["#1d9bf0", "#53fc19", "#ff7aa3", "#f5c542", "#b88cff", "#f97316"].map(
          (color) => (
            <button
              className={
                (landing.accentColor ?? "#1d9bf0").toLowerCase() === color
                  ? "selected"
                  : ""
              }
              type="button"
              key={color}
              style={{ backgroundColor: color }}
              onClick={() =>
                setLanding((current) => ({
                  ...current,
                  accentColor: color,
                }))
              }
              aria-label={t("profileLanding.selectColor", { color })}
            />
          ),
        )}
      </div>
      <div className="profile-form-grid">
        <label className="field-label">
          {t("profileLanding.theme")}
          <div className="input-wrap">
            <Palette aria-hidden="true" />
            <select
              value={landing.theme ?? "spotlight"}
              onChange={(event) =>
                setLanding((current) => ({
                  ...current,
                  theme: event.target.value as CreatorLanding["theme"],
                }))
              }
            >
              <option value="spotlight">Spotlight</option>
              <option value="neon">Neon</option>
              <option value="minimal">Minimal</option>
            </select>
          </div>
        </label>
        <label className="field-label">
          {t("profileLanding.accentColor")}
          <div className="input-wrap color-input-wrap">
            <input
              type="color"
              value={landing.accentColor ?? "#1d9bf0"}
              onChange={(event) =>
                setLanding((current) => ({
                  ...current,
                  accentColor: event.target.value,
                }))
              }
              aria-label={t("profileLanding.accentColor")}
            />
            <input
              value={landing.accentColor ?? "#1d9bf0"}
              onChange={(event) =>
                setLanding((current) => ({
                  ...current,
                  accentColor: event.target.value,
                }))
              }
              maxLength={7}
              placeholder="#1d9bf0"
            />
          </div>
        </label>
      </div>
      <div className="creator-card-manager">
        <div className="creator-card-manager-head">
          <div>
            <p className="eyebrow">{t("profileLanding.media.eyebrow")}</p>
            <strong>{t("profileLanding.media.title")}</strong>
            <span>{t("profileLanding.media.copy")}</span>
          </div>
          <span
            className={`creator-storage-pill ${
              landingMediaUsesLocal ? "connected" : ""
            }`}
          >
            <BadgeCheck aria-hidden="true" />
            {landingMediaUsesLocal
              ? t("profileLanding.localConnected")
              : t("profileLanding.localReady")}
          </span>
        </div>
        <label
          className={`creator-card-dropzone ${
            landingMediaUrls.length ? "has-media" : ""
          }`}
        >
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            multiple
            onChange={(event) => void uploadLandingGallery(event.target.files)}
          />
          {landingMediaUrls.length ? (
            <div className="creator-card-stack-preview">
              {landingMediaUrls.slice(0, 5).map((url, index) => (
                <img
                  src={url}
                  alt=""
                  style={{ "--card-index": index } as CSSProperties}
                  key={url}
                />
              ))}
            </div>
          ) : (
            <span>
              <Images aria-hidden="true" />
              {t("profileLanding.selectImages")}
            </span>
          )}
          <strong>
            {uploadingTarget === "gallery"
                  ? t("profileLanding.uploadingLocal")
              : t("profileLanding.cardsCount", {
                  current: landingMediaUrls.length,
                  max: MAX_LANDING_MEDIA,
                })}
          </strong>
        </label>
        {landingMediaUrls.length > 0 && (
          <div className="creator-card-grid">
            {landingMediaUrls.map((url, index) => (
              <article className={index === 0 ? "is-cover" : ""} key={url}>
                <img src={url} alt="" />
                <div>
                  <span>
                    {index === 0
                      ? t("profileLanding.cover")
                      : t("profileLanding.card", { index: index + 1 })}
                  </span>
                  <div>
                    {index > 0 && (
                      <button type="button" onClick={() => setLandingMediaCover(url)}>
                        {t("profileLanding.setCover")}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => moveLandingMedia(url, -1)}
                      aria-label={t("profileLanding.moveForward")}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      disabled={index === landingMediaUrls.length - 1}
                      onClick={() => moveLandingMedia(url, 1)}
                      aria-label={t("profileLanding.moveBack")}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      onClick={() => removeLandingGalleryImage(url)}
                      aria-label={t("profileLanding.deleteCard")}
                    >
                      <X aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
      <div className="profile-form-grid">
        <label className="field-label">
          {t("profileLanding.pageTitle")}
          <div className="input-wrap">
            <Sparkles aria-hidden="true" />
            <input
              value={landing.metaTitle ?? ""}
              onChange={(event) =>
                setLanding((current) => ({
                  ...current,
                  metaTitle: event.target.value,
                }))
              }
              maxLength={70}
              placeholder={t("profileLanding.browserTitlePlaceholder")}
            />
          </div>
        </label>
        <label className="field-label">
          {t("profileLanding.metaIconUrl")}
          <div className="input-wrap">
            <ImageIcon aria-hidden="true" />
            <input
              value={landing.metaIconUrl ?? ""}
              onChange={(event) =>
                setLanding((current) => ({
                  ...current,
                  metaIconUrl: event.target.value,
                }))
              }
              maxLength={600}
              placeholder="https://..."
            />
          </div>
        </label>
      </div>
      <label className="creator-icon-upload">
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          onChange={(event) => void uploadLandingImage(event.target.files?.[0], "icon")}
        />
        {landing.metaIconUrl ? (
          <img src={landing.metaIconUrl} alt="" />
        ) : (
          <ImageIcon aria-hidden="true" />
        )}
        <span>
          {uploadingTarget === "icon"
            ? t("profileLanding.uploadingIcon")
            : t("profileLanding.uploadIcon")}
        </span>
      </label>
      <label className="field-label">
        {t("profileLanding.headline")}
        <div className="input-wrap">
          <Sparkles aria-hidden="true" />
          <input
            value={landing.headline ?? ""}
            onChange={(event) =>
              setLanding((current) => ({
                ...current,
                headline: event.target.value,
              }))
            }
            maxLength={90}
            placeholder={t("profileLanding.headlinePlaceholder")}
          />
        </div>
      </label>
      <textarea
        value={landing.subheadline ?? ""}
        onChange={(event) =>
          setLanding((current) => ({
            ...current,
            subheadline: event.target.value,
          }))
        }
        maxLength={220}
        placeholder={t("profileLanding.subheadlinePlaceholder")}
      />
      <label className="field-label">
        {t("profileLanding.manualCoverUrl")}
        <div className="input-wrap">
          <ImageIcon aria-hidden="true" />
          <input
            value={landing.heroImageUrl ?? ""}
            onChange={(event) =>
              setLanding((current) => ({
                ...current,
                heroImageUrl: event.target.value,
              }))
            }
            maxLength={600}
            placeholder="https://..."
          />
        </div>
      </label>
      <div className="profile-form-grid">
        <label className="field-label">
          {t("profileLanding.primaryButton")}
          <div className="input-wrap">
            <LinkIcon aria-hidden="true" />
            <input
              value={landing.ctaLabel ?? ""}
              onChange={(event) =>
                setLanding((current) => ({
                  ...current,
                  ctaLabel: event.target.value,
                }))
              }
              maxLength={36}
              placeholder={t("profileLanding.primaryButtonPlaceholder")}
            />
          </div>
        </label>
        <label className="field-label">
          {t("profileLanding.primaryLink")}
          <div className="input-wrap">
            <ExternalLink aria-hidden="true" />
            <input
              value={landing.ctaUrl ?? ""}
              onChange={(event) =>
                setLanding((current) => ({
                  ...current,
                  ctaUrl: event.target.value,
                }))
              }
              maxLength={600}
              placeholder="https://..."
            />
          </div>
        </label>
        <label className="field-label">
          {t("profileLanding.secondaryButton")}
          <div className="input-wrap">
            <LinkIcon aria-hidden="true" />
            <input
              value={landing.secondaryLabel ?? ""}
              onChange={(event) =>
                setLanding((current) => ({
                  ...current,
                  secondaryLabel: event.target.value,
                }))
              }
              maxLength={36}
              placeholder={t("profileLanding.secondaryButtonPlaceholder")}
            />
          </div>
        </label>
        <label className="field-label">
          {t("profileLanding.secondaryLink")}
          <div className="input-wrap">
            <ExternalLink aria-hidden="true" />
            <input
              value={landing.secondaryUrl ?? ""}
              onChange={(event) =>
                setLanding((current) => ({
                  ...current,
                  secondaryUrl: event.target.value,
                }))
              }
              maxLength={600}
              placeholder="https://..."
            />
          </div>
        </label>
      </div>
      <div className="creator-section-builder">
        <div className="creator-builder-section-head">
          <div>
            <p className="eyebrow">{t("profileLanding.sections.eyebrow")}</p>
            <strong>{t("profileLanding.sections.title")}</strong>
          </div>
          <div className="creator-add-buttons">
            <button type="button" onClick={() => addLandingSection("text")}>
              <Plus aria-hidden="true" />
              {t("profileLanding.addText")}
            </button>
            <button type="button" onClick={() => addLandingSection("image")}>
              <ImageIcon aria-hidden="true" />
              {t("profileLanding.addImage")}
            </button>
            <button type="button" onClick={() => addLandingSection("link")}>
              <LinkIcon aria-hidden="true" />
              {t("profileLanding.addLink")}
            </button>
          </div>
        </div>
        {(landing.sections ?? []).map((section) => (
          <article className="creator-section-card" key={section.id}>
            <div className="creator-section-card-head">
              <select
                value={section.type}
                onChange={(event) =>
                  updateLandingSection(section.id, {
                    type: event.target.value as CreatorLandingSection["type"],
                  })
                }
              >
                <option value="text">{t("profileLanding.typeText")}</option>
                <option value="image">{t("profileLanding.typeImage")}</option>
                <option value="link">{t("profileLanding.typeLink")}</option>
              </select>
              <button
                type="button"
                onClick={() => removeLandingSection(section.id)}
                aria-label={t("profileLanding.deleteSection")}
              >
                <Trash2 aria-hidden="true" />
              </button>
            </div>
            <input
              value={section.title ?? ""}
              onChange={(event) =>
                updateLandingSection(section.id, {
                  title: event.target.value,
                })
              }
              maxLength={70}
              placeholder={t("profileLanding.titlePlaceholder")}
            />
            {section.type !== "link" && (
              <textarea
                value={section.body ?? ""}
                onChange={(event) =>
                  updateLandingSection(section.id, {
                    body: event.target.value,
                  })
                }
                maxLength={260}
                placeholder={t("profileLanding.bodyPlaceholder")}
              />
            )}
            {section.type === "image" && (
              <>
                <label className="creator-section-upload">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={(event) =>
                      void uploadLandingImage(
                        event.target.files?.[0],
                        `section:${section.id}`,
                      )
                    }
                  />
                  {section.imageUrl ? (
                    <img src={section.imageUrl} alt="" />
                  ) : (
                    <span>
                      <Upload aria-hidden="true" />
                      {t("profileLanding.uploadPhoto")}
                    </span>
                  )}
                </label>
                <input
                  value={section.imageUrl ?? ""}
                  onChange={(event) =>
                    updateLandingSection(section.id, {
                      imageUrl: event.target.value,
                    })
                  }
                  maxLength={600}
                  placeholder="https://..."
                />
              </>
            )}
            {section.type === "link" && (
              <div className="profile-form-grid">
                <input
                  value={section.label ?? ""}
                  onChange={(event) =>
                    updateLandingSection(section.id, {
                      label: event.target.value,
                    })
                  }
                  maxLength={36}
                  placeholder={t("profileLanding.buttonLabelPlaceholder")}
                />
                <input
                  value={section.url ?? ""}
                  onChange={(event) =>
                    updateLandingSection(section.id, {
                      url: event.target.value,
                    })
                  }
                  maxLength={600}
                  placeholder="https://..."
                />
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
