"use client";

import { BadgeCheck, PlusCircle, Save, Trash2 } from "lucide-react";
import { type BadgeDefinition } from "../../lib/badge/badges";
import { CUSTOM_BADGE_NAME_MAX_LENGTH } from "../../util/admin/constants";
import type {
  AdminBadge,
  AdminStoreSettings,
  FireLogItem,
} from "../../util/admin/types";

type AdminCommerceSectionsModel = Record<string, any> & {
  auditLogs: FireLogItem[];
  customBadges: AdminBadge[];
  fireLogs: FireLogItem[];
  storeSettings: AdminStoreSettings;
  withdrawalLogs: FireLogItem[];
};

export function AdminCommerceSections({
  model,
}: {
  model: AdminCommerceSectionsModel;
}) {
  const {
    activeTab,
    addStoreBadgeProduct,
    addStorePackage,
    auditLogs,
    createBadge,
    customBadges,
    deleteBadge,
    downloadFireCsv,
    fireLogs,
    isCreatingBadge,
    isSavingStore,
    newBadgeName,
    newBadgeTone,
    profile,
    removeStorePackage,
    removeStoreBadgeProduct,
    saveStoreSettings,
    setNewBadgeName,
    setNewBadgeTone,
    storeSettings,
    updateBoostConfig,
    updateMaintenanceConfig,
    updateStoreBadgeProduct,
    updateStorePackage,
    withdrawalLogs,
    canGrantAdmin,
  } = model;
  return (
    <>
      {profile?.isAdmin && activeTab === "store" && (
        <section className="admin-section">
          <div className="admin-section-head">
            <div>
              <h2>Mağaza paketleri</h2>
              <p>{" Fire paketleri, Stripe tutarları ve boost ayarları"}</p>
            </div>
            <div className="admin-actions">
              <button type="button" onClick={addStorePackage}>
                <PlusCircle aria-hidden="true" />
                Paket ekle
              </button>
              <button
                className="post-button"
                type="button"
                disabled={isSavingStore}
                onClick={() => void saveStoreSettings()}
              >
                <Save aria-hidden="true" />
                {isSavingStore ? "Kaydediliyor..." : "Kaydet"}
              </button>
            </div>
          </div>

          <div className="admin-payment-maintenance-panel">
            <div>
              <BadgeCheck aria-hidden="true" />
              <div>
                <strong>Ödeme sistemi</strong>
                <span>
                  {storeSettings.maintenance.enabled
                    ? "Bakım modu açık. Satın alma butonları kullanıcıda kapalı görünür."
                    : "Aktif. Fire paketleri ve rozet ürünleri ödeme alabilir."}
                </span>
              </div>
            </div>
            {canGrantAdmin && (
              <label className="admin-store-toggle admin-store-maintenance">
                <input
                  type="checkbox"
                  checked={storeSettings.maintenance.enabled}
                  onChange={(event) =>
                    updateMaintenanceConfig({ enabled: event.target.checked })
                  }
                />
                Bakım modu
              </label>
            )}
          </div>

          <div className="admin-store-boost">
            <label>
              Boost maliyeti
              <input
                type="number"
                min={1}
                value={storeSettings.boost.cost}
                onChange={(event) =>
                  updateBoostConfig({ cost: Number(event.target.value) || 1 })
                }
              />
            </label>
            <label>
              {"Boost suresi (dk)"}
              <input
                type="number"
                min={1}
                value={storeSettings.boost.durationMinutes}
                onChange={(event) =>
                  updateBoostConfig({
                    durationMinutes: Number(event.target.value) || 1,
                  })
                }
              />
            </label>
            {canGrantAdmin && (
              <>
                <label>
                  Bakım mesajı
                  <input
                    value={storeSettings.maintenance.message ?? ""}
                    onChange={(event) =>
                      updateMaintenanceConfig({ message: event.target.value })
                    }
                    placeholder="Odeme sistemi gecici olarak bakimda."
                  />
                </label>
              </>
            )}
          </div>

          <div className="admin-store-grid">
            {storeSettings.tokenPackages.map((item, index) => (
              <article className="admin-store-package" key={`${item.id}-${index}`}>
                <div className="admin-store-package-head">
                  <div>
                    <p className="eyebrow">Paket {index + 1}</p>
                    <h3>{item.title || item.id || "Yeni paket"}</h3>
                  </div>
                  <label className="admin-store-toggle">
                    <input
                      type="checkbox"
                      checked={item.active}
                      onChange={(event) =>
                        updateStorePackage(index, {
                          active: event.target.checked,
                        })
                      }
                    />
                    Aktif
                  </label>
                </div>
                <div className="admin-store-form">
                  <label>
                    Paket id
                    <input
                      value={item.id}
                      onChange={(event) =>
                        updateStorePackage(index, { id: event.target.value })
                      }
                      placeholder="starter"
                    />
                  </label>
                  <label>
                    Başlık
                    <input
                      value={item.title ?? ""}
                      onChange={(event) =>
                        updateStorePackage(index, {
                          title: event.target.value,
                        })
                      }
                      placeholder="25 Fire"
                    />
                  </label>
                  <label>
                    Fire miktarı
                    <input
                      type="number"
                      min={1}
                      value={item.tokens}
                      onChange={(event) =>
                        updateStorePackage(index, {
                          tokens: Number(event.target.value) || 1,
                        })
                      }
                    />
                  </label>
                  <label>
                    Fiyat etiketi
                    <input
                      value={item.priceLabel}
                      onChange={(event) =>
                        updateStorePackage(index, {
                          priceLabel: event.target.value,
                        })
                      }
                      placeholder="25 TL"
                    />
                  </label>
                  <label>
                    Tutar kuruş
                    <input
                      type="number"
                      min={1}
                      value={item.amountMinor}
                      onChange={(event) =>
                        updateStorePackage(index, {
                          amountMinor: Number(event.target.value) || 1,
                        })
                      }
                    />
                  </label>
                  <label>
                    Para birimi
                    <input
                      value={item.currency}
                      onChange={(event) =>
                        updateStorePackage(index, {
                          currency: event.target.value,
                        })
                      }
                      placeholder="TRY"
                    />
                  </label>
                </div>
                <div className="admin-actions">
                  <button
                    className="danger-action"
                    type="button"
                    onClick={() => removeStorePackage(index)}
                  >
                    <Trash2 aria-hidden="true" />
                    Paketi sil
                  </button>
                </div>
              </article>
            ))}
            {storeSettings.tokenPackages.length === 0 && (
              <p className="feed-warning">
                Paket yok. Mağazayı açmak için en az bir paket ekle.
              </p>
            )}
          </div>

          <div className="admin-section-head admin-subsection-head">
            <div>
              <h2>Satılacak özel rozetler</h2>
              <p>Store rozet modalında görünecek ücretli ürünler</p>
            </div>
            <button type="button" onClick={addStoreBadgeProduct}>
              <PlusCircle aria-hidden="true" />
              Rozet ürünü ekle
            </button>
          </div>
          <div className="admin-store-grid admin-store-badge-grid">
            {storeSettings.badgeProducts.map((badge, index) => (
              <article className="admin-store-package" key={`${badge.id}-${index}`}>
                <div className="admin-store-package-head">
                  <div>
                    <p className="eyebrow">Rozet {index + 1}</p>
                    <h3>{badge.name || badge.id || "Yeni rozet"}</h3>
                  </div>
                  <label className="admin-store-toggle">
                    <input
                      type="checkbox"
                      checked={badge.active}
                      onChange={(event) =>
                        updateStoreBadgeProduct(index, {
                          active: event.target.checked,
                        })
                      }
                    />
                    Aktif
                  </label>
                </div>
                <div className="admin-store-form">
                  <label>
                    Rozet id
                    <input
                      value={badge.id}
                      onChange={(event) =>
                        updateStoreBadgeProduct(index, { id: event.target.value })
                      }
                      placeholder="vip-creator"
                    />
                  </label>
                  <label>
                    Ad
                    <input
                      value={badge.name}
                      onChange={(event) =>
                        updateStoreBadgeProduct(index, { name: event.target.value })
                      }
                      placeholder="VIP Creator"
                    />
                  </label>
                  <label>
                    Fiyat etiketi
                    <input
                      value={badge.price}
                      onChange={(event) =>
                        updateStoreBadgeProduct(index, { price: event.target.value })
                      }
                      placeholder="99 TL"
                    />
                  </label>
                  <label>
                    Tutar kuruş
                    <input
                      type="number"
                      min={1}
                      value={badge.amountMinor}
                      onChange={(event) =>
                        updateStoreBadgeProduct(index, {
                          amountMinor: Number(event.target.value) || 1,
                        })
                      }
                    />
                  </label>
                  <label>
                    Para birimi
                    <input
                      value={badge.currency}
                      onChange={(event) =>
                        updateStoreBadgeProduct(index, { currency: event.target.value })
                      }
                      placeholder="TRY"
                    />
                  </label>
                  <label>
                    Ton
                    <select
                      className="admin-select"
                      value={badge.tone}
                      onChange={(event) =>
                        updateStoreBadgeProduct(index, {
                          tone: event.target.value as BadgeDefinition["tone"],
                        })
                      }
                    >
                      <option value="blue">Mavi</option>
                      <option value="gold">Altın</option>
                      <option value="mint">Mint</option>
                      <option value="rose">Pembe</option>
                      <option value="violet">Mor</option>
                      <option value="cyan">Cyan</option>
                      <option value="lime">Lime</option>
                      <option value="amber">Amber</option>
                      <option value="slate">Koyu</option>
                    </select>
                  </label>
                </div>
                <div className="admin-actions">
                  <button
                    className="danger-action"
                    type="button"
                    onClick={() => removeStoreBadgeProduct(index)}
                  >
                    <Trash2 aria-hidden="true" />
                    Rozeti sil
                  </button>
                </div>
              </article>
            ))}
            {storeSettings.badgeProducts.length === 0 && (
              <p className="feed-warning">
                Satışta rozet yok. Varsayılan rozetler yerine özel ürünleri buradan ekle.
              </p>
            )}
          </div>
        </section>
      )}

      {profile?.isAdmin && activeTab === "logs" && (
        <section className="admin-section">
          <div className="admin-section-head">
            <div>
              <h2>Finans ve Fire loglari</h2>
              <p>Fire transferleri, cekim talepleri ve audit kayıtları</p>
            </div>
            <button
              className="admin-contact-link"
              type="button"
              onClick={downloadFireCsv}
            >
              CSV indir
            </button>
          </div>
          <div className="admin-log-grid">
            <article>
              <h3>Gonderilen Fire</h3>
              {fireLogs.slice(0, 25).map((item) => (
                <p key={item.id}>
                  <strong>{item.amount} Fire</strong>
                  <span>
                    {item.senderId} → {item.receiverId}
                  </span>
                </p>
              ))}
              {fireLogs.length === 0 && <p>Kayıt yok.</p>}
            </article>
            <article>
              <h3>Çekim talepleri</h3>
              {withdrawalLogs.slice(0, 25).map((item) => (
                <p key={item.id}>
                  <strong>{item.amount} Fire</strong>
                  <span>
                    {item.uid} · {item.status ?? "pending"}
                  </span>
                </p>
              ))}
              {withdrawalLogs.length === 0 && <p>Kayit yok.</p>}
            </article>
            <article>
              <h3>Audit</h3>
              {auditLogs.slice(0, 25).map((item) => (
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
              {auditLogs.length === 0 && <p>Kayit yok.</p>}
            </article>
          </div>
        </section>
      )}

      {profile?.isAdmin && activeTab === "badges" && (
        <section className="admin-section">
          <div className="admin-section-head">
            <div>
              <h2>Rözet yönetimi</h2>
              <p>{customBadges.length} özel rozet</p>
            </div>
          </div>
          <form
            className="admin-badge-form"
            onSubmit={(event) => {
              event.preventDefault();
              void createBadge();
            }}
          >
            <input
              value={newBadgeName}
              onChange={(event) => setNewBadgeName(event.target.value)}
              maxLength={CUSTOM_BADGE_NAME_MAX_LENGTH}
              placeholder="Yeni rozet adı"
            />
            <select
              className="admin-select"
              value={newBadgeTone}
              onChange={(event) =>
                setNewBadgeTone(event.target.value as BadgeDefinition["tone"])
              }
            >
              <option value="blue">Mavi</option>
              <option value="gold">Altin</option>
              <option value="mint">Mint</option>
              <option value="rose">Pembe</option>
              <option value="violet">Mor</option>
              <option value="cyan">Cyan</option>
              <option value="lime">Lime</option>
              <option value="amber">Amber</option>
              <option value="slate">Koyu</option>
              <option value="admin">Admin parlak</option>
            </select>
            <button
              className="post-button"
              type="submit"
              disabled={!newBadgeName.trim() || isCreatingBadge}
            >
              <PlusCircle aria-hidden="true" />
              {isCreatingBadge ? "Ekleniyor..." : "Rozet ekle"}
            </button>
          </form>
          {customBadges.length > 0 && (
            <div className="admin-badge-list">
              {customBadges.map((badge) => (
                <button
                  type="button"
                  className={`badge-label-chip badge-${badge.tone}`}
                  key={badge.id}
                  title={`${badge.name} rozetini sil`}
                  onClick={() => void deleteBadge(badge.id)}
                >
                  <BadgeCheck aria-hidden="true" />
                  <span>{badge.name}</span>
                  <Trash2 aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </section>
      )}
    </>
  );
}
