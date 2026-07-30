const authErrorMessages = {
  tr: {
    "auth/email-already-in-use": "Bu email ile bir hesap zaten var.",
    "auth/invalid-email": "Email adresi gecersiz.",
    "auth/invalid-credential": "Email veya sifre hatali.",
    "auth/user-not-found": "Bu email ile kayitli hesap bulunamadi.",
    "auth/wrong-password": "Sifre hatali.",
    "auth/weak-password": "Sifre en az 6 karakter olmali.",
    "auth/popup-closed-by-user": "Giris penceresi kapatildi.",
    "auth/cancelled-popup-request": "Giris islemi iptal edildi.",
  },
  en: {
    "auth/email-already-in-use": "An account with this email already exists.",
    "auth/invalid-email": "The email address is invalid.",
    "auth/invalid-credential": "Email or password is incorrect.",
    "auth/user-not-found": "No account was found for this email.",
    "auth/wrong-password": "The password is incorrect.",
    "auth/weak-password": "Password must be at least 6 characters.",
    "auth/popup-closed-by-user": "The sign-in window was closed.",
    "auth/cancelled-popup-request": "The sign-in request was cancelled.",
  },
};

export function getAuthErrorMessage(error: unknown, locale: "tr" | "en" = "tr") {
  const code =
    typeof error === "object" && error && "code" in error
      ? String((error as { code?: unknown }).code)
      : "";
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "";
  const messages = authErrorMessages[locale] ?? authErrorMessages.en;
  return (
    messages[code as keyof typeof messages] ||
    message ||
    (locale === "tr" ? "Islem tamamlanamadi." : "The operation could not be completed.")
  );
}
