"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useAuth, type UserProfile } from "../../context/AuthContext";
import { createAdminPageActions } from "../../lib/actions/admin/adminPageActions";
import { getBadgeName, paidBadges, type BadgeDefinition } from "../../lib/badge/badges";
import { getUserBadges, isWaitingForApproval } from "../../util/admin/adminUserUtils";
import {
  DIRECTORY_USERS_PER_PAGE,
  emptyStoreSettings,
  REPORTS_PER_PAGE,
  USERS_PER_PAGE,
} from "../../util/admin/constants";
import type {
  AdminBadge,
  AdminReport,
  AdminStoreSettings,
  FireLogItem,
  IdentityRequest,
  SecurityData,
  VerificationAttempt,
} from "../../util/admin/types";
import { AdminPageView } from "./AdminPageView";
import { createAdminPageLoaders } from "./adminPageLoaders";

export default function AdminPage() {
  const router = useRouter();
  const { profile, user, loading: authLoading } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [customBadges, setCustomBadges] = useState<AdminBadge[]>([]);
  const [identityRequests, setIdentityRequests] = useState<IdentityRequest[]>([]);
  const [fireLogs, setFireLogs] = useState<FireLogItem[]>([]);
  const [withdrawalLogs, setWithdrawalLogs] = useState<FireLogItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<FireLogItem[]>([]);
  const [verificationAttempts, setVerificationAttempts] = useState<
    VerificationAttempt[]
  >([]);
  const [securityData, setSecurityData] = useState<SecurityData>({
    summary: { failedCount: 0, fraudCount: 0, vpnCount: 0 },
    auditLogs: [],
    securityEvents: [],
  });
  const [storeSettings, setStoreSettings] =
    useState<AdminStoreSettings>(emptyStoreSettings);
  const [feedLoveNote, setFeedLoveNote] = useState("");
  const [applicationBadgeIds, setApplicationBadgeIds] = useState<string[]>(["alevi"]);
  const [isSavingAppConfig, setIsSavingAppConfig] = useState(false);
  const [isSavingStore, setIsSavingStore] = useState(false);
  const [error, setError] = useState("");
  const [actionStatus, setActionStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [actingUserId, setActingUserId] = useState("");
  const [activeTab, setActiveTab] = useState<
    | "approvals"
    | "identity"
    | "store"
    | "logs"
    | "security"
    | "test"
    | "reports"
    | "badges"
  >("approvals");
  const [userSearch, setUserSearch] = useState("");
  const [userPage, setUserPage] = useState(1);
  const [isUserDirectoryOpen, setIsUserDirectoryOpen] = useState(false);
  const [directorySearch, setDirectorySearch] = useState("");
  const [directoryPage, setDirectoryPage] = useState(1);
  const [reportSearch, setReportSearch] = useState("");
  const [reportPage, setReportPage] = useState(1);
  const [newBadgeName, setNewBadgeName] = useState("");
  const [newBadgeTone, setNewBadgeTone] = useState<BadgeDefinition["tone"]>("blue");
  const [isCreatingBadge, setIsCreatingBadge] = useState(false);
  const isAdminProfile = Boolean(
    profile?.isAdmin || profile?.role === "admin",
  );
  const effectiveRole: UserProfile["role"] =
    isAdminProfile ? "admin" : (profile?.role ?? "user");
  const effectiveProfile = profile
    ? {
        ...profile,
        isAdmin: isAdminProfile,
        role: effectiveRole,
      }
    : profile;
  const canModerate = isAdminProfile || profile?.role === "moderator";
  const canGrantAdmin = isAdminProfile;

  async function adminFetch(input: string, init: RequestInit = {}) {
    const token = await user?.getIdToken().catch(() => "");
    const headers = new Headers(init.headers);
    if (token) headers.set("Authorization", `Bearer ${token}`);
    return fetch(input, { ...init, headers });
  }

  async function loadAppConfig() {
    try {
      const response = await adminFetch("/api/app-config", { cache: "no-store" });
      const data = (await response.json().catch(() => null)) as {
        feedLoveNote?: string;
        applicationBadgeIds?: string[];
        error?: string;
      } | null;
      if (!response.ok) throw new Error(data?.error ?? "Ayarlar yüklenemedi.");
      setFeedLoveNote(data?.feedLoveNote ?? "");
      setApplicationBadgeIds(
        Array.isArray(data?.applicationBadgeIds) && data.applicationBadgeIds.length
          ? data.applicationBadgeIds
          : ["alevi"],
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Ayarlar yüklenemedi.");
    }
  }

  async function saveAppConfig() {
    setIsSavingAppConfig(true);
    setError("");
    try {
      const response = await adminFetch("/api/app-config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feedLoveNote, applicationBadgeIds }),
      });
      const data = (await response.json().catch(() => null)) as {
        feedLoveNote?: string;
        applicationBadgeIds?: string[];
        error?: string;
      } | null;
      if (!response.ok) throw new Error(data?.error ?? "Ayar kaydedilemedi.");
      setFeedLoveNote(data?.feedLoveNote ?? feedLoveNote);
      setApplicationBadgeIds(data?.applicationBadgeIds ?? applicationBadgeIds);
      setActionStatus("Uygulama ayarları güncellendi.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Ayar kaydedilemedi.");
    } finally {
      setIsSavingAppConfig(false);
    }
  }
  const badgeOptions = useMemo(() => [...paidBadges, ...customBadges], [customBadges]);
  const approvalUsers = useMemo(
    () => users.filter((item) => isWaitingForApproval(item)),
    [users],
  );
  const filteredUsers = useMemo(() => {
    const queryText = userSearch.trim().toLocaleLowerCase("tr-TR");
    if (!queryText) return approvalUsers;

    return approvalUsers.filter((item) =>
      [
        item.displayName,
        item.email,
        item.uid,
        item.verificationStatus,
        item.role,
        ...getUserBadges(item).map((badge) => getBadgeName(badge, customBadges)),
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("tr-TR")
        .includes(queryText),
    );
  }, [approvalUsers, customBadges, userSearch]);
  const pageCount = Math.max(1, Math.ceil(filteredUsers.length / USERS_PER_PAGE));
  const visibleUsers = filteredUsers.slice(
    (userPage - 1) * USERS_PER_PAGE,
    userPage * USERS_PER_PAGE,
  );
  const filteredDirectoryUsers = useMemo(() => {
    const queryText = directorySearch.trim().toLocaleLowerCase("tr-TR");
    if (!queryText) return users;

    return users.filter((item) =>
      [
        item.displayName,
        item.email,
        item.uid,
        item.username,
        item.verificationStatus,
        item.role,
        ...getUserBadges(item).map((badge) => getBadgeName(badge, customBadges)),
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("tr-TR")
        .includes(queryText),
    );
  }, [customBadges, directorySearch, users]);
  const directoryPageCount = Math.max(
    1,
    Math.ceil(filteredDirectoryUsers.length / DIRECTORY_USERS_PER_PAGE),
  );
  const visibleDirectoryUsers = filteredDirectoryUsers.slice(
    (directoryPage - 1) * DIRECTORY_USERS_PER_PAGE,
    directoryPage * DIRECTORY_USERS_PER_PAGE,
  );
  const filteredReports = useMemo(() => {
    const queryText = reportSearch.trim().toLocaleLowerCase("tr-TR");
    if (!queryText) return reports;

    return reports.filter((report) =>
      [
        report.type,
        report.reporterName,
        report.reporterId,
        report.reportedName,
        report.reportedUserId,
        report.targetId,
        report.targetText,
        report.reason,
        report.reporterIp,
        report.status,
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("tr-TR")
        .includes(queryText),
    );
  }, [reportSearch, reports]);
  const reportPageCount = Math.max(
    1,
    Math.ceil(filteredReports.length / REPORTS_PER_PAGE),
  );
  const visibleReports = filteredReports.slice(
    (reportPage - 1) * REPORTS_PER_PAGE,
    reportPage * REPORTS_PER_PAGE,
  );

  const {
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
  } = createAdminPageLoaders({
    adminFetch,
    canModerate,
    profile: effectiveProfile,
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
  });

  const {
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
    deleteBadge,
    createBadge,
    updateStorePackage,
    addStorePackage,
    removeStorePackage,
    updateStoreBadgeProduct,
    addStoreBadgeProduct,
    removeStoreBadgeProduct,
    updateBoostConfig,
    updateMaintenanceConfig,
    saveStoreSettings,
  } = createAdminPageActions({
    actingUserId,
    actionStatus,
    activeTab,
    applicationBadgeIds,
    adminFetch,
    approvalUsers,
    auditLogs,
    badgeOptions,
    canGrantAdmin,
    canModerate,
    customBadges,
    directoryPage,
    directoryPageCount,
    directorySearch,
    downloadFireCsv,
    error,
    filteredDirectoryUsers,
    filteredReports,
    filteredUsers,
    fireLogs,
    identityRequests,
    isCreatingBadge,
    isSavingStore,
    isUserDirectoryOpen,
    loadAdminData,
    loadAdminUsers,
    loadApprovalUsers,
    loadBadges,
    loadFireLogs,
    loadIdentityRequests,
    loadReports,
    loadSecurityData,
    loadStoreSettings,
    loadVerificationAttempts,
    loading,
    newBadgeName,
    newBadgeTone,
    pageCount,
    profile: effectiveProfile,
    reportPage,
    reportPageCount,
    reportSearch,
    reports,
    securityData,
    setActingUserId,
    setActionStatus,
    setActiveTab,
    setApplicationBadgeIds,
    setAuditLogs,
    setCustomBadges,
    setDirectoryPage,
    setDirectorySearch,
    setError,
    setFireLogs,
    setIdentityRequests,
    setIsCreatingBadge,
    setIsSavingStore,
    setIsUserDirectoryOpen,
    setLoading,
    setNewBadgeName,
    setNewBadgeTone,
    setReportPage,
    setReportSearch,
    setReports,
    setSecurityData,
    setStoreSettings,
    setUserPage,
    setUserSearch,
    setUsers,
    setVerificationAttempts,
    setWithdrawalLogs,
    storeSettings,
    user,
    userPage,
    userSearch,
    users,
    verificationAttempts,
    visibleDirectoryUsers,
    visibleReports,
    visibleUsers,
    withdrawalLogs,
  });

  useEffect(() => {
    if (authLoading) return;
    if (!user || !canModerate) router.replace("/feed");
  }, [authLoading, canModerate, router, user]);

  useEffect(() => {
    if (authLoading || !canModerate) return;
    loadAdminData();
    void loadAppConfig();
  }, [authLoading, canModerate, profile?.isAdmin, profile?.role]);

  useEffect(() => {
    if (profile && !isAdminProfile && activeTab !== "reports") {
      setActiveTab("reports");
    }
  }, [activeTab, isAdminProfile, profile]);

  useEffect(() => {
    setUserPage(1);
  }, [approvalUsers.length, userSearch]);

  useEffect(() => {
    setReportPage(1);
  }, [reportSearch, reports.length]);

  useEffect(() => {
    setDirectoryPage(1);
  }, [directorySearch, users.length]);

  useEffect(() => {
    setUserPage((current) => Math.min(current, pageCount));
  }, [pageCount]);

  useEffect(() => {
    setReportPage((current) => Math.min(current, reportPageCount));
  }, [reportPageCount]);

  useEffect(() => {
    setDirectoryPage((current) => Math.min(current, directoryPageCount));
  }, [directoryPageCount]);

  if (authLoading || !canModerate) return null;

  return (
    <AdminPageView
      model={{
        actingUserId,
        actionStatus,
        activeTab,
        addStorePackage,
        addStoreBadgeProduct,
        adminFetch,
        applicationBadgeIds,
        approvalUsers,
        auditLogs,
        badgeOptions,
        banReportedUser,
        canGrantAdmin,
        canModerate,
        createBadge,
        customBadges,
        deleteBadge,
        deleteUserAccount,
        directoryPage,
        directoryPageCount,
        directorySearch,
        dismissReport,
        downloadFireCsv,
        error,
        feedLoveNote,
        filteredDirectoryUsers,
        filteredReports,
        filteredUsers,
        fireLogs,
        identityRequests,
        isCreatingBadge,
        isSavingAppConfig,
        isSavingStore,
        isUserDirectoryOpen,
        loadAdminData,
        loadAdminUsers,
        loadApprovalUsers,
        loadBadges,
        loadFireLogs,
        loadIdentityRequests,
        loadReports,
        loadSecurityData,
        loadStoreSettings,
        loadVerificationAttempts,
        loading,
        newBadgeName,
        newBadgeTone,
        openUserDirectory,
        pageCount,
        patchLocalUser,
        profile: effectiveProfile,
        removeStorePackage,
        removeStoreBadgeProduct,
        removeUserBadge,
        reportPage,
        reportPageCount,
        reportSearch,
        reports,
        reviewIdentityRequest,
        saveAppConfig,
        saveStoreSettings,
        securityData,
        setActingUserId,
        setActionStatus,
        setActiveTab,
        setApplicationBadgeIds,
        setAuditLogs,
        setCustomBadges,
        setDirectoryPage,
        setDirectorySearch,
        setError,
        setFeedLoveNote,
        setFireLogs,
        setIdentityRequests,
        setIsCreatingBadge,
        setIsSavingStore,
        setIsUserDirectoryOpen,
        setLoading,
        setNewBadgeName,
        setNewBadgeTone,
        setReportPage,
        setReportSearch,
        setReports,
        setSecurityData,
        setStoreSettings,
        setUserBadge,
        setUserPage,
        setUserRole,
        setUserSearch,
        setUsers,
        setVerificationAttempts,
        setWithdrawalLogs,
        showActionStatus,
        storeSettings,
        syncProfile,
        updateBoostConfig,
        updateMaintenanceConfig,
        updateStorePackage,
        updateStoreBadgeProduct,
        updateUser,
        user,
        userPage,
        userSearch,
        users,
        verificationAttempts,
        visibleDirectoryUsers,
        visibleReports,
        visibleUsers,
        withdrawalLogs,
      }}
    />
  );
}
