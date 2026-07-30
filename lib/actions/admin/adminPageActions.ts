"use client";

import type { UserProfile, UserRole } from "../../../context/AuthContext";
import {
  createEmptyStoreBadgeProduct,
  createEmptyStorePackage,
  findManagedUser,
  getUserBadges,
  isWaitingForApproval,
  mergeUsers,
  normalizeAdminUser,
  withoutUndefined,
} from "../../../util/admin/adminUserUtils";
import { CUSTOM_BADGE_NAME_MAX_LENGTH } from "../../../util/admin/constants";
import type {
  AdminBadge,
  AdminReport,
  AdminSocialProfile,
  AdminStorePackage,
  AdminStoreBadgeProduct,
  AdminStoreSettings,
  IdentityRequest,
} from "../../../util/admin/types";
import type { BadgeDefinition, BadgeId } from "../../badge/badges";

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

type AdminFactoryModel = Record<string, any> & {
  customBadges: AdminBadge[];
  identityRequests: IdentityRequest[];
  newBadgeTone: BadgeDefinition["tone"];
  profile: UserProfile | null;
  reports: AdminReport[];
  setActionStatus: StateSetter<string>;
  setCustomBadges: StateSetter<AdminBadge[]>;
  setIdentityRequests: StateSetter<IdentityRequest[]>;
  setNewBadgeName: StateSetter<string>;
  setNewBadgeTone: StateSetter<BadgeDefinition["tone"]>;
  setReports: StateSetter<AdminReport[]>;
  setStoreSettings: StateSetter<AdminStoreSettings>;
  setUsers: StateSetter<UserProfile[]>;
  storeSettings: AdminStoreSettings;
  users: UserProfile[];
};

export function createAdminPageActions(model: AdminFactoryModel) {
  const {
    adminFetch,
    canGrantAdmin,
    loadAdminUsers,
    loadApprovalUsers,
    newBadgeName,
    newBadgeTone,
    profile,
    setActingUserId,
    setActionStatus,
    setCustomBadges,
    setDirectoryPage,
    setDirectorySearch,
    setError,
    setIdentityRequests,
    setIsCreatingBadge,
    setIsSavingStore,
    setIsUserDirectoryOpen,
    setNewBadgeName,
    setNewBadgeTone,
    setReports,
    setStoreSettings,
    setUsers,
    storeSettings,
    users,
  } = model;

  function showActionStatus(message: string) {
    setActionStatus(message);
    window.setTimeout(() => {
      setActionStatus((current) => (current === message ? "" : current));
    }, 1800);
  }

  function patchLocalUser(uid: string, patch: Partial<UserProfile>) {
    setUsers((current) =>
      current.map((item) => (item.uid === uid ? { ...item, ...patch } : item)),
    );
  }

  async function openUserDirectory() {
    if (!profile?.isAdmin) return;
    setIsUserDirectoryOpen(true);
    setDirectorySearch("");
    setDirectoryPage(1);
    setError("");
    try {
      await loadAdminUsers();
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Kullanici rehberi yuklenemedi.",
      );
    }
  }

  async function syncProfile(targetUser: UserProfile, patch: Partial<UserProfile>) {
    const hasPatch = (key: keyof UserProfile) =>
      Object.prototype.hasOwnProperty.call(patch, key);
    const payload: Record<string, unknown> = {
      uid: targetUser.uid,
      displayName:
        patch.displayName || targetUser.displayName || targetUser.email || "Meydan",
    };
    if (hasPatch("photoURL")) payload.photoURL = patch.photoURL ?? "";
    if (hasPatch("badge")) payload.badge = patch.badge ?? "";
    if (hasPatch("badges")) payload.badges = patch.badges ?? [];
    if (hasPatch("role")) payload.role = patch.role ?? targetUser.role;
    if (hasPatch("about")) payload.about = patch.about ?? "";
    if (hasPatch("isVerifiedAlevi")) {
      payload.isVerifiedAlevi = patch.isVerifiedAlevi ?? false;
    }
    if (hasPatch("verificationStatus")) {
      payload.verificationStatus =
        patch.verificationStatus ?? targetUser.verificationStatus;
    }
    if (hasPatch("isBanned")) payload.isBanned = patch.isBanned ?? false;
    if (hasPatch("isAdmin")) payload.isAdmin = patch.isAdmin ?? false;

    const response = await adminFetch("/api/profiles", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      throw new Error(data?.error ?? "Profil senkronlanamadı.");
    }
    const data = (await response.json().catch(() => null)) as {
      profile?: AdminSocialProfile | null;
    } | null;
    return data?.profile ? normalizeAdminUser(data.profile) : null;
  }

  async function updateUser(uid: string, patch: Partial<UserProfile>) {
    if (!profile?.isAdmin) return;
    const targetUser =
      users.find((item) => item.uid === uid) ?? normalizeAdminUser({ uid, ...patch });
    const nextUser = { ...targetUser, ...patch };
    setActingUserId(uid);
    setError("");
    patchLocalUser(uid, patch);
    try {
      const savedUser = await syncProfile(targetUser, {
        ...withoutUndefined({
          email: nextUser.email ?? "",
          displayName: nextUser.displayName || nextUser.email || "Meydan uyesi",
          photoURL: nextUser.photoURL,
          isVerifiedAlevi: nextUser.isVerifiedAlevi ?? false,
          verificationStatus: nextUser.verificationStatus ?? "not_started",
          isBanned: nextUser.isBanned ?? false,
          isAdmin: nextUser.isAdmin ?? false,
          role: nextUser.role ?? "user",
          badge: nextUser.badge,
          badges: nextUser.badges,
        }),
      });
      showActionStatus("Kullanici guncellendi.");
      setUsers((current) =>
        savedUser
          ? mergeUsers(current, [savedUser], true)
          : current.filter(
              (item) =>
                item.uid !== uid ||
                isWaitingForApproval(normalizeAdminUser({ ...item, ...patch })),
            ),
      );
      void loadApprovalUsers();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Islem tamamlanamadi.");
      void loadApprovalUsers();
    } finally {
      setActingUserId("");
    }
  }

  async function setUserRole(uid: string, role: UserRole) {
    if (!profile?.isAdmin) return;
    if (role === "admin" && !canGrantAdmin) {
      setError("Admin role requires admin permission.");
      return;
    }
    const targetUser = findManagedUser(users, uid);
    const badges = getUserBadges(targetUser);
    const badge =
      role === "admin"
        ? "admin"
        : targetUser?.badge === "admin"
          ? undefined
          : targetUser?.badge;
    const nextPatch: Partial<UserProfile> = {
      role,
      isAdmin: role === "admin",
      badge,
      badges:
        role === "admin"
          ? Array.from(new Set(["admin", ...badges]))
          : badges.filter((item) => item !== "admin"),
    };
    setActingUserId(uid);
    setError("");
    patchLocalUser(uid, nextPatch);
    try {
      const savedUser = await syncProfile(targetUser, {
        ...nextPatch,
        badge: badge ?? "",
      });
      showActionStatus("Yetki güncellendi.");
      if (savedUser) {
        setUsers((current) => mergeUsers(current, [savedUser], true));
      }
      void loadAdminUsers();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Yetki guncellenemedi.");
      void loadAdminUsers();
    } finally {
      setActingUserId("");
    }
  }

  async function setUserBadge(uid: string, badge: BadgeId | "") {
    if (!profile?.isAdmin) return;
    const targetUser = findManagedUser(users, uid);
    if (badge === "admin" && !canGrantAdmin) {
      setError("Admin badge requires admin permission.");
      return;
    }
    const currentBadges = getUserBadges(targetUser);
    const nextBadges = badge ? Array.from(new Set([...currentBadges, badge])) : [];
    const primaryBadge = nextBadges[0] ?? "";
    const nextRole = nextBadges.includes("admin")
      ? "admin"
      : (targetUser?.role ?? "user");
    const nextIsAdmin = nextBadges.includes("admin")
      ? true
      : (targetUser?.isAdmin ?? false);
    const nextPatch: Partial<UserProfile> = {
      badge: primaryBadge || undefined,
      badges: nextBadges,
      role: nextRole,
      isAdmin: nextIsAdmin,
    };
    setActingUserId(uid);
    setError("");
    patchLocalUser(uid, nextPatch);
    try {
      const savedUser = await syncProfile(
        targetUser,
        {
          badge: primaryBadge,
          badges: nextBadges,
          role: nextRole,
          isAdmin: nextIsAdmin,
        },
      );
      showActionStatus("Rozet güncellendi.");
      if (savedUser) {
        setUsers((current) => mergeUsers(current, [savedUser], true));
      }
      void loadAdminUsers();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Rozet güncellenemedi.");
      void loadAdminUsers();
    } finally {
      setActingUserId("");
    }
  }

  async function removeUserBadge(uid: string, badge: BadgeId) {
    if (!profile?.isAdmin) return;
    const targetUser = findManagedUser(users, uid);
    if (badge === "admin" && !canGrantAdmin) {
      setError("Admin badge removal requires admin permission.");
      return;
    }
    const nextBadges = getUserBadges(targetUser).filter((item) => item !== badge);
    const nextRole =
      badge === "admin" && targetUser.role === "admin"
        ? "user"
        : (targetUser.role ?? "user");
    const nextPatch: Partial<UserProfile> = {
      badge: nextBadges[0],
      badges: nextBadges,
      role: nextRole,
      isAdmin: nextBadges.includes("admin") ? true : nextRole === "admin",
    };
    setActingUserId(uid);
    setError("");
    patchLocalUser(uid, nextPatch);
    try {
      const savedUser = await syncProfile(
        targetUser,
        {
          badge: nextBadges[0] ?? "",
          badges: nextBadges,
          role: nextRole,
          isAdmin: nextPatch.isAdmin,
        },
      );
      showActionStatus("Rozet kaldirildi.");
      if (savedUser) {
        setUsers((current) => mergeUsers(current, [savedUser], true));
      }
      void loadAdminUsers();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Rozet kaldirilamadi.");
      void loadAdminUsers();
    } finally {
      setActingUserId("");
    }
  }

  async function reviewIdentityRequest(id: string, status: "approved" | "rejected") {
    if (!profile?.isAdmin) return;
    setActingUserId(id);
    setError("");
    try {
      const response = await adminFetch("/api/identity-verifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status, reviewerId: profile.uid }),
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) throw new Error(data?.error ?? "Kimlik onayi guncellenemedi.");
      setIdentityRequests((current) => current.filter((item) => item.id !== id));
      showActionStatus(
        status === "approved" ? "Influencer onaylandi." : "Basvuru reddedildi.",
      );
      void loadAdminUsers();
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Kimlik onayi güncellenemedi.",
      );
    } finally {
      setActingUserId("");
    }
  }

  async function banReportedUser(report: AdminReport) {
    if (!report.reportedUserId) {
      setError("Bu şikayette banlanacak kullanici id bulunmuyor.");
      return;
    }

    await updateUser(report.reportedUserId, {
      isVerifiedAlevi: false,
      verificationStatus: "rejected",
      isBanned: true,
    });
  }

  async function dismissReport(report: AdminReport) {
    setActingUserId(report.id);
    setError("");
    try {
      const response = await adminFetch("/api/reports", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: report.id }),
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) throw new Error(data?.error ?? "Sikayet silinemedi.");
      setReports((current) => current.filter((item) => item.id !== report.id));
      showActionStatus("Geçersiz şikayet silindi.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Şikayet silinemedi.");
    } finally {
      setActingUserId("");
    }
  }

  async function deleteUserAccount(targetUser: UserProfile) {
    if (!profile?.isAdmin) return;
    if (targetUser.uid === profile.uid) {
      setError("Admin panelinden kendi hesabını silemezsin.");
      return;
    }

    const accountLabel = targetUser.displayName || targetUser.email || targetUser.uid;
    const confirmed = window.confirm(
      `${accountLabel} hesabını silmek istediğine emin misin? Profil, paylaşımlar, takipler ve uygulama verileri kaldırılır.`,
    );
    if (!confirmed) return;

    setActingUserId(targetUser.uid);
    setError("");
    try {
      const response = await adminFetch("/api/profiles", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uid: targetUser.uid,
          actorId: profile.uid,
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) {
        throw new Error(data?.error ?? "Hesap silinemedi.");
      }
      setUsers((current) => current.filter((item) => item.uid !== targetUser.uid));
      setReports((current) =>
        current.filter(
          (item) =>
            item.reporterId !== targetUser.uid &&
            item.reportedUserId !== targetUser.uid,
        ),
      );
      setIdentityRequests((current) =>
        current.filter((item) => item.uid !== targetUser.uid),
      );
      showActionStatus("Hesap silindi.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Hesap silinemedi.");
    } finally {
      setActingUserId("");
    }
  }

  async function createBadge() {
    const name = newBadgeName.trim().slice(0, CUSTOM_BADGE_NAME_MAX_LENGTH);
    if (!profile?.isAdmin || !name) return;

    setIsCreatingBadge(true);
    setError("");
    try {
      const response = await adminFetch("/api/badges", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          tone: newBadgeTone,
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        badge?: AdminBadge;
        error?: string;
      } | null;
      if (!response.ok || !data?.badge) {
        throw new Error(data?.error ?? "Rozet eklenemedi.");
      }
      setCustomBadges((current) => [data.badge!, ...current]);
      setNewBadgeName("");
      setNewBadgeTone("blue");
      showActionStatus("Yeni rozet eklendi.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Rozet eklenemedi.");
    } finally {
      setIsCreatingBadge(false);
    }
  }

  async function deleteBadge(id: string) {
    if (!profile?.isAdmin || !id) return;
    setError("");
    try {
      const response = await adminFetch("/api/badges", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) throw new Error(data?.error ?? "Rozet silinemedi.");
      setCustomBadges((current) => current.filter((badge) => badge.id !== id));
      showActionStatus("Rozet silindi.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Rozet silinemedi.");
    }
  }

  function updateStorePackage(index: number, patch: Partial<AdminStorePackage>) {
    setStoreSettings((current) => ({
      ...current,
      tokenPackages: current.tokenPackages.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...patch } : item,
      ),
    }));
  }

  function addStorePackage() {
    setStoreSettings((current) => ({
      ...current,
      tokenPackages: [
        ...current.tokenPackages,
        createEmptyStorePackage(current.tokenPackages.length + 1),
      ],
    }));
  }

  function removeStorePackage(index: number) {
    setStoreSettings((current) => ({
      ...current,
      tokenPackages: current.tokenPackages.filter(
        (_item, itemIndex) => itemIndex !== index,
      ),
    }));
  }

  function updateStoreBadgeProduct(
    index: number,
    patch: Partial<AdminStoreBadgeProduct>,
  ) {
    setStoreSettings((current) => ({
      ...current,
      badgeProducts: current.badgeProducts.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...patch } : item,
      ),
    }));
  }

  function addStoreBadgeProduct() {
    setStoreSettings((current) => ({
      ...current,
      badgeProducts: [
        ...current.badgeProducts,
        createEmptyStoreBadgeProduct(current.badgeProducts.length + 1),
      ],
    }));
  }

  function removeStoreBadgeProduct(index: number) {
    setStoreSettings((current) => ({
      ...current,
      badgeProducts: current.badgeProducts.filter(
        (_item, itemIndex) => itemIndex !== index,
      ),
    }));
  }

  function updateBoostConfig(patch: Partial<AdminStoreSettings["boost"]>) {
    setStoreSettings((current) => ({
      ...current,
      boost: { ...current.boost, ...patch },
    }));
  }

  function updateMaintenanceConfig(
    patch: Partial<AdminStoreSettings["maintenance"]>,
  ) {
    setStoreSettings((current) => ({
      ...current,
      maintenance: { ...current.maintenance, ...patch },
    }));
  }

  async function saveStoreSettings() {
    if (!profile?.isAdmin) return;
    setIsSavingStore(true);
    setError("");
    try {
      const response = await adminFetch("/api/monetization/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actorId: profile.uid,
          settings: storeSettings,
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        settings?: AdminStoreSettings;
        error?: string;
      } | null;
      if (!response.ok)
        throw new Error(data?.error ?? "Magaza ayarlari kaydedilemedi.");
      if (data?.settings) setStoreSettings(data.settings);
      showActionStatus("Magaza paketleri guncellendi.");
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Magaza ayarlari kaydedilemedi.",
      );
    } finally {
      setIsSavingStore(false);
    }
  }

  return {
    showActionStatus,
    patchLocalUser,
    openUserDirectory,
    syncProfile,
    updateUser,
    setUserRole,
    setUserBadge,
    removeUserBadge,
    reviewIdentityRequest,
    banReportedUser,
    dismissReport,
    deleteUserAccount,
    createBadge,
    deleteBadge,
    updateStorePackage,
    addStorePackage,
    removeStorePackage,
    updateStoreBadgeProduct,
    addStoreBadgeProduct,
    removeStoreBadgeProduct,
    updateBoostConfig,
    updateMaintenanceConfig,
    saveStoreSettings,
  };
}
