"use client";

import { Flame, Trophy } from "lucide-react";
import { useEffect, useState } from "react";
import SocialLayout from "../../components/layout/SocialLayout";
import { useI18n } from "../../context/I18nContext";

type Leader = {
  userId: string;
  displayName?: string;
  photoURL?: string;
  receivedFire: number;
  sentFire?: number;
  count: number;
};

export default function LeaderboardPage() {
  const { t } = useI18n();
  const [leaders, setLeaders] = useState<Leader[]>([]);
  const [sentLeaders, setSentLeaders] = useState<Leader[]>([]);
  const [tab, setTab] = useState<"received" | "sent">("received");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function loadLeaders() {
      try {
        const response = await fetch("/api/fire?leaderboard=1", {
          cache: "no-store",
        });
        const data = (await response.json().catch(() => null)) as {
          leaders?: Leader[];
          receivedLeaders?: Leader[];
          sentLeaders?: Leader[];
        } | null;
        if (!cancelled && response.ok) {
          setLeaders(data?.receivedLeaders ?? data?.leaders ?? []);
          setSentLeaders(data?.sentLeaders ?? []);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadLeaders();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <SocialLayout>
      <section className="leaderboard-page">
        <div className="feed-title">
          <div>
            <p className="eyebrow">{t("leaderboard.eyebrow")}</p>
            <h1>{t("leaderboard.title")}</h1>
          </div>
        </div>

        <section className="leaderboard-hero">
          <Trophy aria-hidden="true" />
          <div>
            <p className="eyebrow">{t("leaderboard.hero.eyebrow")}</p>
            <h2>{t("leaderboard.hero.title")}</h2>
            <p className="copy">{t("leaderboard.hero.copy")}</p>
          </div>
        </section>

        <div className="feed-source-tabs leaderboard-tabs" role="tablist">
          <button
            className={tab === "received" ? "active" : ""}
            type="button"
            onClick={() => setTab("received")}
          >
            {t("leaderboard.tabs.received")}
          </button>
          <button
            className={tab === "sent" ? "active" : ""}
            type="button"
            onClick={() => setTab("sent")}
          >
            {t("leaderboard.tabs.sent")}
          </button>
        </div>

        <div className="leaderboard-list">
          {(tab === "received" ? leaders : sentLeaders).map((item, index) => (
            <article
              className="leaderboard-row"
              key={item.userId}
              style={{ animationDelay: `${index * 70}ms` }}
            >
              <strong>#{index + 1}</strong>
              <div className="leader-avatar">
                {item.photoURL ? (
                  <img src={item.photoURL} alt="" referrerPolicy="no-referrer" />
                ) : (
                  <Flame aria-hidden="true" />
                )}
              </div>
              <div>
                <h2>{item.displayName || item.userId}</h2>
                <p>{t("leaderboard.transactionCount", { count: item.count })}</p>
              </div>
              <span>
                <Flame aria-hidden="true" />
                {tab === "received" ? item.receivedFire : item.sentFire}
              </span>
            </article>
          ))}
          {!loading && (tab === "received" ? leaders : sentLeaders).length === 0 && (
            <p className="wallet-empty">{t("leaderboard.empty")}</p>
          )}
        </div>
      </section>
    </SocialLayout>
  );
}
