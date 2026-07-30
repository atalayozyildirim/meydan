"use client";

import { BadgeCheck, RefreshCw } from "lucide-react";
import type {
  IdentityRequest,
  SecurityData,
  VerificationAttempt,
} from "../../util/admin/types";

type AdminModerationSectionsModel = Record<string, any> & {
  identityRequests: IdentityRequest[];
  securityData: SecurityData;
  verificationAttempts: VerificationAttempt[];
};

export function AdminModerationSections({
  model,
}: {
  model: AdminModerationSectionsModel;
}) {
  const {
    actingUserId,
    activeTab,
    identityRequests,
    loadVerificationAttempts,
    profile,
    reviewIdentityRequest,
    securityData,
    verificationAttempts,
  } = model;
  return (
    <>
      {profile?.isAdmin && activeTab === "identity" && (
        <section className="admin-section">
          <div className="admin-section-head">
            <div>
              <h2>Creator basvuruları</h2>
              <p>
                {identityRequests.length} bekleyen basvuru {"(Cuzdan)"}
              </p>
            </div>
          </div>
          <div className="admin-list">
            {identityRequests.map((item) => (
              <article className="admin-row admin-user-row" key={item.id}>
                <div className="admin-user-info">
                  <strong>{item.displayName || item.uid}</strong>
                  <p>
                    <span>{item.uid}</span>
                    <span>
                      {item.hasPhoneNumber
                        ? "Telefon bilgisi alındı"
                        : "Telefon bilgisi yok"}
                    </span>
                    {item.creatorLinks?.kickUsername && (
                      <span>Yayıncı: @{item.creatorLinks.kickUsername}</span>
                    )}
                    {item.creatorLinks?.twitchUsername && (
                      <span>Twitch: @{item.creatorLinks.twitchUsername}</span>
                    )}
                    {item.creatorLinks?.youtubeUrl && <span>YouTube eklendi</span>}
                    <span>{new Date(item.createdAt).toLocaleString("tr-TR")}</span>
                  </p>
                  {item.creatorLinks?.note && <p>{item.creatorLinks.note}</p>}
                </div>
                <div className="admin-actions">
                  <button
                    type="button"
                    disabled={actingUserId === item.id}
                    onClick={() => reviewIdentityRequest(item.id, "approved")}
                  >
                    <BadgeCheck aria-hidden="true" />
                    Influencer yap
                  </button>
                  <button
                    type="button"
                    disabled={actingUserId === item.id}
                    onClick={() => reviewIdentityRequest(item.id, "rejected")}
                  >
                    Reddet
                  </button>
                </div>
              </article>
            ))}
            {identityRequests.length === 0 && (
              <p className="feed-warning">Bekleyen kimlik onayı yok.</p>
            )}
          </div>
        </section>
      )}

      {profile?.isAdmin && activeTab === "security" && (
        <section className="admin-section">
          <div className="admin-section-head">
            <div>
              <h2>Guvenlik paneli</h2>
              <p>VPN, fraud sinyali, başarısız işlemler ve kimlik hareketleri</p>
            </div>
          </div>
          <div className="admin-overview compact">
            <article>
              <span>Basarısız</span>
              <strong>{securityData.summary?.failedCount ?? 0}</strong>
            </article>
            <article>
              <span>Fraud sinyali</span>
              <strong>{securityData.summary?.fraudCount ?? 0}</strong>
            </article>
            <article>
              <span>VPN blok</span>
              <strong>{securityData.summary?.vpnCount ?? 0}</strong>
            </article>
          </div>
          <div className="admin-log-grid">
            <article>
              <h3>Security events</h3>
              {(securityData.securityEvents ?? []).slice(0, 25).map((item) => (
                <p key={item.id}>
                  <strong>{item.type ?? item.action}</strong>
                  <span>
                    {item.ip ?? item.uid ?? ""} ·{" "}
                    {item.createdAt
                      ? new Date(item.createdAt).toLocaleString("tr-TR")
                      : ""}
                  </span>
                </p>
              ))}
              {(securityData.securityEvents ?? []).length === 0 && <p>Kayıt yok.</p>}
            </article>
            <article>
              <h3>Audit risk</h3>
              {(securityData.auditLogs ?? []).slice(0, 25).map((item) => (
                <p key={item.id}>
                  <strong>{item.action}</strong>
                  <span>
                    {item.status} ·{" "}
                    {item.createdAt
                      ? new Date(item.createdAt).toLocaleString("tr-TR")
                      : ""}
                  </span>
                </p>
              ))}
              {(securityData.auditLogs ?? []).length === 0 && <p>Kayıt yok.</p>}
            </article>
          </div>
        </section>
      )}

      {profile?.isAdmin && activeTab === "test" && (
        <section className="admin-section">
          <div className="admin-section-head">
            <div>
              <h2>Test etkileşimleri</h2>
              <p>{verificationAttempts.length} son test olayı</p>
            </div>
            <button type="button" onClick={() => void loadVerificationAttempts()}>
              <RefreshCw aria-hidden="true" />
              Yenile
            </button>
          </div>
          <div className="admin-list">
            {verificationAttempts.map((item) => (
              <article className="admin-row" key={item.id}>
                <div>
                  <strong>{item.displayName || item.uid}</strong>
                  <p>
                    <span>{item.event === "complete" ? "Final" : item.questionId}</span>
                    {item.skill && <span>{item.skill}</span>}
                    {item.kind && <span>{item.kind}</span>}
                    {typeof item.correct === "boolean" && (
                      <span>{item.correct ? "Doğru" : "Yanlış"}</span>
                    )}
                    {typeof item.score === "number" && (
                      <span>
                        {item.score}/{item.total} skor
                      </span>
                    )}
                    {typeof item.durationMs === "number" && (
                      <span>{Math.round(item.durationMs / 1000)} sn</span>
                    )}
                  </p>
                  {item.createdAt && (
                    <small>{new Date(item.createdAt).toLocaleString("tr-TR")}</small>
                  )}
                </div>
              </article>
            ))}
            {verificationAttempts.length === 0 && (
              <p className="feed-warning">Henüz test etkileşimi yok.</p>
            )}
          </div>
        </section>
      )}
    </>
  );
}
