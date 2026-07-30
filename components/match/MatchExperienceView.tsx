"use client";

import {
  Apple,
  BadgeCheck,
  ChevronRight,
  Chrome,
  Flag,
  Heart,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  Star,
  UserRoundCheck,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { PointerEvent } from "react";
import { questions } from "../../util/match/matchConfig";
import type { ChatMessage, FeedPost, OnlineUser } from "../../util/match/types";
import { MatchChatStepView } from "./MatchChatStepView";
import { MatchFeedStepView } from "./MatchFeedStepView";

type MatchExperienceViewModel = Record<string, any> & {
  currentQuestion: { answer: string; options: string[]; question: string };
  feedPosts: FeedPost[];
  messages: ChatMessage[];
  onlineUsers: OnlineUser[];
};

export function MatchExperienceView({ model }: { model: MatchExperienceViewModel }) {
  const {
    ataCode,
    audioRef,
    authError,
    closeMatchReport,
    closePhotoPreview,
    connection,
    currentQuestion,
    currentQuestionIndex,
    handleNameSubmit,
    handleProfilePicChange,
    handleQuizSubmit,
    isAta,
    isReportOpen,
    isReporting,
    isValidating,
    istestTwo,
    musicBlocked,
    musicEnabled,
    name,
    nameError,
    partner,
    previewPhoto,
    profilePic,
    quizProgress,
    removeProfilePic,
    reportMatchPartner,
    reportReason,
    router,
    selectedAnswer,
    setAtaCode,
    setName,
    setNameError,
    setReportReason,
    setSelectedAnswer,
    signIn,
    startMatching,
    step,
    testTwoAudioRef,
    toggleIntroMusic,
  } = model;

  const updateMatchPointer = (event: PointerEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty(
      "--match-pointer-x",
      `${event.clientX - rect.left}px`,
    );
    event.currentTarget.style.setProperty(
      "--match-pointer-y",
      `${event.clientY - rect.top}px`,
    );
  };

  const resetMatchPointer = (event: PointerEvent<HTMLElement>) => {
    event.currentTarget.style.setProperty("--match-pointer-x", "50%");
    event.currentTarget.style.setProperty("--match-pointer-y", "50%");
  };

  return (
    <main className="shell match-shell">
      <audio ref={audioRef} src="/felek.mp3" preload="auto" playsInline loop autoPlay />
      <audio ref={testTwoAudioRef} src="/" preload="auto" />
      <section
        className={
          step === "match"
            ? "match-app match-app--match"
            : step === "feed"
              ? "match-app match-app--feed"
              : "match-app"
        }
        aria-label="Meydan uygulama prototipi"
        onPointerLeave={resetMatchPointer}
        onPointerMove={updateMatchPointer}
      >
        <div className="ambient" />
        <div className="status">
          <span>Meydan</span>
          <div className="match-status-actions">
            <button
              className="match-sound-toggle"
              type="button"
              onClick={toggleIntroMusic}
              aria-label={musicEnabled ? "Sesi kapat" : "Sesi ac"}
            >
              {musicEnabled ? (
                <Volume2 aria-hidden="true" />
              ) : (
                <VolumeX aria-hidden="true" />
              )}
              <span>
                {musicEnabled ? "ses acik" : musicBlocked ? "sesi ac" : "sessiz"}
              </span>
            </button>
            <span className={`live-dot ${connection}`}>{connection}</span>
          </div>
        </div>

        {step === "profile" && (
          <section className="panel intro-panel">
            <div className="brand-mark">
              <Heart aria-hidden="true" />
            </div>
            <p className="eyebrow">Alevi date platformu</p>
            <h1>Profilini tamamla.</h1>
            <p className="copy">
              Giriş tamam. Ismini kontrol et, sonra kisa testi gecip eslesmeye
              gir.
            </p>

            <button
              className="music-toggle"
              type="button"
              onClick={toggleIntroMusic}
              aria-label={musicEnabled ? "Muzigi kapat" : "Muzigi ac"}
            >
              {musicEnabled ? (
                <Volume2 aria-hidden="true" />
              ) : (
                <VolumeX aria-hidden="true" />
              )}
              {musicEnabled
                ? "Muzik acik"
                : musicBlocked
                  ? "Muzigi baslat"
                  : "Muzik hazir"}
            </button>

            <label className="field-label" htmlFor="profile-pic-upload">
              Profil resmi
            </label>
            <div className="profile-photo-field">
              <input
                id="profile-pic-upload"
                type="file"
                accept="image/*"
                onChange={handleProfilePicChange}
              />
              <label htmlFor="profile-pic-upload" className="profile-photo-upload">
                {profilePic ? (
                  <img
                    src={profilePic}
                    alt="Profil resmi"
                    onError={removeProfilePic}
                  />
                ) : (
                  <span>Resim yükle</span>
                )}
              </label>
              {profilePic && (
                <button
                  className="remove-photo"
                  type="button"
                  onClick={removeProfilePic}
                >
                  Kaldır
                </button>
              )}
            </div>

            <label className="field-label" htmlFor="name">
              Isim
            </label>
            <div className="input-wrap">
              <UserRoundCheck aria-hidden="true" />
              <input
                id="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") handleNameSubmit();
                }}
                placeholder="testTwo"
              />
            </div>
            {isAta && (
              <>
                <label className="field-label" htmlFor="ata-code">
                  Ata kodu
                </label>
                <div className="input-wrap">
                  <LockKeyhole aria-hidden="true" />
                  <input
                    id="ata-code"
                    value={ataCode}
                    onChange={(event) => setAtaCode(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") handleNameSubmit();
                    }}
                    placeholder="Sadece Ata"
                    type="password"
                  />
                </div>
              </>
            )}
            {nameError && <p className="error">{nameError}</p>}

            <button
              className="primary"
              type="button"
              onClick={handleNameSubmit}
              disabled={isValidating}
            >
              {isValidating ? "Isim kontrol ediliyor..." : "Teste gec"}
              <ChevronRight aria-hidden="true" />
            </button>
          </section>
        )}

        {step === "blocked" && (
          <section className="panel blocked-panel" role="alert" aria-live="assertive">
            <div className="blocked-icon">
              <LockKeyhole aria-hidden="true" />
            </div>
            <p className="eyebrow danger">Erisim reddedildi</p>
            <h2>Sistemden cikarildin.</h2>
            <p className="copy">
              Yol kontrolunde yanlis cevap verildi. Sosyal alanlara erisim icin testi
              basariyla tamamlamalisin.
            </p>
            <button
              className="primary danger-button"
              type="button"
              onClick={() => {
                setNameError("");
                router.push("/test");
              }}
            >
              Teste don
              <ChevronRight aria-hidden="true" />
            </button>
          </section>
        )}

        {step === "quiz" && (
          <section className="panel quiz-panel">
            <div className="section-top">
              <div>
                <p className="eyebrow">Yol kontrolu</p>
                <h2>Alevimisin</h2>
              </div>
              <div className="score-ring">
                {currentQuestionIndex + 1}/{questions.length}
              </div>
            </div>

            <div className="quiz-progress" aria-hidden="true">
              <span style={{ width: `${quizProgress}%` }} />
            </div>

            <article className="question single-question">
              <p>{currentQuestion.question}</p>
              <div className="options">
                {currentQuestion.options.map((option, optionIndex) => (
                  <button
                    className={selectedAnswer === option ? "option active" : "option"}
                    key={`${currentQuestionIndex}-${optionIndex}-${option}`}
                    type="button"
                    onClick={() => setSelectedAnswer(option)}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </article>

            <button
              className="primary"
              type="button"
              disabled={!selectedAnswer}
              onClick={handleQuizSubmit}
            >
              {currentQuestionIndex === questions.length - 1
                ? "Kontrol et"
                : "Devam et"}
              <ShieldCheck aria-hidden="true" />
            </button>
          </section>
        )}

        {step === "auth" && (
          <section className="panel auth-panel">
            <div className="approval-orbit">
              <ShieldCheck aria-hidden="true" />
              <BadgeCheck aria-hidden="true" />
              <Sparkles aria-hidden="true" />
            </div>
            <p className="eyebrow">Yerel giris</p>
            <h2>Önce hesabina gir.</h2>
            <p className="copy">
              Google ve Apple girisi devre disi. Hesabina login ekranindan email ile gir.
            </p>

            <div className="auth-actions">
              <button
                className="auth-button"
                type="button"
                disabled={true}
                onClick={() => signIn("google")}
              >
                <Chrome aria-hidden="true" />
                Google ile gir
              </button>
              <button
                className="auth-button"
                type="button"
                disabled={true}
                onClick={() => signIn("apple")}
              >
                <Apple aria-hidden="true" />
                Apple ile gir
              </button>
            </div>
            {authError && <p className="error">{authError}</p>}
          </section>
        )}

        <MatchFeedStepView model={model} />
        {step === "approved" && (
          <section className="panel approved-panel">
            <div className="approval-orbit">
              <Sparkles aria-hidden="true" />
              <BadgeCheck aria-hidden="true" />
              <Star aria-hidden="true" />
            </div>
            <p className="eyebrow">Seçim tamamlandi</p>
            {istestTwo ? (
              <h2>Atanin sevdigi kadin, muhtesem Alevi olarak secildiniz.</h2>
            ) : isAta ? (
              <h2>Ata paneli hazir.</h2>
            ) : (
              <h2>Profilin onaylandi, gercek eşlesme havuzu hazir.</h2>
            )}
            <p className="copy">
              {istestTwo
                ? "Sana ayrilan eslesme sessizce acilacak."
                : isAta
                  ? "testTwo online oldugunda sohbet buradan acilacak."
                  : "Baska bir gercek kullanici online olunca sohbet otomatik baslayacak."}
            </p>
            <button
              className="primary"
              type="button"
              disabled={connection !== "connected"}
              onClick={startMatching}
            >
              {istestTwo
                ? "Kalbimi bul"
                : isAta
                  ? "testTwo'i bekle"
                  : "Gercek eslesmeye gir"}
              <Heart aria-hidden="true" />
            </button>
          </section>
        )}

        <MatchChatStepView model={model} />
        {isReportOpen && partner && (
          <div className="report-modal-backdrop" onClick={closeMatchReport}>
            <form
              className="report-modal"
              onClick={(event) => event.stopPropagation()}
              onSubmit={(event) => {
                event.preventDefault();
                void reportMatchPartner();
              }}
            >
              <div className="report-modal-head">
                <div>
                  <p className="eyebrow">Sikayet</p>
                  <h2>{partner.name} kullanicisini bildir</h2>
                </div>
                <button type="button" onClick={closeMatchReport} aria-label="Kapat">
                  <X aria-hidden="true" />
                </button>
              </div>
              <p className="copy">
                Admin ekibi inceleyebilsin diye kisaca ne oldugunu yaz.
              </p>
              <textarea
                value={reportReason}
                onChange={(event) => setReportReason(event.target.value)}
                maxLength={500}
                placeholder="Aciklama yaz"
                autoFocus
              />
              <div className="report-modal-actions">
                <span>{500 - reportReason.length}</span>
                <button
                  className="post-button"
                  type="submit"
                  disabled={reportReason.trim().length < 6 || isReporting}
                >
                  <Flag aria-hidden="true" />
                  {isReporting ? "Gonderiliyor..." : "Sikayeti gonder"}
                </button>
              </div>
            </form>
          </div>
        )}
        {previewPhoto && (
          <div className="photo-preview-overlay" onClick={closePhotoPreview}>
            <div
              className="photo-preview-inner"
              role="dialog"
              aria-label="profil resmi"
            >
              <img src={previewPhoto} alt="Buyutulmus profil resmi" />
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
