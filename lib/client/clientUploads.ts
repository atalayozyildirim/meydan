"use client";

import { getStoredAuthToken } from "../auth/localAuthClient";

export type UploadPurpose = "feed" | "profile" | "landing" | "community";
export type UploadResult = {
  url: string;
  storagePath?: string;
  provider: string;
};

export async function uploadImageAsset(
  file: File,
  purpose: UploadPurpose,
): Promise<UploadResult> {
  const uploadViaApi = async () => {
    const formData = new FormData();
    formData.append("image", file);
    formData.append("purpose", purpose);
    const token = getStoredAuthToken();
    const response = await fetch("/api/uploads", {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: formData,
    });
    const data = (await response.json().catch(() => null)) as {
      url?: string;
      error?: string;
      storagePath?: string;
      provider?: string;
    } | null;
    if (!response.ok || !data?.url) {
      throw new Error(data?.error ?? "Gorsel yuklenemedi.");
    }
    return {
      url: data.url,
      storagePath: data.storagePath,
      provider: data.provider ?? "local",
    };
  };

  return uploadViaApi();
}
