"use client";

import {
  BarChart3,
  Film,
  ImagePlus,
  ListMusic,
  PlusCircle,
  RefreshCw,
  Send,
  X,
} from "lucide-react";
import Link from "next/link";
import { FeedQuoteCard } from "../../components/feed/FeedQuoteCard";
import GifPickerModal from "../../components/modal/GifPickerModal";
import { getSpotifyLabel, getSpotifyPlaylist } from "../../lib/platformApis/spotify";
import type { FeedPost } from "./feedPageUtils";

type FeedComposerViewModel = Record<string, any> & {
  pollOptions: string[];
  posts: FeedPost[];
};

export function FeedComposerView({ model }: { model: FeedComposerViewModel }) {
  const {
    addPollOption,
    canPost,
    clearSelectedImage,
    currentPhoto,
    draft,
    draftRef,
    gifEnabled,
    imageInputRef,
    isPosting,
    pollEnabled,
    pollOptions,
    pollQuestion,
    pollReady,
    profile,
    publishPost,
    quoteTarget,
    removePollOption,
    safeGifUrl,
    selectImage,
    selectedImage,
    setDraft,
    setGifEnabled,
    setGifUrl,
    setPollEnabled,
    setPollQuestion,
    setQuoteTarget,
    updatePollOption,
    user,
  } = model;
  return (
    <>
      {canPost ? (
        <article className="social-composer">
          <div className="social-avatar">
            {currentPhoto ? (
              <img
                src={currentPhoto}
                alt={profile?.displayName || user?.email || "Profil"}
                referrerPolicy="no-referrer"
              />
            ) : (
              (profile?.displayName || user?.email || "E")
                .charAt(0)
                .toLocaleUpperCase("tr-TR")
            )}
          </div>
          <div>
            <strong>{profile?.displayName || user?.email}</strong>
            <textarea
              ref={draftRef}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              maxLength={420}
              placeholder="Meydana bir sey yaz"
              disabled={isPosting}
              aria-busy={isPosting}
            />
            {getSpotifyPlaylist(draft) && (
              <div className="spotify-auto-preview">
                <ListMusic aria-hidden="true" />
                {getSpotifyLabel(getSpotifyPlaylist(draft))} otomatik eklenecek
              </div>
            )}
            {selectedImage && (
              <div className="composer-image-preview">
                <img src={selectedImage.previewUrl} alt="Secilen gorsel" />
                <button
                  type="button"
                  onClick={clearSelectedImage}
                  aria-label="Gorseli kaldir"
                >
                  <X aria-hidden="true" />
                </button>
              </div>
            )}
            {quoteTarget && (
              <FeedQuoteCard
                quote={quoteTarget}
                className="composer-quote-card"
                onRemove={() => setQuoteTarget(null)}
              />
            )}
            {pollEnabled && (
              <div className="composer-poll">
                <label>
                  Anket sorusu
                  <input
                    value={pollQuestion}
                    onChange={(event) => setPollQuestion(event.target.value)}
                    maxLength={160}
                    placeholder="Topluluğa ne sormak istersin?"
                  />
                </label>
                {pollOptions.map((option, index) => (
                  <label key={index}>
                    Secenek {index + 1}
                    <div className="composer-poll-option">
                      <input
                        value={option}
                        onChange={(event) =>
                          updatePollOption(index, event.target.value)
                        }
                        maxLength={80}
                        placeholder={`Secenek ${index + 1}`}
                      />
                      {pollOptions.length > 2 && (
                        <button
                          type="button"
                          onClick={() => removePollOption(index)}
                          aria-label="Secenegi kaldir"
                        >
                          <X aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </label>
                ))}
                {pollOptions.length < 4 && (
                  <button
                    className="outline-pill"
                    type="button"
                    onClick={addPollOption}
                  >
                    <PlusCircle aria-hidden="true" />
                    Secenek ekle
                  </button>
                )}
              </div>
            )}
            <GifPickerModal
              open={gifEnabled}
              selectedUrl={safeGifUrl}
              title="Gönderiye GIF ekle"
              onClose={() => setGifEnabled(false)}
              onSelect={(gif) => setGifUrl(gif.url)}
            />
            {safeGifUrl && (
              <div className="selected-gif-row">
                <img src={safeGifUrl} alt="Secilen GIF" />
                <button type="button" onClick={() => setGifUrl("")}>
                  <X aria-hidden="true" />
                  Kaldir
                </button>
              </div>
            )}
            <div className="composer-actions">
              <input
                ref={imageInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="visually-hidden"
                onChange={(event) => selectImage(event.target.files?.[0])}
              />
              <button
                type="button"
                aria-label="Gorsel ekle"
                className="tool-button"
                onClick={() => imageInputRef.current?.click()}
                disabled={isPosting}
              >
                <ImagePlus aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Anket ekle"
                className={pollEnabled ? "tool-button active" : "tool-button"}
                onClick={() => setPollEnabled(!pollEnabled)}
                disabled={isPosting}
              >
                <BarChart3 aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="GIF ekle"
                className={gifEnabled ? "tool-button active" : "tool-button"}
                onClick={() => setGifEnabled(!gifEnabled)}
                disabled={isPosting}
              >
                <Film aria-hidden="true" />
              </button>
              <button
                className="post-button"
                type="button"
                disabled={
                  (!draft.trim() &&
                    !selectedImage &&
                    !pollReady &&
                    !safeGifUrl &&
                    !quoteTarget) ||
                  isPosting
                }
                onClick={publishPost}
              >
                {isPosting ? (
                  <RefreshCw className="is-spinning" aria-hidden="true" />
                ) : (
                  <Send aria-hidden="true" />
                )}
                {isPosting ? "Gönderiliyor..." : "Paylaş"}
              </button>
            </div>
            {isPosting && (
              <p className="composer-status" role="status" aria-live="polite">
                Paylaşım gönderiliyor, güvenlik kontrolü yapılıyor.
              </p>
            )}
          </div>
        </article>
      ) : (
        <article className="public-feed-banner">
          <strong>Feed herkese açık.</strong>
          <span>Paylaşım yapmak, fire gondermek ve yorumlamak icin giriş yap.</span>
          <Link className="post-button" href="/login?next=%2Ffeed">
            Giris yap
          </Link>
        </article>
      )}
    </>
  );
}
