"use client";
import {
  BadgeCheck,
  Bell,
  Flame,
  Heart,
  Home,
  LogOut,
  Settings,
  Shield,
  Signal,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../context/I18nContext";
import type { TranslationKey } from "../lib/util/i18n";
import { appName } from "../lib/seo/seo";
import { isProfileApproved } from "../lib/security/verification";
import LanguageSwitcher from "./LanguageSwitcher";

type NavItem = {
  href: string;
  labelKey: TranslationKey;
  icon: typeof Home;
  mobile?: boolean;
};

type NotificationPreview = {
  id?: string;
  title?: string;
  body?: string;
  href?: string;
  readAt?: string | null;
  createdAt?: string;
};

const baseNavItems: NavItem[] = [
  { href: "/feed", labelKey: "nav.feed", icon: Home, mobile: true },
  { href: "/communities", labelKey: "nav.communities", icon: Users, mobile: true },
  { href: "/match", labelKey: "nav.match", icon: Heart },
  { href: "/profile", labelKey: "nav.profile", icon: UserRound, mobile: true },
  { href: "/settings", labelKey: "nav.settings", icon: Settings },
  { href: "/store", labelKey: "nav.wallet", icon: Wallet, mobile: true },
  { href: "/broadcaster", labelKey: "nav.studio", icon: Signal },
  { href: "/notifications", labelKey: "nav.notifications", icon: Bell },
  { href: "/leaderboard", labelKey: "nav.leaderboard", icon: Flame },
  { href: "/test", labelKey: "nav.verify", icon: BadgeCheck },
];

function notificationCacheKey(uid: string) {
  return `meydan:notifications:${uid}`;
}

function rememberNotification(uid: string, notification: NotificationPreview) {
  if (typeof window === "undefined" || !notification.id) return;
  try {
    const key = notificationCacheKey(uid);
    const current = JSON.parse(
      window.localStorage.getItem(key) || "[]",
    ) as NotificationPreview[];
    const next = [
      notification,
      ...current.filter((item) => item.id !== notification.id),
    ].slice(0, 30);
    window.localStorage.setItem(key, JSON.stringify(next));
    window.dispatchEvent(
      new CustomEvent("meydan:notification", { detail: notification }),
    );
  } catch {
    // Local cache sadece arayuz icin; hata olursa DB kaydi ana kaynak kalir.
  }
}

export default function AppNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { logout, profile, user } = useAuth();
  const { t } = useI18n();
  const [unreadCount, setUnreadCount] = useState(0);
  const canModerate =
    profile?.isAdmin ||
    profile?.role === "admin" ||
    profile?.role === "moderator";
  const isApproved = isProfileApproved(profile);
  const navItems = baseNavItems;

  useEffect(() => {
    if (!user?.uid) {
      setUnreadCount(0);
      return;
    }
    let cancelled = false;
    let source: EventSource | null = null;
    let reconnectTimer: number | undefined;
    const controller = new AbortController();
    const loadToken = () => user.getIdToken().catch(() => "");
    if (pathname !== "/notifications") {
      void loadToken().then((token) => {
        if (cancelled) return;
        fetch(`/api/notifications?uid=${encodeURIComponent(user.uid)}`, {
          cache: "no-store",
          signal: controller.signal,
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        })
          .then((response) =>
            response.ok
              ? response.json()
              : ({ unreadCount: 0, notifications: [] } as {
                  unreadCount: number;
                  notifications: NotificationPreview[];
                }),
          )
          .then(
            (data: { unreadCount?: number; notifications?: NotificationPreview[] }) => {
              if (!cancelled)
                setUnreadCount(Math.max(0, Number(data.unreadCount ?? 0)));
              if (Array.isArray(data.notifications)) {
                data.notifications.forEach((notification) =>
                  rememberNotification(user.uid, notification),
                );
              }
            },
          )
          .catch(() => null);
      });
    }

    const clearUnread = () => setUnreadCount(0);
    const connect = async () => {
      if (cancelled) return;
      const token = await loadToken();
      if (cancelled || !token) return;
      source?.close();
      source = new EventSource(
        `/api/notifications?uid=${encodeURIComponent(user.uid)}&stream=1&token=${encodeURIComponent(token)}`,
      );
      source.addEventListener("notification", (event) => {
        try {
          const notification = JSON.parse(
            (event as MessageEvent).data || "{}",
          ) as NotificationPreview;
          setUnreadCount((current) => current + 1);
          rememberNotification(user.uid, notification);
        } catch {
          setUnreadCount((current) => current + 1);
        }
      });
      source.addEventListener("error", () => {
        source?.close();
        source = null;
        if (!cancelled && !reconnectTimer) {
          reconnectTimer = window.setTimeout(() => {
            reconnectTimer = undefined;
            void connect();
          }, 5000);
        }
      });
    };

    window.addEventListener("meydan:notifications-read", clearUnread);
    void connect();

    return () => {
      cancelled = true;
      controller.abort();
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      window.removeEventListener("meydan:notifications-read", clearUnread);
      source?.close();
    };
  }, [pathname, user?.uid]);

  return (
    <header className="app-nav ">
      <Link className="app-brand" href="/feed">
        {appName}
        {isApproved && <span>{t("nav.approved")}</span>}
      </Link>
      <nav aria-label={t("nav.aria")}>
        {[
          ...navItems,
          ...(canModerate
            ? [{ href: "/admin", labelKey: "nav.admin" as const, icon: Shield }]
            : []),
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Link
              className={[
                pathname === item.href ? "active" : "",
                item.mobile ? "" : "nav-mobile-hidden",
              ]
                .filter(Boolean)
                .join(" ")}
              href={item.href}
              key={item.href}
            >
              <Icon aria-hidden="true" />
              <span className="nav-item-label">{t(item.labelKey)}</span>
              {item.href === "/notifications" && unreadCount > 0 && (
                <span className="nav-unread-count">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
      <LanguageSwitcher />
      {user ? (
        <button
          className="nav-logout"
          type="button"
          onClick={async () => {
            await logout();
            router.replace("/login");
          }}
          aria-label={t("nav.logout")}
        >
          <LogOut aria-hidden="true" />
        </button>
      ) : (
        <Link className="nav-login" href="/login">
          {t("nav.login")}
        </Link>
      )}
    </header>
  );
}
