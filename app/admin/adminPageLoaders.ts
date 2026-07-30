"use client";

import type { UserProfile } from "../../context/AuthContext";
import {
  isWaitingForApproval,
  mergeUsers,
  normalizeAdminUser,
} from "../../util/admin/adminUserUtils";
import { emptyStoreSettings } from "../../util/admin/constants";
import type {
  AdminBadge,
  AdminReport,
  AdminSocialProfile,
  AdminStoreSettings,
  FireLogItem,
  IdentityRequest,
  SecurityData,
  VerificationAttempt,
} from "../../util/admin/types";

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

type AdminFactoryModel = Record<string, any> & {
  adminFetch: (input: string, init?: RequestInit) => Promise<Response>;
  canModerate: boolean;
  profile: UserProfile | null;
  setAuditLogs: StateSetter<FireLogItem[]>;
  setCustomBadges: StateSetter<AdminBadge[]>;
  setError: StateSetter<string>;
  setFireLogs: StateSetter<FireLogItem[]>;
  setIdentityRequests: StateSetter<IdentityRequest[]>;
  setLoading: StateSetter<boolean>;
  setReports: StateSetter<AdminReport[]>;
  setSecurityData: StateSetter<SecurityData>;
  setStoreSettings: StateSetter<AdminStoreSettings>;
  setUsers: StateSetter<UserProfile[]>;
  setVerificationAttempts: StateSetter<VerificationAttempt[]>;
  setWithdrawalLogs: StateSetter<FireLogItem[]>;
};

export function createAdminPageLoaders(model: AdminFactoryModel) {
  const {
    adminFetch,
    canModerate,
    profile,
    setAuditLogs,
    setCustomBadges,
    setError,
    setFireLogs,
    setIdentityRequests,
    setLoading,
    setReports,
    setSecurityData,
    setStoreSettings,
    setUsers,
    setVerificationAttempts,
    setWithdrawalLogs,
  } = model;

  async function loadAdminUsers() {
    if (!profile?.isAdmin) return;

    const mongoProfiles = adminFetch("/api/profiles?admin=1", {
      cache: "no-store",
    })
      .then(
        (response) => response.json() as Promise<{ profiles?: AdminSocialProfile[] }>,
      )
      .then((data) => (data.profiles ?? []).map((item) => normalizeAdminUser(item)));

    const items = await mongoProfiles;
    setUsers((current) => mergeUsers(current, items, true));
  }

  async function loadApprovalUsers() {
    if (!profile?.isAdmin) return;

    const response = await adminFetch("/api/profiles?admin=1&verification=pending", {
      cache: "no-store",
    });
    const data = (await response.json().catch(() => null)) as {
      profiles?: AdminSocialProfile[];
      error?: string;
    } | null;
    if (!response.ok) {
      throw new Error(data?.error ?? "Onay bekleyen kullanıcılar yüklenemedi.");
    }

    const pendingUsers = (data?.profiles ?? []).map((item) => normalizeAdminUser(item));
    setUsers((current) => {
      const withoutOldPending = current.filter((item) => !isWaitingForApproval(item));
      return mergeUsers(withoutOldPending, pendingUsers, true);
    });
  }

  async function loadBadges() {
    if (!profile?.isAdmin) return;
    const response = await fetch("/api/badges", { cache: "no-store" });
    const data = (await response.json().catch(() => null)) as {
      badges?: AdminBadge[];
      error?: string;
    } | null;
    if (!response.ok) throw new Error(data?.error ?? "Rozetler yüklenemedi.");
    setCustomBadges(data?.badges ?? []);
  }

  async function loadReports() {
    try {
      const reportsResponse = await adminFetch("/api/reports", {
        cache: "no-store",
      });
      const reportsData = (await reportsResponse.json()) as {
        reports?: AdminReport[];
        error?: string;
      };
      if (!reportsResponse.ok) {
        throw new Error(reportsData.error ?? "Şikayetler yuklenemedi.");
      }
      setReports(reportsData.reports ?? []);
    } catch (caught) {
      throw new Error(
        caught instanceof Error ? caught.message : "Şikayetler yuklenemedi.",
      );
    }
  }

  async function loadIdentityRequests() {
    if (!profile?.isAdmin) return;
    const response = await adminFetch(
      "/api/identity-verifications?admin=1&status=pending",
      {
        cache: "no-store",
      },
    );
    const data = (await response.json().catch(() => null)) as {
      requests?: IdentityRequest[];
      error?: string;
    } | null;
    if (!response.ok) throw new Error(data?.error ?? "Kimlik onaylari yuklenemedi.");
    setIdentityRequests(data?.requests ?? []);
  }

  async function loadFireLogs() {
    if (!profile?.isAdmin) return;
    const response = await adminFetch("/api/fire?admin=1", {
      cache: "no-store",
    });
    const data = (await response.json().catch(() => null)) as {
      fireTransactions?: FireLogItem[];
      withdrawalRequests?: FireLogItem[];
      auditLogs?: FireLogItem[];
      error?: string;
    } | null;
    if (!response.ok) throw new Error(data?.error ?? "Fire loglari yuklenemedi.");
    setFireLogs(data?.fireTransactions ?? []);
    setWithdrawalLogs(data?.withdrawalRequests ?? []);
    setAuditLogs(data?.auditLogs ?? []);
  }

  async function downloadFireCsv() {
    if (!profile?.isAdmin) return;
    const response = await adminFetch("/api/fire?admin=1&export=csv", {
      cache: "no-store",
    });
    if (!response.ok) {
      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      setError(data?.error ?? "CSV indirilemedi.");
      return;
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "fire-logs.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function loadSecurityData() {
    if (!profile?.isAdmin) return;
    const response = await adminFetch("/api/security?admin=1", {
      cache: "no-store",
    });
    const data = (await response.json().catch(() => null)) as
      | (SecurityData & { error?: string })
      | null;
    if (!response.ok) throw new Error(data?.error ?? "Guvenlik loglari yuklenemedi.");
    setSecurityData({
      summary: data?.summary ?? { failedCount: 0, fraudCount: 0, vpnCount: 0 },
      auditLogs: data?.auditLogs ?? [],
      securityEvents: data?.securityEvents ?? [],
    });
  }

  async function loadVerificationAttempts() {
    if (!profile?.isAdmin) return;
    const response = await adminFetch("/api/verification-attempts?admin=1", {
      cache: "no-store",
    });
    const data = (await response.json().catch(() => null)) as {
      attempts?: VerificationAttempt[];
      error?: string;
    } | null;
    if (!response.ok) throw new Error(data?.error ?? "Test etkileşimleri yüklenemedi.");
    setVerificationAttempts(data?.attempts ?? []);
  }

  async function loadStoreSettings() {
    if (!profile?.isAdmin) return;
    const response = await adminFetch(
      `/api/monetization/settings?actorId=${encodeURIComponent(profile.uid)}`,
      { cache: "no-store" },
    );
    const data = (await response.json().catch(() => null)) as {
      settings?: AdminStoreSettings;
      error?: string;
    } | null;
    if (!response.ok) throw new Error(data?.error ?? "Mağaza ayarları yuklenemedi.");
    setStoreSettings(data?.settings ?? emptyStoreSettings);
  }

  async function loadAdminData() {
    if (!canModerate) return;
    setLoading(true);
    setError("");
    try {
      const jobs = [loadReports()];
      if (profile?.isAdmin) {
        jobs.push(
          loadApprovalUsers(),
          loadIdentityRequests(),
          loadFireLogs(),
          loadSecurityData(),
          loadVerificationAttempts(),
          loadBadges(),
          loadStoreSettings(),
        );
      }
      const results = await Promise.allSettled(jobs);
      const failed = results.find((result) => result.status === "rejected");
      if (failed?.status === "rejected") throw failed.reason;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Admin verisi yüklenemedi.");
    } finally {
      setLoading(false);
    }
  }

  return {
    loadAdminUsers,
    loadApprovalUsers,
    loadBadges,
    loadReports,
    loadIdentityRequests,
    loadFireLogs,
    downloadFireCsv,
    loadSecurityData,
    loadVerificationAttempts,
    loadStoreSettings,
    loadAdminData,
  };
}
