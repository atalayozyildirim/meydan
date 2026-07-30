"use client";

import {
  BarChart3,
  Film,
  ImagePlus,
  LoaderCircle,
  MessageCircle,
  PlusCircle,
  Send,
  X,
} from "lucide-react";
import { FeedQuoteCard } from "../../components/feed/FeedQuoteCard";
import GifPickerModal from "../../components/modal/GifPickerModal";
import { CommunityPostCard } from "./CommunityPostCard";
import type { CommunitiesPageContentViewModel } from "./communityViewTypes";

export function CommunityTimelineView({
  model,
}: {
  model: CommunitiesPageContentViewModel;
}) {
  const { activeCommunity, loadingFeed, posts, user } = model;
  const canPost = activeCommunity?.joined || activeCommunity?.creatorId === user?.uid;

  return (
    <>
      {canPost ? (
        <CommunityComposer model={model} />
      ) : (
        <div className="community-join-placeholder">
          <p>
            Bu topluluğa mesaj gönderebilmek ve tartışmalara katılabilmek için bu
            topluluğa katılmalısınız.
          </p>
        </div>
      )}

      <div className="community-posts-list">
        {loadingFeed ? (
          <div className="feed-loading" style={{ padding: "40px 0" }}>
            <div className="spinner" />
            <p>Yazılar yükleniyor...</p>
          </div>
        ) : posts.length > 0 ? (
          posts.map((post) =>
            post ? <CommunityPostCard key={post.id} post={post} model={model} /> : null,
          )
        ) : (
          <div
            className=" flex justify-center flex-col items-center"
            style={{ padding: "48px 20px" }}
          >
            <MessageCircle size={40} className="empty-icon" />
            <h3>Toplulukta Henüz Yazı Yok</h3>
            <p>İlk paylaşımı siz yaparak sohbeti başlatın!</p>
          </div>
        )}
      </div>
    </>
  );
}

function CommunityComposer({ model }: { model: CommunitiesPageContentViewModel }) {
  const {
    activeCommunity,
    error,
    fileInputRef,
    gifEnabled,
    handleCreatePost,
    handleImageSelect,
    handleRemoveImage,
    imageFile,
    imagePreview,
    pollEnabled,
    pollReady,
    postText,
    posting,
    profile,
    quoteTarget,
    safeGifUrl,
    setGifEnabled,
    setGifUrl,
    setPollEnabled,
    setPostText,
    setQuoteTarget,
    uploadProgress,
    user,
  } = model;
  const isSubmitDisabled =
    posting ||
    (!postText.trim() && !imageFile && !safeGifUrl && !pollReady && !quoteTarget);

  return (
    <article className="social-composer community-composer">
      <div className="social-avatar">
        {profile?.photoURL || user?.photoURL ? (
          <img src={profile?.photoURL || user?.photoURL || ""} alt="Profil" />
        ) : (
          (profile?.displayName || user?.displayName || "M").charAt(0).toUpperCase()
        )}
      </div>
      <form onSubmit={handleCreatePost} className="community-composer-form">
        <strong>{profile?.displayName || user?.email}</strong>
        <textarea
          placeholder={`${activeCommunity?.name} topluluğunda bir mesaj paylaş...`}
          value={postText}
          onChange={(event) => setPostText(event.target.value)}
          rows={Math.min(6, Math.max(2, postText.split("\n").length))}
          disabled={posting}
          aria-busy={posting}
        />

        {imagePreview && (
          <div className="composer-image-preview">
            <img src={imagePreview} alt="Paylaşım görseli" />
            <button
              type="button"
              onClick={handleRemoveImage}
              aria-label="Görseli kaldır"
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

        {pollEnabled && <ComposerPoll model={model} />}

        <GifPickerModal
          open={gifEnabled}
          selectedUrl={safeGifUrl}
          title="Topluluk gönderisine GIF ekle"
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

        {error && <p className="composer-error">{error}</p>}

        <div className="composer-actions">
          <input
            type="file"
            accept="image/*"
            ref={fileInputRef}
            onChange={handleImageSelect}
            className="visually-hidden"
          />
          <div className="community-composer-tools">
            <button
              type="button"
              aria-label="Görsel ekle"
              className="tool-button"
              onClick={() => fileInputRef.current?.click()}
              disabled={posting}
            >
              <ImagePlus aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Anket ekle"
              className={pollEnabled ? "tool-button active" : "tool-button"}
              onClick={() => setPollEnabled(!pollEnabled)}
              disabled={posting}
            >
              <BarChart3 aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="GIF ekle"
              className={gifEnabled ? "tool-button active" : "tool-button"}
              onClick={() => setGifEnabled(!gifEnabled)}
              disabled={posting}
            >
              <Film aria-hidden="true" />
            </button>
          </div>

          <button className="post-button" type="submit" disabled={isSubmitDisabled}>
            {posting ? (
              <LoaderCircle className="is-spinning" aria-hidden="true" size={14} />
            ) : (
              <Send aria-hidden="true" size={14} />
            )}
            <span>
              {posting
                ? uploadProgress
                  ? "Yükleniyor..."
                  : "Gönderiliyor..."
                : "Paylaş"}
            </span>
          </button>
        </div>
        {posting && (
          <p className="composer-status" role="status" aria-live="polite">
            {uploadProgress
              ? "Görsel yükleniyor, paylaşım hazırlanıyor."
              : "Paylaşım gönderiliyor, güvenlik kontrolü yapılıyor."}
          </p>
        )}
      </form>
    </article>
  );
}

function ComposerPoll({ model }: { model: CommunitiesPageContentViewModel }) {
  const {
    addPollOption,
    pollOptions,
    pollQuestion,
    removePollOption,
    setPollQuestion,
    updatePollOption,
  } = model;

  return (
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
      {pollOptions.map((option: string, index: number) => (
        <label key={index}>
          Secenek {index + 1}
          <div className="composer-poll-option">
            <input
              value={option}
              onChange={(event) => updatePollOption(index, event.target.value)}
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
        <button className="outline-pill" type="button" onClick={addPollOption}>
          <PlusCircle aria-hidden="true" />
          Secenek ekle
        </button>
      )}
    </div>
  );
}
