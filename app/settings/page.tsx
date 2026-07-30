"use client";

import { Camera, KeyRound, ShieldCheck, Trash2, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import SocialLayout from "../../components/layout/SocialLayout";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../context/I18nContext";
import { uploadImageAsset } from "../../lib/client/clientUploads";

async function readJson<T>(response: Response) {
  return (await response.json().catch(() => ({}))) as T;
}

export default function SettingsPage() {
  const router = useRouter();
  const { user, profile, refreshProfile, logout } = useAuth();
  const { t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const photoURL = profile?.photoURL || user?.photoURL || "";
  const hasPasswordProvider = Boolean(user);

  async function uploadPhoto(file: File) {
    if (!user || !profile) return;
    setIsUploading(true);
    setError("");
    setStatus("");
    try {
      const uploadData = await uploadImageAsset(file, "profile");

      const token = await user.getIdToken().catch(() => "");
      const profileResponse = await fetch("/api/profiles", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          uid: user.uid,
          displayName: profile.displayName || user.email || "Meydan",
          username: profile.username ?? "",
          birthDate: profile.birthDate ?? "",
          photoURL: uploadData.url,
          badge: profile.badge,
          badges: profile.badges ?? (profile.badge ? [profile.badge] : []),
          role: profile.role,
          about: profile.about ?? "",
          isVerifiedAlevi: profile.isVerifiedAlevi,
          verificationStatus: profile.verificationStatus,
          isBanned: profile.isBanned,
          isAdmin: profile.isAdmin,
          creatorLinks: profile.creatorLinks,
          socialLinks: profile.socialLinks,
        }),
      });
      const profileData = await readJson<{ error?: string }>(profileResponse);
      if (!profileResponse.ok) {
        throw new Error(profileData.error ?? t("settings.error.profileUpdate"));
      }
      await refreshProfile();
      setStatus(t("settings.success.photo"));
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : t("settings.error.profileUpdate"),
      );
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function changePassword() {
    if (!user) return;
    setIsChangingPassword(true);
    setError("");
    setStatus("");
    try {
      if (newPassword.length < 6) throw new Error(t("settings.error.passwordLength"));
      const token = await user.getIdToken().catch(() => "");
      const response = await fetch("/api/auth/local/password", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await readJson<{ error?: string }>(response);
      if (!response.ok) throw new Error(data.error ?? t("settings.error.passwordUpdate"));
      setCurrentPassword("");
      setNewPassword("");
      setStatus(t("settings.success.password"));
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : t("settings.error.passwordUpdate"),
      );
    } finally {
      setIsChangingPassword(false);
    }
  }

  async function deleteAccount() {
    if (!user) return;
    const confirmed = window.confirm(t("settings.delete.confirm"));
    if (!confirmed) return;
    setIsDeleting(true);
    setError("");
    setStatus("");
    try {
      if (!deletePassword) throw new Error(t("settings.error.currentPassword"));
      const token = await user.getIdToken().catch(() => "");
      const response = await fetch("/api/profiles", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ uid: user.uid, actorId: user.uid, self: true }),
      });
      const data = await readJson<{ error?: string }>(response);
      if (!response.ok) throw new Error(data.error ?? t("settings.error.deleteData"));
      await logout().catch(() => null);
      router.replace("/login");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("settings.error.delete"));
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <SocialLayout>
      <section className="profile-page settings-page">
        <div className="feed-title">
          <div>
            <p className="eyebrow">{t("common.account")}</p>
            <h1>{t("settings.title")}</h1>
          </div>
        </div>

        {error && <p className="error">{error}</p>}
        {status && <p className="admin-status">{status}</p>}

        <section className="settings-card settings-profile-card">
          <div className="settings-avatar">
            {photoURL ? (
              <img
                src={photoURL}
                alt={profile?.displayName || t("settings.photo.alt")}
                referrerPolicy="no-referrer"
              />
            ) : (
              <UserRound aria-hidden="true" />
            )}
          </div>
          <div>
            <p className="eyebrow">{t("settings.photo.eyebrow")}</p>
            <h2>
              {profile?.displayName || user?.email || t("settings.photo.fallbackName")}
            </h2>
            <p className="copy">{t("settings.photo.copy")}</p>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void uploadPhoto(file);
            }}
          />
          <button
            className="post-button"
            type="button"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
          >
            <Camera aria-hidden="true" />
            {isUploading ? t("settings.photo.uploading") : t("settings.photo.upload")}
          </button>
        </section>

        <section className="settings-grid">
          <form
            className="settings-card"
            onSubmit={(event) => {
              event.preventDefault();
              void changePassword();
            }}
          >
            <KeyRound aria-hidden="true" />
            <div>
              <p className="eyebrow">{t("settings.security.eyebrow")}</p>
              <h2>{t("settings.security.title")}</h2>
              <p className="copy">{t("settings.security.copy")}</p>
            </div>
            <input
              className="studio-field"
              type="password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              placeholder={t("settings.security.currentPassword")}
              disabled={!hasPasswordProvider}
            />
            <input
              className="studio-field"
              type="password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              placeholder={t("settings.security.newPassword")}
              disabled={!hasPasswordProvider}
            />
            <button
              className="outline-pill"
              type="submit"
              disabled={isChangingPassword || !hasPasswordProvider}
            >
              <ShieldCheck aria-hidden="true" />
              {isChangingPassword
                ? t("settings.security.submitting")
                : t("settings.security.submit")}
            </button>
          </form>

          <section className="settings-card danger-settings-card">
            <Trash2 aria-hidden="true" />
            <div>
              <p className="eyebrow">{t("settings.danger.eyebrow")}</p>
              <h2>{t("settings.danger.title")}</h2>
              <p className="copy">{t("settings.danger.copy")}</p>
            </div>
            {hasPasswordProvider && (
              <input
                className="studio-field"
                type="password"
                value={deletePassword}
                onChange={(event) => setDeletePassword(event.target.value)}
                placeholder={t("settings.danger.password")}
              />
            )}
            <button
              className="danger-action"
              type="button"
              disabled={isDeleting || (hasPasswordProvider && !deletePassword)}
              onClick={() => void deleteAccount()}
            >
              <Trash2 aria-hidden="true" />
              {isDeleting
                ? t("settings.danger.submitting")
                : t("settings.danger.submit")}
            </button>
          </section>
        </section>
      </section>
    </SocialLayout>
  );
}
