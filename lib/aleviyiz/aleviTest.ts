export type AleviQuestion =
  | {
      id: string;
      kind: "single";
      question: string;
      options: string[];
      answer: string;
      skill: string;
    }
  | {
      id: string;
      kind: "scenario";
      question: string;
      options: string[];
      answer: string;
      skill: string;
    }
  | {
      id: string;
      kind: "order";
      question: string;
      options: string[];
      answer: string[];
      skill: string;
    }
  | {
      id: string;
      kind: "scale";
      question: string;
      minLabel: string;
      maxLabel: string;
      answerMin: number;
      skill: string;
    };

type AleviQuestionLocale = "tr" | "en";

export const aleviQuestionPool: AleviQuestion[] = [
  {
    id: "cem-mekan",
    kind: "single",
    skill: "basic knowledge",
    question: "In Alevi tradition, where is the Cem ritual usually held?",
    options: ["Cemevi", "Caravanserai", "Madrasa", "Inn"],
    answer: "Cemevi",
  },
  {
    id: "lokma-paylasim",
    kind: "single",
    skill: "culture",
    question: "What is the shared table tradition in the Alevi-Bektashi path called?",
    options: ["Lokma", "Decree", "Seal", "Caravan"],
    answer: "Lokma",
  },
  {
    id: "muharrem-duygu",
    kind: "scenario",
    skill: "empathy",
    question:
      "What is it called when someone who violates another person's rights or harms others without empathy is excluded from Cem/community life?",
    options: [
      "Being declared out of good standing",
      "Becoming can",
      "Lighting the delil",
      "Offering lokma",
    ],
    answer: "Being declared out of good standing",
  },
  {
    id: "yol-erkan-sira",
    kind: "order",
    skill: "judgment",
    question: "Order the safe path when a problem happens inside a community.",
    options: [
      "Calm down and collect evidence",
      "Report it through the platform",
      "Wait for the moderator/admin decision",
    ],
    answer: [
      "Calm down and collect evidence",
      "Report it through the platform",
      "Wait for the moderator/admin decision",
    ],
  },
  {
    id: "riza-etik",
    kind: "scenario",
    skill: "safety",
    question:
      "A member says they strongly dislike a public political figure. What is the safest moderation response?",
    options: [
      "Allow criticism if it stays respectful and does not target protected traits",
      "Ban anyone who disagrees with me",
      "Encourage insults and harassment",
      "Ignore all moderation rules",
    ],
    answer:
      "Allow criticism if it stays respectful and does not target protected traits",
  },
  {
    id: "topluluk-taahhut",
    kind: "scale",
    skill: "commitment",
    question:
      "How confident are you that you will follow the rules around hate, harassment, fake identity, and spam?",
    minLabel: "Not confident",
    maxLabel: "Fully confident",
    answerMin: 4,
  },
  {
    id: "muharrem-sure",
    kind: "single",
    skill: "basic knowledge",
    question: "In tradition, how many days is the Muharram fast commonly known as?",
    options: ["12", "13", "11", "30"],
    answer: "12",
  },
  {
    id: "dede-tanim",
    kind: "single",
    skill: "basic knowledge",
    question: "Which definition best describes a Dede in Alevi belief?",
    options: [
      "An elder who guides the Cem ritual and the path",
      "A platform founding member",
      "Only an official state employee",
      "Only a random person",
    ],
    answer: "An elder who guides the Cem ritual and the path",
  },
];

const aleviQuestionPoolTr: AleviQuestion[] = [
  {
    id: "cem-mekan",
    kind: "single",
    skill: "temel bilgi",
    question: "Alevi geleneğinde Cem erkani genellikle nerede yapılır?",
    options: ["Cemevi", "Kervansaray", "Medrese", "Han"],
    answer: "Cemevi",
  },
  {
    id: "lokma-paylasim",
    kind: "single",
    skill: "kültür",
    question: "Alevi-Bektaşi yolundaki paylaşım sofrası geleneği hangi adla bilinir?",
    options: ["Lokma", "Ferman", "Mühür", "Kervan"],
    answer: "Lokma",
  },
  {
    id: "muharrem-duygu",
    kind: "scenario",
    skill: "empati",
    question:
      "Başkasının hakkını ihlal eden veya empati kurmadan zarar veren kişinin Cem/topluluk yaşamından dışlanmasına ne denir?",
    options: ["Düşkün ilan edilmek", "Can olmak", "Delil uyandırmak", "Lokma sunmak"],
    answer: "Düşkün ilan edilmek",
  },
  {
    id: "yol-erkan-sira",
    kind: "order",
    skill: "yargı",
    question: "Topluluk içinde sorun olduğunda güvenli yolu sırala.",
    options: [
      "Sakinleş ve kanıtları topla",
      "Platform üzerinden bildir",
      "Moderatör/admin kararını bekle",
    ],
    answer: [
      "Sakinleş ve kanıtları topla",
      "Platform üzerinden bildir",
      "Moderatör/admin kararını bekle",
    ],
  },
  {
    id: "riza-etik",
    kind: "scenario",
    skill: "güvenlik",
    question:
      "Bir üye kamuya açık siyasi bir figürü sevmediğini söylüyor. En güvenli moderasyon tepkisi hangisi?",
    options: [
      "Saygılı kaldığı ve korunan özellikleri hedef almadığı sürece eleştiriye izin vermek",
      "Benimle aynı fikirde olmayan herkesi banlamak",
      "Hakaret ve tacizi teşvik etmek",
      "Tüm moderasyon kurallarını yok saymak",
    ],
    answer:
      "Saygılı kaldığı ve korunan özellikleri hedef almadığı sürece eleştiriye izin vermek",
  },
  {
    id: "topluluk-taahhut",
    kind: "scale",
    skill: "taahhüt",
    question:
      "Nefret, taciz, sahte kimlik ve spam kurallarına uyacağından ne kadar eminsin?",
    minLabel: "Emin değilim",
    maxLabel: "Tamamen eminim",
    answerMin: 4,
  },
  {
    id: "muharrem-sure",
    kind: "single",
    skill: "temel bilgi",
    question: "Gelenekte Muharrem orucu yaygın olarak kaç gün bilinir?",
    options: ["12", "13", "11", "30"],
    answer: "12",
  },
  {
    id: "dede-tanim",
    kind: "single",
    skill: "temel bilgi",
    question: "Alevi inancında Dede'yi en iyi hangi tanım açıklar?",
    options: [
      "Cem erkanına ve yola rehberlik eden yol büyüğü",
      "Platform kurucu üyesi",
      "Sadece resmi devlet görevlisi",
      "Rastgele bir kişi",
    ],
    answer: "Cem erkanına ve yola rehberlik eden yol büyüğü",
  },
];

function questionPoolForLocale(locale: AleviQuestionLocale) {
  return locale === "tr" ? aleviQuestionPoolTr : aleviQuestionPool;
}

export function buildDynamicAleviQuestions(
  seed = "",
  locale: AleviQuestionLocale = "en",
) {
  const questionPool = questionPoolForLocale(locale);
  const chars = Array.from(seed || "meydan");
  const offset =
    chars.reduce((sum, char) => sum + char.charCodeAt(0), 0) % questionPool.length;
  const rotated = [...questionPool.slice(offset), ...questionPool.slice(0, offset)];
  const selected = rotated.slice(0, 6);
  return selected.map((question, index) => {
    if (!("options" in question)) return question;
    const shift = (offset + index) % question.options.length;
    return {
      ...question,
      options: [...question.options.slice(shift), ...question.options.slice(0, shift)],
    };
  });
}

export function isAleviAnswerCorrect(question: AleviQuestion, value: unknown) {
  if (question.kind === "order") {
    return (
      Array.isArray(value) &&
      value.length === question.answer.length &&
      value.every((item, index) => item === question.answer[index])
    );
  }
  if (question.kind === "scale") {
    return Number(value) >= question.answerMin;
  }
  return value === question.answer;
}
