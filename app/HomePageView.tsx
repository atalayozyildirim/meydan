"use client";

import {
  BadgeCheck,
  BarChart3,
  CreditCard,
  Flame,
  Gift,
  HeartHandshake,
  Link2,
  MessageCircle,
  Radio,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import LanguageSwitcher from "../components/LanguageSwitcher";
import { useI18n } from "../context/I18nContext";
import type { TranslationKey } from "../lib/util/i18n";

type LandingItem = {
  icon: typeof MessageCircle;
  titleKey: TranslationKey;
  textKey: TranslationKey;
};

const purposeItems: LandingItem[] = [
  {
    icon: MessageCircle,
    titleKey: "landing.purpose.feed.title",
    textKey: "landing.purpose.feed.desc",
  },
  {
    icon: ShieldCheck,
    titleKey: "landing.purpose.verify.title",
    textKey: "landing.purpose.verify.desc",
  },
  {
    icon: Sparkles,
    titleKey: "landing.purpose.fire.title",
    textKey: "landing.purpose.fire.desc",
  },
];

const featureItems: LandingItem[] = [
  {
    icon: BadgeCheck,
    titleKey: "landing.feature.profile.title",
    textKey: "landing.feature.profile.desc",
  },
  {
    icon: Link2,
    titleKey: "landing.feature.landing.title",
    textKey: "landing.feature.landing.desc",
  },
  {
    icon: Radio,
    titleKey: "landing.feature.live.title",
    textKey: "landing.feature.live.desc",
  },
  {
    icon: Gift,
    titleKey: "landing.feature.gift.title",
    textKey: "landing.feature.gift.desc",
  },
  {
    icon: BarChart3,
    titleKey: "landing.feature.stats.title",
    textKey: "landing.feature.stats.desc",
  },
  {
    icon: CreditCard,
    titleKey: "landing.feature.wallet.title",
    textKey: "landing.feature.wallet.desc",
  },
];

const creatorItems: LandingItem[] = [
  {
    icon: Radio,
    titleKey: "landing.creator.community.title",
    textKey: "landing.creator.community.desc",
  },
  {
    icon: MessageCircle,
    titleKey: "landing.creator.chat.title",
    textKey: "landing.creator.chat.desc",
  },
  {
    icon: Gift,
    titleKey: "landing.creator.gift.title",
    textKey: "landing.creator.gift.desc",
  },
  {
    icon: Link2,
    titleKey: "landing.creator.link.title",
    textKey: "landing.creator.link.desc",
  },
  {
    icon: BarChart3,
    titleKey: "landing.creator.stats.title",
    textKey: "landing.creator.stats.desc",
  },
  {
    icon: CreditCard,
    titleKey: "landing.creator.stripe.title",
    textKey: "landing.creator.stripe.desc",
  },
];

const stats: Array<{ labelKey: TranslationKey; valueKey: TranslationKey }> = [
  { labelKey: "landing.stats.live.label", valueKey: "landing.stats.live.value" },
  { labelKey: "landing.stats.profile.label", valueKey: "landing.stats.profile.value" },
  { labelKey: "landing.stats.match.label", valueKey: "landing.stats.match.value" },
  { labelKey: "landing.stats.studio.label", valueKey: "landing.stats.studio.value" },
];

export default function HomePageView({ appName }: { appName: string }) {
  const { t } = useI18n();

  return (
    <main className="landing-page">
      <section className="landing-hero">
        <nav className="landing-nav">
          <Link href="/" className="landing-brand">
            {appName}
          </Link>

          <input type="checkbox" id="menu-toggle" className="menu-toggle" />

          <label htmlFor="menu-toggle" className="hamburger">
            <span></span>
            <span></span>
            <span></span>
          </label>

          <div className="nav-links">
            <Link href="/login">{t("landing.nav.login")}</Link>
            <Link href="/privacy">{t("landing.nav.privacy")}</Link>
            <Link className="landing-nav-primary" href="/register">
              {t("landing.nav.register")}
            </Link>
            <LanguageSwitcher />
          </div>
        </nav>

        <div className="landing-hero-copy">
          <span className="landing-badge">{t("landing.hero.badge")}</span>
          <h1>{t("landing.hero.title")}</h1>
          <p>{t("landing.hero.subtitle")}</p>
          <div className="landing-actions">
            <Link className="landing-primary" href="/register">
              {t("landing.hero.btn.start")}
            </Link>
            <Link className="landing-secondary" href="/login">
              {t("landing.hero.btn.login")}
            </Link>
          </div>
        </div>
      </section>

      <section className="landing-band">
        <div className="landing-section-head">
          <span className="landing-badge">{t("landing.purpose.badge")}</span>
          <h2>{t("landing.purpose.title")}</h2>
          <p>{t("landing.purpose.subtitle")}</p>
        </div>

        <div className="landing-purpose-grid">
          {purposeItems.map((item) => {
            const Icon = item.icon;
            return (
              <article key={item.titleKey}>
                <Icon aria-hidden="true" />
                <h3>{t(item.titleKey)}</h3>
                <p>{t(item.textKey)}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="landing-band landing-feature-band">
        <div className="landing-section-head">
          <span className="landing-badge">{t("landing.feature.badge")}</span>
          <h2>{t("landing.feature.title")}</h2>
          <p>{t("landing.feature.subtitle")}</p>
        </div>

        <div className="landing-feature-grid">
          {featureItems.map((item) => {
            const Icon = item.icon;
            return (
              <article key={item.titleKey}>
                <Icon aria-hidden="true" />
                <h3>{t(item.titleKey)}</h3>
                <p>{t(item.textKey)}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="landing-band">
        <div className="landing-section-head">
          <span className="landing-badge">{t("landing.creator.badge")}</span>
          <h2>{t("landing.creator.title")}</h2>
          <p>{t("landing.creator.subtitle")}</p>
        </div>

        <div className="landing-purpose-grid">
          {creatorItems.map((item) => {
            const Icon = item.icon;
            return (
              <article key={item.titleKey}>
                <Icon aria-hidden="true" />
                <h3>{t(item.titleKey)}</h3>
                <p>{t(item.textKey)}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="landing-split">
        <div>
          <span className="landing-badge">{t("landing.how.badge")}</span>
          <h2>{t("landing.how.title")}</h2>
          <p>{t("landing.how.subtitle")}</p>
          <Link className="landing-secondary" href="/test">
            {t("landing.how.btn")}
          </Link>
        </div>
        <div className="landing-signal-panel" aria-label={`${appName} control panel`}>
          {stats.map((item) => (
            <span key={item.labelKey}>
              <small>{t(item.labelKey)}</small>
              <strong>{t(item.valueKey)}</strong>
            </span>
          ))}
          <span>
            <small>{t("landing.stats.badge.label")}</small>
            <strong>
              <BadgeCheck aria-hidden="true" />
              {t("landing.stats.badge.value")}
            </strong>
          </span>
          <span>
            <small>{t("landing.stats.flame.label")}</small>
            <strong>
              <Flame aria-hidden="true" />
              {t("landing.stats.flame.value")}
            </strong>
          </span>
          <span>
            <small>{t("landing.stats.support.label")}</small>
            <strong>
              <HeartHandshake aria-hidden="true" />
              {t("landing.stats.support.value")}
            </strong>
          </span>
          <span>
            <small>{t("landing.stats.finance.label")}</small>
            <strong>
              <CreditCard aria-hidden="true" />
              {t("landing.stats.finance.value")}
            </strong>
          </span>
        </div>
      </section>

      <footer className="landing-legal-strip">
        <span>{t("landing.footer.text")}</span>
        <nav aria-label="Legal links">
          <Link href="/privacy">{t("landing.footer.nav.privacy")}</Link>
          <Link href="/terms">{t("landing.footer.nav.terms")}</Link>
          <Link href="/license">{t("landing.footer.nav.license")}</Link>
          <Link href="/help">{t("landing.footer.nav.help")}</Link>
        </nav>
      </footer>
    </main>
  );
}
