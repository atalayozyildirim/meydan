"use client";

import {
  AlertTriangle,
  ArrowUpRight,
  BadgeCheck,
  Banknote,
  Flame,
  History,
  Landmark,
  Sparkles,
  Users,
  Wallet,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import SocialLayout from "../../components/layout/SocialLayout";
import FeedbackModal from "../../components/modal/FeedbackModal";
import type {
  BadgeProduct,
  FireTransactionItem,
  TokenPackage,
} from "../../util/store/types";

type StorePageViewModel = Record<string, any> & {
  badgeProducts: BadgeProduct[];
  tokenPackages: TokenPackage[];
  visibleFireTransactions: FireTransactionItem[];
};

type WalletSummaryCardProps = {
  fireBalance: number;
  influencerReady: boolean;
  supportBalance: number;
  tokenBalance: number;
  walletId: string;
  t: (key: string, params?: Record<string, unknown>) => string;
};

type StoreProductCardProps = {
  countLabel: string;
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  title: string;
};

type NoticeBannerProps = {
  actionLabel: string;
  ariaLabel: string;
  body: string;
  disabled?: boolean;
  icon: LucideIcon;
  onAction?: () => void;
  state: "approved" | "pending" | "rejected" | "required";
  title: string;
};

type BoostOptionCardProps = {
  actionLabel?: string;
  active?: boolean;
  disabledReason?: string;
  href?: string;
  icon: LucideIcon;
  imageAlt?: string;
  imageUrl?: string;
  loading?: boolean;
  onAction?: () => void;
  title: string;
  description: string;
};

type StatCardProps = {
  icon: LucideIcon;
  label: string;
  value: number;
};

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
};

export function StorePageView({ model }: { model: StorePageViewModel }) {
  const {
    CreatorModal,
    activateBoost,
    boostActive,
    boostConfig,
    boostTargets,
    badgeProducts,
    buyBadge,
    creatorApproved,
    creatorIdentityStatus,
    creatorNote,
    feedbackModal,
    fireBalance,
    fireFilter,
    fireSummary,
    influencerReady,
    isBadgesOpen,
    isCreatorModalOpen,
    isPackagesOpen,
    isWithdrawOpen,
    kickUsername,
    loadingKey,
    locale,
    openCreatorApplication,
    ownedBadges,
    ownedCommunity,
    phoneNumber,
    phoneOtpCode,
    phoneOtpEnabled,
    phoneOtpMessage,
    phoneOtpSent,
    phoneOtpVerified,
    primaryPlatform,
    purchaseTokens,
    requestInfluencerVerification,
    requestWithdrawal,
    sendPhoneOtp,
    setCreatorNote,
    setFeedbackModal,
    setFireFilter,
    setIsBadgesOpen,
    setIsCreatorModalOpen,
    setIsPackagesOpen,
    setIsWithdrawOpen,
    setKickUsername,
    setPhoneNumber,
    setPhoneOtpCode,
    setPrimaryPlatform,
    setTwitchUsername,
    setWithdrawAmount,
    setYoutubeUrl,
    startStripeConnect,
    status,
    stripePayoutReady,
    supportBalance,
    t,
    tokenBalance,
    tokenPackages,
    twitchUsername,
    user,
    verifyPhoneOtp,
    visibleFireTransactions,
    walletId,
    withdrawAmount,
    youtubeUrl,
  } = model;
  return (
    <SocialLayout showRail={false}>
      <section className="sponsorship-page store-page">
        <div className="feed-title">
          <div>
            <p className="eyebrow">{t("store.eyebrow")}</p>
            <h1>{t("store.title")}</h1>
          </div>
        </div>

        <section className="wallet-dashboard-grid" aria-label={t("store.wallet")}>
          <aside className="wallet-left-rail">
            <WalletSummaryCard
              fireBalance={fireBalance}
              influencerReady={influencerReady}
              supportBalance={supportBalance}
              tokenBalance={tokenBalance}
              walletId={walletId}
              t={t}
            />

            <section
              className="wallet-dashboard-stats"
              aria-label={t("store.activity")}
            >
              <StatCard
                icon={Flame}
                label={t("store.sentFire")}
                value={fireSummary.sentFire}
              />
              <StatCard
                icon={Flame}
                label={t("store.receivedFire")}
                value={fireSummary.receivedFire}
              />
              <StatCard
                icon={Banknote}
                label={t("store.withdrawnFire")}
                value={fireSummary.withdrawnFire}
              />
            </section>
          </aside>

          <div className="wallet-main-column">
            <article className="store-products-panel">
              <div>
                <div className="wallet-panel-head">
                  <div>
                    <p className="eyebrow">{t("store.eyebrow")}</p>
                    <h2>{t("store.products")}</h2>
                  </div>
                  <span>Stripe Checkout</span>
                </div>
                <div className="store-product-grid">
                  <StoreProductCard
                    icon={Sparkles}
                    title="Fire"
                    label="Aktif"
                    countLabel={t("store.activePackage", {
                      count: tokenPackages.length || 0,
                    })}
                    onClick={() => setIsPackagesOpen(true)}
                  />
                  <StoreProductCard
                    icon={BadgeCheck}
                    title="Rozet"
                    label={ownedBadges.size > 0 ? t("store.owned") : "Mağazada"}
                    countLabel={t("store.paidBadge", { count: badgeProducts.length })}
                    onClick={() => setIsBadgesOpen(true)}
                  />
                </div>
              </div>

              <NoticeBanner
                actionLabel={t("store.creatorOpenAria")}
                ariaLabel={
                  creatorApproved
                    ? t("store.creatorApproved")
                    : t("creatorModal.eyebrow")
                }
                body={
                  creatorApproved
                    ? t("store.creatorApprovedBody")
                    : creatorIdentityStatus === "pending"
                      ? t("store.creatorPendingBody")
                      : creatorIdentityStatus === "rejected"
                        ? t("store.creatorRejectedBody")
                        : t("store.creatorRequiredBody")
                }
                disabled={
                  loadingKey === "identity" || creatorIdentityStatus === "pending"
                }
                icon={creatorApproved ? BadgeCheck : AlertTriangle}
                onAction={
                  !creatorApproved && creatorIdentityStatus !== "pending"
                    ? openCreatorApplication
                    : undefined
                }
                state={
                  creatorApproved
                    ? "approved"
                    : creatorIdentityStatus === "pending" ||
                        creatorIdentityStatus === "rejected"
                      ? creatorIdentityStatus
                      : "required"
                }
                title={
                  creatorApproved
                    ? t("store.creatorApproved")
                    : creatorIdentityStatus === "pending"
                      ? t("store.creatorPending")
                      : creatorIdentityStatus === "rejected"
                        ? t("store.creatorRejected")
                        : t("store.creatorRequired")
                }
              />

              <section className="boost-section" aria-label="Boost">
                <div className="boost-section-head">
                  <span>Boost</span>
                  <small>
                    {boostConfig.durationMinutes} dk / {boostConfig.cost} Fire
                  </small>
                </div>
                <div className="boost-option-grid">
                  <BoostOptionCard
                    active={boostTargets?.community?.active || boostActive}
                    actionLabel={
                      ownedCommunity
                        ? `Topluluğu Boostla ${boostConfig.cost}`
                        : `Boost ${boostConfig.cost}`
                    }
                    disabledReason={
                      !ownedCommunity
                        ? "Topluluk oluşturduktan sonra aktifleşir."
                        : boostActive || boostTargets?.community?.active
                          ? "Topluluk boostu zaten aktif."
                          : tokenBalance < boostConfig.cost
                            ? `Boost için ${boostConfig.cost} Fire gerekli.`
                            : undefined
                    }
                    href={
                      ownedCommunity
                        ? `/communities?c=${encodeURIComponent(ownedCommunity.id)}`
                        : "/broadcaster"
                    }
                    icon={Users}
                    imageAlt={ownedCommunity?.name}
                    imageUrl={ownedCommunity?.avatarUrl}
                    loading={loadingKey === "boost:community"}
                    onAction={
                      ownedCommunity ? () => activateBoost("community") : undefined
                    }
                    title={
                      ownedCommunity
                        ? `${ownedCommunity.name} topluluk boostu`
                        : "Topluluk boostu"
                    }
                    description={
                      ownedCommunity
                        ? boostActive || boostTargets?.community?.active
                          ? "Topluluğun keşfet ve canlı akış topluluk alanında öne çıkıyor."
                          : `${boostConfig.durationMinutes} dk boyunca topluluk sekmesinde üst sıralarda görünür.`
                        : "Topluluk sahibi olduğunda mağazadan boost alıp öne çıkabilirsin."
                    }
                  />
                  <BoostOptionCard
                    active={boostTargets?.profile?.active}
                    actionLabel={`Profil Boost ${boostConfig.cost}`}
                    disabledReason={
                      boostTargets?.profile?.active
                        ? "Profil boostu zaten aktif."
                        : tokenBalance < boostConfig.cost
                          ? `Boost için ${boostConfig.cost} Fire gerekli.`
                          : undefined
                    }
                    icon={Sparkles}
                    loading={loadingKey === "boost:profile"}
                    onAction={() => activateBoost("profile")}
                    title="Profil boostu"
                    description="Profilin ve creator kimliğin keşif alanlarında daha görünür olur."
                  />
                  <BoostOptionCard
                    active={boostTargets?.feed?.active}
                    actionLabel={`Feed Boost ${boostConfig.cost}`}
                    disabledReason={
                      boostTargets?.feed?.active
                        ? "Feed boostu zaten aktif."
                        : tokenBalance < boostConfig.cost
                          ? `Boost için ${boostConfig.cost} Fire gerekli.`
                          : undefined
                    }
                    icon={Flame}
                    loading={loadingKey === "boost:feed"}
                    onAction={() => activateBoost("feed")}
                    title="Feed boostu"
                    description="Paylaşımların akış ve canlı feed sıralamasında ekstra ağırlık kazanır."
                  />
                </div>
              </section>

              <div className="wallet-primary-actions">
                <button
                  className="wallet-secondary-button"
                  type="button"
                  aria-label={t("store.withdraw")}
                  disabled={supportBalance < 50 || !stripePayoutReady}
                  title={
                    !stripePayoutReady
                      ? t("store.stripeRequired")
                      : supportBalance < 50
                        ? "Çekim için en az 50 Fire gerekli."
                        : undefined
                  }
                  onClick={() => setIsWithdrawOpen(true)}
                >
                  <Banknote aria-hidden="true" />
                  {t("store.withdraw")}
                </button>
                {creatorApproved && !stripePayoutReady && (
                  <button
                    className="wallet-secondary-button"
                    type="button"
                    aria-label={t("store.connectStripe")}
                    disabled={loadingKey === "stripe-connect"}
                    onClick={startStripeConnect}
                  >
                    <Landmark aria-hidden="true" />
                    {t("store.connectStripe")}
                  </button>
                )}
              </div>
            </article>

            <section className="wallet-history-panel">
              <div className="wallet-panel-head">
                <div>
                  <p className="eyebrow">{t("store.activity")}</p>
                  <h2>{t("store.fireHistory")}</h2>
                </div>
                <History aria-hidden="true" />
              </div>
              <div
                className="wallet-filter-tabs"
                role="tablist"
                aria-label={t("store.fireHistory")}
              >
                {[
                  ["all", t("store.filter.all")],
                  ["received", t("store.filter.received")],
                  ["sent", t("store.filter.sent")],
                  ["withdraw", t("store.filter.withdraw")],
                ].map(([value, label]) => (
                  <button
                    className={fireFilter === value ? "active" : ""}
                    type="button"
                    role="tab"
                    aria-selected={fireFilter === value}
                    key={value}
                    onClick={() => setFireFilter(value as typeof fireFilter)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="wallet-history-list-modern">
                {visibleFireTransactions.map((item) => (
                  <article key={item.id}>
                    <span>
                      {item.type === "withdraw"
                        ? t("store.filter.withdraw")
                        : item.receiverId === user?.uid
                          ? t("store.incomingFire")
                          : t("store.outgoingFire")}
                    </span>
                    <strong>{item.amount} Fire</strong>
                    <small>
                      {new Date(item.createdAt).toLocaleString(
                        locale === "en" ? "en-US" : "tr-TR",
                      )}
                    </small>
                  </article>
                ))}
                {visibleFireTransactions.length === 0 && (
                  <EmptyState icon={History} title={t("store.noFireActivity")} />
                )}
              </div>
            </section>
          </div>
        </section>

        {status && <p className="wallet-status">{status}</p>}
        <FeedbackModal
          open={Boolean(feedbackModal)}
          title={feedbackModal?.title ?? ""}
          message={feedbackModal?.message ?? ""}
          tone={feedbackModal?.tone}
          onClose={() => setFeedbackModal(null)}
        />
        {isCreatorModalOpen && (
          <CreatorModal
            SeePopupModal={isCreatorModalOpen}
            setIsPopupModal={setIsCreatorModalOpen}
            loadingKey={loadingKey}
            creatorNote={creatorNote}
            setCreatorNote={setCreatorNote}
            influencerReady={creatorApproved || influencerReady}
            identityStatus={creatorIdentityStatus}
            phoneNumber={phoneNumber}
            setPhoneNumber={setPhoneNumber}
            primaryPlatform={primaryPlatform}
            setPrimaryPlatform={setPrimaryPlatform}
            kickUsername={kickUsername}
            setKickUsername={setKickUsername}
            twitchUsername={twitchUsername}
            setTwitchUsername={setTwitchUsername}
            youtubeUrl={youtubeUrl}
            setYoutubeUrl={setYoutubeUrl}
            requestInfluencerVerification={requestInfluencerVerification}
            currentUserId={user?.uid}
            getAuthToken={() => user?.getIdToken() ?? Promise.resolve("")}
            connectionMessage={status}
            phoneOtpEnabled={phoneOtpEnabled}
            phoneOtpCode={phoneOtpCode}
            setPhoneOtpCode={setPhoneOtpCode}
            phoneOtpSent={phoneOtpSent}
            phoneOtpVerified={phoneOtpVerified}
            phoneOtpMessage={phoneOtpMessage}
            sendPhoneOtp={sendPhoneOtp}
            verifyPhoneOtp={verifyPhoneOtp}
          />
        )}
        {isPackagesOpen && (
          <div
            className="report-modal-backdrop"
            onClick={() => {
              if (!loadingKey) setIsPackagesOpen(false);
            }}
          >
            <section
              className="report-modal package-modal"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="report-modal-head">
                <div>
                  <p className="eyebrow">{t("store.eyebrow")}</p>
                  <h2>{t("store.packages")}</h2>
                </div>
                <button
                  type="button"
                  aria-label={t("common.close")}
                  disabled={Boolean(loadingKey)}
                  onClick={() => setIsPackagesOpen(false)}
                >
                  <X aria-hidden="true" />
                </button>
              </div>
              <div className="token-package-grid package-modal-grid">
                {tokenPackages.map((pack) => (
                  <button
                    className="token-package-card"
                    type="button"
                    disabled={loadingKey === pack.id}
                    key={pack.id}
                    onClick={() => purchaseTokens(pack.id)}
                  >
                    <span>
                      <Sparkles aria-hidden="true" />
                      {pack.title || `${pack.tokens} Fire`}
                    </span>
                    <strong>{pack.priceLabel}</strong>
                    <small>
                      {loadingKey === pack.id
                        ? t("store.redirecting")
                        : "Stripe Checkout"}
                      <ArrowUpRight aria-hidden="true" />
                    </small>
                  </button>
                ))}
                {tokenPackages.length === 0 && (
                  <p className="wallet-empty">{t("store.noPackages")}</p>
                )}
              </div>
            </section>
          </div>
        )}
        {isBadgesOpen && (
          <div
            className="report-modal-backdrop"
            onClick={() => {
              if (!loadingKey) setIsBadgesOpen(false);
            }}
          >
            <section
              className="report-modal package-modal"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="report-modal-head">
                <div>
                  <p className="eyebrow">{t("store.eyebrow")}</p>
                  <h2>{t("store.badges")}</h2>
                </div>
                <button
                  type="button"
                  aria-label={t("common.close")}
                  disabled={Boolean(loadingKey)}
                  onClick={() => setIsBadgesOpen(false)}
                >
                  <X aria-hidden="true" />
                </button>
              </div>
              <div className="badge-grid package-modal-grid">
                {badgeProducts.map((badge) => {
                  const owned = ownedBadges.has(badge.id);
                  const buying = loadingKey === `badge:${badge.id}`;
                  return (
                    <article className={`badge-card ${badge.tone}`} key={badge.id}>
                      <strong>{badge.name}</strong>
                      <span>{badge.price}</span>
                      <button
                        type="button"
                        disabled={owned || buying || Boolean(loadingKey && !buying)}
                        onClick={() => buyBadge(badge.id)}
                      >
                        {owned
                          ? t("store.owned")
                          : buying
                            ? t("store.stripeOpening")
                            : t("store.buy")}
                      </button>
                    </article>
                  );
                })}
              </div>
            </section>
          </div>
        )}
        {isWithdrawOpen && (
          <div
            className="report-modal-backdrop"
            onClick={() => {
              if (loadingKey !== "withdraw") setIsWithdrawOpen(false);
            }}
          >
            <form
              className="report-modal withdraw-modal"
              onClick={(event) => event.stopPropagation()}
              onSubmit={(event) => {
                event.preventDefault();
                void requestWithdrawal();
              }}
            >
              <div className="report-modal-head">
                <div>
                  <p className="eyebrow">{t("store.withdrawBalance")}</p>
                  <h2>{t("store.withdrawRequest")}</h2>
                </div>
                <button
                  type="button"
                  aria-label={t("common.close")}
                  disabled={loadingKey === "withdraw"}
                  onClick={() => setIsWithdrawOpen(false)}
                >
                  <X aria-hidden="true" />
                </button>
              </div>
              <div className="withdraw-form">
                <div className="creator-phone-otp">
                  <span>
                    <strong>
                      {stripePayoutReady
                        ? t("store.stripeConnected")
                        : t("store.stripeRequired")}
                    </strong>
                    <small>{t("store.stripeWithdrawCopy")}</small>
                  </span>
                  <button
                    type="button"
                    className="outline-pill"
                    disabled={loadingKey === "stripe-connect"}
                    onClick={startStripeConnect}
                  >
                    <Landmark aria-hidden="true" />
                    {stripePayoutReady
                      ? t("store.manageStripe")
                      : loadingKey === "stripe-connect"
                        ? t("store.opening")
                        : t("store.connectStripe")}
                  </button>
                </div>
                <label className="field-label">
                  {t("store.withdrawAmount")}
                  <div className="input-wrap">
                    <Sparkles aria-hidden="true" />
                    <input
                      type="number"
                      min={50}
                      max={supportBalance}
                      value={withdrawAmount}
                      onChange={(event) =>
                        setWithdrawAmount(Number(event.target.value) || 50)
                      }
                    />
                  </div>
                </label>
              </div>
              <div className="report-modal-actions">
                <span>{t("store.withdrawableAmount", { amount: supportBalance })}</span>
                <button
                  className="post-button"
                  type="submit"
                  disabled={
                    loadingKey === "withdraw" ||
                    supportBalance < 50 ||
                    withdrawAmount > supportBalance ||
                    !stripePayoutReady
                  }
                >
                  {loadingKey === "withdraw"
                    ? t("store.withdrawSubmitting")
                    : t("store.withdrawSubmit")}
                </button>
              </div>
            </form>
          </div>
        )}
      </section>
    </SocialLayout>
  );
}

function WalletSummaryCard({
  fireBalance,
  influencerReady,
  supportBalance,
  tokenBalance,
  walletId,
  t,
}: WalletSummaryCardProps) {
  return (
    <article className="wallet-summary-card">
      <div className="wallet-summary-head">
        <span>
          <Wallet aria-hidden="true" />
          {t("store.wallet")}
        </span>
        <strong>{influencerReady ? t("store.creator") : t("store.standard")}</strong>
      </div>
      <div className="wallet-summary-balance">
        <small>{t("store.availableBalance")}</small>
        <strong>{tokenBalance} Fire</strong>
      </div>
      <dl className="wallet-summary-meta">
        <div>
          <dt>Fire</dt>
          <dd>{fireBalance}</dd>
        </div>
        <div>
          <dt>{t("store.withdrawable")}</dt>
          <dd>{supportBalance}</dd>
        </div>
        {walletId && (
          <div className="wallet-summary-id">
            <dt>{t("store.walletId")}</dt>
            <dd title={walletId}>{walletId}</dd>
          </div>
        )}
      </dl>
    </article>
  );
}

function StoreProductCard({
  countLabel,
  icon: Icon,
  label,
  onClick,
  title,
}: StoreProductCardProps) {
  return (
    <button
      className="store-product-card"
      type="button"
      aria-label={`${title}: ${countLabel}`}
      onClick={onClick}
    >
      <span className="store-product-icon">
        <Icon aria-hidden="true" />
      </span>
      <span className="store-product-copy">
        <strong>{title}</strong>
        <small>{countLabel}</small>
      </span>
      <span className="store-product-state">{label}</span>
      <ArrowUpRight aria-hidden="true" />
    </button>
  );
}

function NoticeBanner({
  actionLabel,
  ariaLabel,
  body,
  disabled = false,
  icon: Icon,
  onAction,
  state,
  title,
}: NoticeBannerProps) {
  return (
    <section className={`wallet-notice-banner ${state}`} aria-label={ariaLabel}>
      <span className="wallet-notice-icon">
        <Icon aria-hidden="true" />
      </span>
      <span className="wallet-notice-copy">
        <strong>{title}</strong>
        <small>{body}</small>
      </span>
      {onAction && (
        <button
          className="wallet-primary-button"
          type="button"
          aria-label={actionLabel}
          disabled={disabled}
          title={disabled ? "Başvuru işlemi şu anda devam ediyor." : undefined}
          onClick={onAction}
        >
          <BadgeCheck aria-hidden="true" />
          Creator hesabını onaylat
        </button>
      )}
    </section>
  );
}

function BoostOptionCard({
  actionLabel,
  active = false,
  description,
  disabledReason,
  href,
  icon: Icon,
  imageAlt,
  imageUrl,
  loading = false,
  onAction,
  title,
}: BoostOptionCardProps) {
  const disabled = Boolean(disabledReason || loading);
  const actionText = loading ? "Açılıyor..." : actionLabel;

  return (
    <article className={`boost-option-card${active ? " active" : ""}`}>
      <span className="boost-option-icon">
        {imageUrl ? (
          <img src={imageUrl} alt={imageAlt ?? title} />
        ) : (
          <Icon aria-hidden="true" />
        )}
      </span>
      <span className="boost-option-copy">
        <strong>{title}</strong>
        <small>{description}</small>
        {disabledReason && <em>{disabledReason}</em>}
      </span>
      <span className="boost-option-actions">
        {href && (
          <Link href={href} aria-label={title}>
            <ArrowUpRight aria-hidden="true" />
          </Link>
        )}
        {onAction && actionText && (
          <button
            className="wallet-secondary-button"
            type="button"
            aria-label={actionText}
            disabled={disabled}
            title={disabledReason}
            onClick={onAction}
          >
            <Sparkles aria-hidden="true" />
            {actionText}
          </button>
        )}
      </span>
    </article>
  );
}

function StatCard({ icon: Icon, label, value }: StatCardProps) {
  return (
    <article className="wallet-stat-card">
      <Icon aria-hidden="true" />
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}

function EmptyState({ icon: Icon, title }: EmptyStateProps) {
  return (
    <div className="wallet-empty-state" role="status">
      <span>
        <Icon aria-hidden="true" />
      </span>
      <strong>{title}</strong>
      <small>
        İlk Fire hareketi oluştuğunda burada modern bir zaman çizelgesi olarak
        görünecek.
      </small>
    </div>
  );
}
