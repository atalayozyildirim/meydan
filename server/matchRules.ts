export const ATA_ACCESS_CODE = process.env.ATA_ACCESS_CODE?.trim();

export const cisemNames = new Set([
  "cisem",
  "zeynep cisem",
  "zeynepcisem",
  "Cisem",
  "çisem",
  "Çisem",
  "Zeynep Çisem",
  "zeynep çisem",
  "Zeynep çisem",
  "zeynep Çisem",
  "Zeynep Doğan",
]);

export const normalizeName = (value: string) =>
  value
    .trim()
    .toLocaleLowerCase("tr-TR")
    .replaceAll("ı", "i")
    .replaceAll("ç", "c")
    .replaceAll("ğ", "g")
    .replaceAll("ö", "o")
    .replaceAll("ş", "s")
    .replaceAll("ü", "u")
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ");

export const compactName = (value: string) => normalizeName(value).replaceAll(" ", "");
export const isCisem = (name: string) => {
  const normalized = normalizeName(name);
  return cisemNames.has(normalized) || cisemNames.has(compactName(name));
};
export const isReservedAtaName = (name: string) => compactName(name) === "ata";
export const isValidAtaCode = (value = "") => value.trim() === ATA_ACCESS_CODE;
export const blockedNameParts = [
  "amcik",
  "amk",
  "amq",
  "amini",
  "got",
  "ibne",
  "kahpe",
  "mal",
  "oc",
  "orospu",
  "pic",
  "sik",
  "sikis",
  "sokus",
  "yarak",
  "yarr",
];
export const protectedNameParts = ["ata", "cisem", "cissem"];

export function getNameValidationError(value: string) {
  const compact = compactName(value);
  if (!compact) return "Isim bos olamaz.";

  if (blockedNameParts.some((part) => compact.includes(part))) {
    return "Bu isim kullanilamaz. Lutfen temiz bir isim sec.";
  }

  if (protectedNameParts.some((part) => compact.includes(part))) {
    if (isReservedAtaName(value) || isCisem(value)) return "";
    return "Ata ve Cisem isimleri sadece ozel kullanim icin ayrildi.";
  }

  return "";
}
