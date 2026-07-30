import type { ChatMessage } from "./types";

const testTwoNames = new Set([
  "test",
  "test1",
  "test2",
  "e",
  "a",
  "d",
  "c",
  "q",
  "q",
  "q",
]);

export const questions = [
  {
    question: "Alevilerde Dede kimdir ?",
    options: [
      "Alevilerde Cem ibadetini dede yönetir. Yani din adamına dede denir. Dedelerin soyunun Hz. Muhammed’e dayandığına inanılır.",
      "Alevilerde Cem ibadetini dede yönetir. Yani din adamına dede denir. Dedelerin soyunun Hz. Ali'e dayandığına inanılır.",
      "Kurucu üye",
    ],
    answer:
      "Alevilerde Cem ibadetini dede yönetir. Yani din adamına dede denir. Dedelerin soyunun Hz. Ali'e dayandığına inanılır.",
  },
  {
    question: "Cem erkani gelenekte hangi mekanda yurutulur?",
    options: ["Cemevi", "Kervansaray", "Medrese"],
    answer: "Cemevi",
  },
  {
    question: "Alevi-Bektasi yolunda paylasmayi anlatan sofra kulturune ne denir?",
    options: ["Lokma", "Muhur", "Ferman"],
    answer: "Lokma",
  },
  {
    question: "Muharrem  orucu kac gundur",
    options: ["12", "11", "14"],
    answer: "12",
  },
  {
    question: "Muharrem ayinda tutulan ibadet hangi duyguyla anilir?",
    options: ["Yas ve dayanisma", "Zafer kutlamasi", "Ticaret bayrami"],
    answer: "Yas ve dayanisma",
  },
  {
    question: "Evimde 12 imam tablosu(resmi) var mı ?",
    options: ["Yok", "Var", "Bilmiyorum"],
    answer: "Var",
  },
  {
    question: "Yakınlaştıgın kişiye alevimisin diye sordun mu?",
    options: ["Evet", "Hayır", "Bilmiyorum"],
    answer: "Evet",
  },
  {
    question:
      "Çekirdek/Geniş ailende Alevi türküleri ile büyüdüm (kıvırcık ali,Güler duman,grup abdal,enginn nursani vs.)",
    options: ["Hayır", "Hayır", "Evet"],
    answer: "Evet",
  },
  {
    question:
      "Aşure gününde karşı komşuna aşure götürürken yüzüne karşı alevilerin yemeği yenilmez dedimi (yobaz oç komşu)",
    options: ["Hayır", "Evet", "Yobaz"],
    answer: "Evet",
  },
  {
    question:
      "Küçüken ailen kıvırcık ali/güler duman tarzı türküler açtıgında baba/anne bune diyip yaş geçtikçe kendi isteğinle dinledin mi ?",
    options: ["Hayır", "Evet", "Yobaz"],
    answer: "Evet",
  },
];

export const MIN_MATCH_LOADING_MS = 1100;
export const STORAGE_KEY = "meydan.session";
export const LEGACY_STORAGE_KEY = "ehlidate.session";
export const MAINTENANCE_MODE = false;

const normalizeName = (value: string) =>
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

const compactName = (value: string) => normalizeName(value).replaceAll(" ", "");

export const isReservedAtaName = (value: string) => compactName(value) === "ata";

export const istestTwoName = (value: string) => {
  const normalized = normalizeName(value);
  return testTwoNames.has(normalized) || testTwoNames.has(compactName(value));
};

const blockedNameParts = [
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

const protectedNameParts = ["ata", "testTwo"];

export const getNameValidationError = (value: string) => {
  const compact = compactName(value);
  if (!compact) return "Once ismini yazalim.";

  if (blockedNameParts.some((part) => compact.includes(part))) {
    return "Bu isim kullanilamaz. Lutfen temiz bir isim sec.";
  }

  if (protectedNameParts.some((part) => compact.includes(part))) {
    if (isReservedAtaName(value) || istestTwoName(value)) return "";
    return "Ata ve testTwo isimleri sadece ozel kullanim icin ayrildi.";
  }

  return "";
};

export const localMessage = (text: string, name = "Sistem"): ChatMessage => ({
  id: crypto.randomUUID(),
  from: "system",
  name,
  text,
  sentAt: new Date().toISOString(),
});
