const API_ERROR_MESSAGES: Record<string, string> = {
  "Creator paneli icin MongoDB gerekli.":
    "Sunucu veritabanına şu an ulaşılamıyor. Birkaç dakika sonra yeniden dene.",
  "Kimlik onaylari icin MongoDB gerekli.":
    "Başvuru durumu şu an kontrol edilemiyor. Lütfen daha sonra tekrar dene.",
  "Kullanici id gerekli.": "Oturum bilgisi bulunamadı. Çıkış yapıp tekrar giriş yap.",
  "Linkler yuklenemedi.":
    "Yayın linkleri yüklenemedi. Sayfayı yenile veya biraz sonra tekrar dene.",
  "Link guncellenemedi.":
    "Bu link güncellenemedi. Yetkin olduğundan emin ol ve tekrar dene.",
  "Yayin verisi yuklenemedi.": "Yayın istatistikleri alınamadı. Yenile butonuna bas.",
  "Creator linkleri yüklenemedi.":
    "Sohbet linkleri listelenemedi. Bağlantını kontrol edip yenile.",
  "Profil servisi gecici olarak yavas. Tekrar deneniyor.":
    "Profil servisi geçici olarak yavaş. Biraz bekleyip tekrar dene.",
};

export function toStudioUserMessage(error: unknown, fallback: string) {
  if (error instanceof Error) {
    const mapped = API_ERROR_MESSAGES[error.message.trim()];
    if (mapped) return mapped;
    if (error.message.length > 0 && error.message.length < 180) return error.message;
  }
  return fallback;
}

export async function readApiError(response: Response, fallback: string) {
  const payload = (await response.json().catch(() => null)) as {
    error?: string;
  } | null;
  const raw = payload?.error ?? fallback;
  return API_ERROR_MESSAGES[raw] ?? raw ?? fallback;
}
