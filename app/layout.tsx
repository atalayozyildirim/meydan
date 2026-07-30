import { GoogleAnalytics, GoogleTagManager } from "@next/third-parties/google";
import type { Metadata } from "next";
import CanonicalLocalhostRedirect from "../components/CanonicalLocalhostRedirect";
import CookieConsent from "../components/modal/CookieConsent";
import GoogleAnalyticsTracker from "../components/adsense/GoogleAnalyticsTracker";
import MarketingIntegrations from "../components/adsense/MarketingIntegrations";
import { AuthProvider } from "../context/AuthContext";
import { I18nProvider } from "../context/I18nContext";
import { generateSeoMetadata } from "../lib/seo/seo";
import "./globals.css";
import "./styles/01-foundation.css";
import "./styles/02-landing.css";
import "./styles/03-match.css";
import "./styles/04-social-feed.css";
import "./styles/05-profile.css";
import "./styles/06-creator-builder.css";
import "./styles/07-creator-landing.css";
import "./styles/08-store.css";
import "./styles/09-leaderboard.css";
import "./styles/10-studio-core.css";
import "./styles/11-studio-charts.css";
import "./styles/12-studio-ai.css";
import "./styles/13-admin-settings.css";
import "./styles/14-auth-communities.css";
import "./styles/15-community-detail.css";
import "./styles/16-community-feed.css";
import "./styles/17-responsive-a.css";
import "./styles/18-responsive-b.css";
import "./styles/19-responsive-c.css";
import "./styles/20-responsive-d.css";
import "./styles/21-responsive-e.css";
import "./styles/22-responsive-f.css";
import "./styles/23-responsive-g.css";
import "./styles/24-responsive-h.css";
import "./styles/25-responsive-i.css";
import "./styles/26-responsive-j.css";
import "./styles/27-responsive-k.css";
import "./styles/28-responsive-l.css";
import "./styles/29-responsive-m.css";
import "./styles/30-responsive-n.css";
import "./styles/31-responsive-o.css";
import "./styles/32-responsive-p.css";
import "./styles/33-module-33.css";
import "./styles/34-module-34.css";
import "./styles/35-module-35.css";
import "./styles/36-module-36.css";
import "./styles/37-match-background.css";

export const metadata: Metadata = generateSeoMetadata();

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const googleAnalyticsId =
    process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS_ID ||
    process.env.NEXT_PUBLIC_GA_ID ||
    "";
  const googleTagManagerId =
    process.env.NEXT_PUBLIC_GOOGLE_TAG_MANAGER_ID || "";
  const adsenseClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT || "";
  const hasGoogleAnalytics = /^G-[A-Z0-9]+$/i.test(googleAnalyticsId);
  const hasGoogleTagManager = /^GTM-[A-Z0-9]+$/i.test(googleTagManagerId);
  const hasAdsenseClient = /^ca-pub-\d+$/i.test(adsenseClient);

  return (
    <html lang="tr">
      <head>
        {hasGoogleAnalytics && <GoogleAnalytics gaId={googleAnalyticsId} />}
        {hasGoogleTagManager && <GoogleTagManager gtmId={googleTagManagerId} />}
        {hasAdsenseClient && (
          <script
            id="google-adsense-script"
            async
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseClient}`}
            crossOrigin="anonymous"
          />
        )}
      </head>
      <body>
        <CanonicalLocalhostRedirect />

        {hasGoogleAnalytics && (
          <GoogleAnalyticsTracker gaId={googleAnalyticsId} />
        )}
        <MarketingIntegrations />
        <I18nProvider>
          <AuthProvider>{children}</AuthProvider>
          <CookieConsent />
        </I18nProvider>
      </body>
    </html>
  );
}
