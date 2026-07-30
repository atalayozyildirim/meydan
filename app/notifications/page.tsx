"use client";

import {
  Bell,
  CheckCheck,
  ChevronRight,
  Clock,
  CreditCard,
  Flame,
  Inbox,
  RefreshCw,
  Shield,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import SocialLayout from "../../components/layout/SocialLayout";
import { useAuth } from "../../context/AuthContext";

type NotificationItem = {
  id: string;
  title: string;
  body: string;
  href?: string;
  readAt?: string | null;
  createdAt?: string;
};

function notificationCacheKey(uid: string) {
  return `meydan:notifications:${uid}`;
}

function readCachedNotifications(uid: string) {
  if (typeof window === "undefined") return [];
  try {
    const cached = JSON.parse(
      window.localStorage.getItem(notificationCacheKey(uid)) || "[]",
    );
    return Array.isArray(cached) ? (cached as NotificationItem[]) : [];
  } catch {
    return [];
  }
}

function cacheNotifications(uid: string, notifications: NotificationItem[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      notificationCacheKey(uid),
      JSON.stringify(notifications.slice(0, 30)),
    );
  } catch {
    // Cache arayuz rahatligi icin; yazilamazsa ana kaynak API.
  }
}

export default function NotificationsPage() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [status, setStatus] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"all" | "unread">("all");

  async function loadNotifications() {
    if (!user) return;
    setIsLoading(true);
    setStatus("");
    try {
      const token = await user.getIdToken().catch(() => "");
      const response = await fetch(
        `/api/notifications?uid=${encodeURIComponent(user.uid)}`,
        {
          cache: "no-store",
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        },
      );
      const data = (await response.json().catch(() => null)) as {
        notifications?: NotificationItem[];
        unreadCount?: number;
        error?: string;
      } | null;
      if (!response.ok) throw new Error(data?.error ?? "Bildirimler yüklenemedi.");
      const nextNotifications = Array.isArray(data?.notifications)
        ? data.notifications
        : [];
      setNotifications((current) => {
        const merged = [
          ...nextNotifications,
          ...current.filter(
            (item) => !nextNotifications.some((next) => next.id === item.id),
          ),
        ].slice(0, 30);
        cacheNotifications(user.uid, merged);
        return merged;
      });
      setUnreadCount(Number(data?.unreadCount ?? 0));
    } catch (caught) {
      setStatus(caught instanceof Error ? caught.message : "Bildirimler yüklenemedi.");
    } finally {
      setIsLoading(false);
    }
  }

  async function markAllRead() {
    if (!user) return;
    setStatus("");
    try {
      const token = await user.getIdToken().catch(() => "");
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ uid: user.uid }),
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) throw new Error(data?.error ?? "Bildirimler güncellenemedi.");
      setNotifications((current) => {
        const next = current.map((item) => ({
          ...item,
          readAt: item.readAt ?? new Date().toISOString(),
        }));
        cacheNotifications(user.uid, next);
        return next;
      });
      setUnreadCount(0);
      window.setTimeout(() => {
        window.dispatchEvent(new CustomEvent("meydan:notifications-read"));
      }, 0);
      setStatus("Tüm bildirimler okundu olarak işaretlendi.");
    } catch (caught) {
      setStatus(
        caught instanceof Error ? caught.message : "Bildirimler güncellenemedi.",
      );
    }
  }

  useEffect(() => {
    if (user?.uid) {
      const cached = readCachedNotifications(user.uid);
      if (cached.length) setNotifications(cached);
    }
    void loadNotifications();
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.uid || typeof window === "undefined") return;
    const onNotification = (event: Event) => {
      const item = (event as CustomEvent<NotificationItem>).detail;
      if (!item?.id) return;
      setNotifications((current) => {
        if (current.some((notification) => notification.id === item.id)) return current;
        const next = [item, ...current].slice(0, 30);
        cacheNotifications(user.uid, next);
        return next;
      });
    };
    window.addEventListener("meydan:notification", onNotification);
    return () => window.removeEventListener("meydan:notification", onNotification);
  }, [user?.uid]);

  function getNotificationIcon(title: string, body: string) {
    const text = `${title} ${body}`.toLowerCase();
    if (text.includes("boost") || text.includes("fire") || text.includes("popüler")) {
      return {
        icon: <Flame aria-hidden="true" size={20} style={{ color: "#ff9f43" }} />,
        className: "icon-flame",
      };
    }
    if (
      text.includes("topluluk") ||
      text.includes("grup") ||
      text.includes("member") ||
      text.includes("üye") ||
      text.includes("katıl")
    ) {
      return {
        icon: <Users aria-hidden="true" size={20} style={{ color: "#a855f7" }} />,
        className: "icon-users",
      };
    }
    if (
      text.includes("bakiye") ||
      text.includes("ödeme") ||
      text.includes("stripe") ||
      text.includes("para") ||
      text.includes("çekim") ||
      text.includes("coin")
    ) {
      return {
        icon: <CreditCard aria-hidden="true" size={20} style={{ color: "#10b981" }} />,
        className: "icon-credit",
      };
    }
    if (
      text.includes("moderasyon") ||
      text.includes("silindi") ||
      text.includes("kaldırıldı") ||
      text.includes("ban") ||
      text.includes("engellendi")
    ) {
      return {
        icon: <Shield aria-hidden="true" size={20} style={{ color: "#ef4444" }} />,
        className: "icon-shield",
      };
    }
    return {
      icon: <Bell aria-hidden="true" size={20} style={{ color: "#3b82f6" }} />,
      className: "icon-default",
    };
  }

  const displayedNotifications =
    activeTab === "unread"
      ? notifications.filter((item) => !item.readAt)
      : notifications;

  return (
    <SocialLayout showRail={true}>
      <section className="notifications-page">
        <div className="feed-title">
          <div>
            <p className="eyebrow">Bildirim merkezi</p>
            <h1>Bildirimler</h1>
          </div>
          <div className="notification-actions">
            <button
              className="feed-refresh-icon"
              type="button"
              disabled={isLoading}
              onClick={loadNotifications}
              aria-label="Bildirimleri yenile"
              style={isLoading ? { animation: "spin 1s linear infinite" } : undefined}
            >
              <RefreshCw aria-hidden="true" />
            </button>
            <button
              className="outline-pill"
              type="button"
              disabled={!unreadCount}
              onClick={markAllRead}
            >
              <CheckCheck aria-hidden="true" />
              Okundu yap
            </button>
          </div>
        </div>

        <div className="notification-tab-bar">
          <button
            className={`notification-tab ${activeTab === "all" ? "active" : ""}`}
            onClick={() => setActiveTab("all")}
            type="button"
          >
            <span>Tümü</span>
          </button>
          <button
            className={`notification-tab ${activeTab === "unread" ? "active" : ""}`}
            onClick={() => setActiveTab("unread")}
            type="button"
          >
            <span>Okunmayanlar</span>
            {unreadCount > 0 && (
              <span className="notification-tab-badge">{unreadCount}</span>
            )}
          </button>
        </div>

        {status && (
          <p className="feed-warning" style={{ margin: "16px" }}>
            {status}
          </p>
        )}

        <div className="notification-list-container">
          {displayedNotifications.length > 0 ? (
            displayedNotifications.map((item) => {
              const { icon, className } = getNotificationIcon(item.title, item.body);
              const isUnread = !item.readAt;

              return (
                <article
                  className={`modern-notification-item ${isUnread ? "unread-item" : ""}`}
                  key={item.id}
                >
                  <span className={`modern-notification-icon ${className}`}>
                    {icon}
                  </span>
                  <div className="notification-details">
                    <div className="notification-headline">
                      <strong className="notification-title">{item.title}</strong>
                      <span
                        className={`notification-status-badge ${isUnread ? "status-new" : "status-read"}`}
                      >
                        {isUnread ? "Yeni" : "Okundu"}
                      </span>
                    </div>
                    <p className="notification-message">{item.body}</p>
                    <div className="notification-meta">
                      {item.createdAt && (
                        <time className="notification-timestamp">
                          <Clock aria-hidden="true" />
                          {new Date(item.createdAt).toLocaleString("tr-TR")}
                        </time>
                      )}
                      {item.href && (
                        <Link className="notification-action-link" href={item.href}>
                          Detaya git <ChevronRight aria-hidden="true" size={14} />
                        </Link>
                      )}
                    </div>
                  </div>
                </article>
              );
            })
          ) : (
            <div className="notification-empty-container">
              <div className="notification-empty-icon">
                <Inbox aria-hidden="true" />
              </div>
              <h3 className="notification-empty-title">Bildirim bulunamadı</h3>
              <p className="notification-empty-desc">
                {activeTab === "unread"
                  ? "Hiç okunmamış bildiriminiz yok. Harika!"
                  : "Henüz hiçbir bildiriminiz bulunmuyor."}
              </p>
            </div>
          )}
        </div>
      </section>
    </SocialLayout>
  );
}
