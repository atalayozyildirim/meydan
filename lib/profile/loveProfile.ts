type LoveProfileInput = {
  displayName?: string | null;
  username?: string | null;
  creatorLinks?: {
    kickUsername?: string | null;
  } | null;
};

function normalizeLoveSignal(value?: string | null) {
  return (value ?? "")
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

export function isAtasLoveProfile(profile?: LoveProfileInput | null) {
  if (!profile) return false;
  const signals = [
    profile.displayName,
    profile.username,
    profile.creatorLinks?.kickUsername,
  ].map(normalizeLoveSignal);

  return signals.some((signal) => ["zeynepcisem", "cisem"].includes(signal));
}
