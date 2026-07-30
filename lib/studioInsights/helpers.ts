import type {
  InsightInput,
  StudioInsight,
  StudioStrategyKpi,
  StudioStrategyRawData,
  StudioStrategySection,
  StudioStrategyTone,
} from "./types";

const POSITIVE_WORDS = [
  "harika",
  "güzel",
  "süper",
  "teşekkür",
  "love",
  "gg",
  "wow",
  "efsane",
  "selam",
];
const STOP_WORDS = new Set([
  "ama",
  "ben",
  "bir",
  "bu",
  "çok",
  "da",
  "de",
  "diye",
  "gibi",
  "ile",
  "için",
  "mi",
  "mı",
  "mu",
  "mü",
  "ne",
  "o",
  "şu",
  "ve",
  "ya",
  "yok",
]);

export function buildStudioInsights(input: InsightInput): StudioInsight[] {
  const insights: StudioInsight[] = [];
  const chatPerDay = Math.max(1, Math.round(input.chatMessages / 7));
  const positiveHits = input.recentMessages.filter((item) =>
    POSITIVE_WORDS.some((word) => (item.message ?? "").toLowerCase().includes(word)),
  ).length;
  const positiveRatio = positiveHits / Math.max(1, input.recentMessages.length);

  if (chatPerDay >= 8) {
    insights.push({
      id: "chat-peak",
      tone: "positive",
      title: "Sohbet hızı yükseliyor",
      detail: `Son 7 günde günlük ortalama ${chatPerDay} mesaj görülüyor. İzleyiciyi tutmak için mini hedef veya anket açabilirsin.`,
    });
  } else {
    insights.push({
      id: "chat-stable",
      tone: "neutral",
      title: "Sohbet sakin seyrediyor",
      detail:
        "Sohbet hızı düşük. Yayında soru-cevap veya !linkler hatırlatması etkileşimi artırabilir.",
    });
  }

  if (positiveRatio >= 0.3 || positiveHits >= 3) {
    insights.push({
      id: "sentiment",
      tone: "positive",
      title: "Topluluk morali iyi",
      detail:
        "Sohbet tonu olumlu. Abone veya hediye anlarında teşekkür overlay'i iyi çalışır.",
    });
  } else {
    insights.push({
      id: "sentiment-neutral",
      tone: "neutral",
      title: "Sohbet tonu nötr",
      detail:
        "Duygu analizi nötr. Link moderasyonunu hızlı tutmak spam algısını azaltır.",
    });
  }

  if (input.pendingLinks >= 3) {
    insights.push({
      id: "moderation",
      tone: "warning",
      title: "Link kuyruğu birikiyor",
      detail: `${input.pendingLinks} link onay bekliyor. 5+ bekleyen linkte izleyici güveni düşebilir.`,
    });
  }

  if ((input.newSubscribers ?? 0) >= 5) {
    insights.push({
      id: "subs-strong",
      tone: "positive",
      title: "Abone akışı güçlü",
      detail: `Son 7 günde ${input.newSubscribers} yeni abone. En iyi gününü sosyal medyada paylaşmayı düşün.`,
    });
  } else if ((input.streamsCount ?? 0) >= 3 && (input.newSubscribers ?? 0) === 0) {
    insights.push({
      id: "subs-missing",
      tone: "warning",
      title: "Yayın var, abone sinyali az",
      detail: `${input.streamsCount} yayın açılmış ama abone kaydı düşük. Yayın ortasında abone hatırlatması dene.`,
    });
  }

  if ((input.bestDaySubs ?? 0) >= 2) {
    insights.push({
      id: "best-day",
      tone: "positive",
      title: "En verimli günün belli",
      detail: `Bir günde ${input.bestDaySubs} abone gelmiş. O günkü saat ve içeriği tekrarlamak işe yarayabilir.`,
    });
  }

  if ((input.gifts ?? 0) >= 3) {
    insights.push({
      id: "gifts",
      tone: "positive",
      title: "Hediye etkileşimi var",
      detail: `${input.platformLabel ?? "Yayın"} tarafında ${input.gifts} hediye sinyali. Teşekkür anı eklemek bağlılığı artırır.`,
    });
  }

  if (input.engagementScore >= 70) {
    insights.push({
      id: "engagement-high",
      tone: "positive",
      title: "Yüksek engagement skoru",
      detail: `Skor ${input.engagementScore}/100. Bugün overlay hedeflerini bir kademe yükseltmeyi düşün.`,
    });
  } else if (input.engagementScore > 0 && input.engagementScore < 35) {
    insights.push({
      id: "engagement-low",
      tone: "warning",
      title: "Engagement düşük",
      detail: `Skor ${input.engagementScore}/100. Yayın süresini uzatmak yerine etkileşim odaklı segment dene.`,
    });
  }

  return insights.slice(0, 5);
}

export function normalizeTerm(value: string) {
  return value
    .toLocaleLowerCase("tr-TR")
    .replace(/^!+/, "")
    .replace(/[^\p{L}\p{N}_:-]/gu, "")
    .trim();
}

export function extractTopTerms(messages: Array<{ message?: string }>, limit = 3) {
  const counts = new Map<string, number>();
  for (const item of messages) {
    for (const token of (item.message ?? "").split(/\s+/)) {
      const term = normalizeTerm(token);
      if (!term || term.length < 2 || STOP_WORDS.has(term)) continue;
      counts.set(term, (counts.get(term) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((first, second) => second[1] - first[1])
    .slice(0, limit)
    .map(([term]) => term);
}

export function includesAny(values: string[], patterns: RegExp[]) {
  return values.some((value) => patterns.some((pattern) => pattern.test(value)));
}

export function formatNumber(value: number) {
  return new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 }).format(value);
}

export function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export function percentOf(value: number, max: number) {
  if (max <= 0) return 0;
  return Math.round((Math.max(0, value) / max) * 100);
}

export function cleanStrategyText(value: string) {
  return value
    .replace(/\uFFFD+/g, "")
    .replace(/��+/g, "")
    .replace(/\r/g, "")
    .replace(/[🔍💬🎯📈📊✨]/gu, "")
    .replace(/\*\*/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function stripMarkdownLine(value: string) {
  return cleanStrategyText(value)
    .replace(/^#{1,6}\s*/, "")
    .replace(/^[-*•]\s*/, "")
    .replace(/^\d+[.)]\s*/, "")
    .trim();
}

export function splitStrategySections(markdown: string) {
  const sections: Record<StudioStrategySection["id"], string[]> = {
    peak: [],
    chat: [],
    actions: [],
  };
  let current: StudioStrategySection["id"] | null = null;

  for (const rawLine of cleanStrategyText(markdown).split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;
    const normalized = stripMarkdownLine(line).toLocaleLowerCase("tr-TR");
    const looksLikeHeading =
      /^#{1,6}\s*/.test(line) ||
      /^\d+[.)]\s+/.test(normalized) ||
      (normalized.length < 96 &&
        /(zirve noktası|neden analizi|chat reaksiyon|sohbet reaksiyon|etkileşim kalitesi|aksiyon planı|özelleştirilmiş aksiyon)/i.test(
          normalized,
        ));
    if (looksLikeHeading && normalized.includes("zirve")) {
      current = "peak";
      continue;
    }
    if (
      looksLikeHeading &&
      (normalized.includes("chat") ||
        normalized.includes("sohbet") ||
        normalized.includes("etkileşim"))
    ) {
      current = "chat";
      continue;
    }
    if (
      looksLikeHeading &&
      (normalized.includes("aksiyon") ||
        normalized.includes("plan") ||
        normalized.includes("taktik") ||
        normalized.includes("öneri"))
    ) {
      current = "actions";
      continue;
    }
    if (current) sections[current].push(line);
  }

  return {
    peak: sections.peak.join("\n").trim(),
    chat: sections.chat.join("\n").trim(),
    actions: sections.actions.join("\n").trim(),
  };
}

export function summarizeSection(value: string, fallback: string, maxLength = 360) {
  const cleaned = cleanStrategyText(value)
    .split("\n")
    .map(stripMarkdownLine)
    .filter(Boolean)
    .filter((line) => !/^[-*•]/.test(line))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  const weakSummary =
    /^(veri yok|yok|snapshot yok|belirgin sinyal yok)$/i.test(cleaned) ||
    (cleaned.length < 40 && /veri yok|snapshot yok|sinyal yok/i.test(cleaned));
  const summary = weakSummary ? fallback : cleaned || fallback;
  if (summary.length <= maxLength) return summary;
  return `${summary.slice(0, maxLength - 1).trim()}…`;
}

export function extractActionLines(value: string) {
  return cleanStrategyText(value)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .filter((line) => /^[-*•]|\d+[.)]\s+/.test(line))
    .map(stripMarkdownLine)
    .filter(Boolean);
}

export function kpiBadge(
  value: number,
  normalAt: number,
  highAt: number,
): StudioStrategyKpi["badge"] {
  if (value <= 0) return "Veri yok";
  if (value >= highAt) return "Yüksek";
  if (value >= normalAt) return "Normal";
  return "Düşük";
}

export function kpiTone(badge: StudioStrategyKpi["badge"]): StudioStrategyTone {
  if (badge === "Yüksek" || badge === "Sıçrama") return "positive";
  if (badge === "Düşük" || badge === "Veri yok") return "warning";
  return "neutral";
}

export function buildFallbackActionCards(data: StudioStrategyRawData) {
  const averageViewers = Math.max(0, data.averageViewers ?? 0);
  const peakViewers = Math.max(0, data.peakViewers ?? 0);
  const messagesPerMinute = Math.max(0, data.messagesPerMinute ?? 0);
  const pendingLinks = Math.max(0, data.pendingLinks ?? 0);
  const capturedLinks = Math.max(0, data.capturedLinks ?? 0);
  const commands = Math.max(0, data.commands ?? 0);
  const uniqueChatters = Math.max(0, data.uniqueChatters ?? 0);
  const subscribersGained = Math.max(0, data.subscribersGained ?? 0);
  const gifts = Math.max(0, data.gifts ?? 0);
  const platformGiftLabel = data.platformGiftLabel || "platform hediyesi";
  const platformRevenueLabel = data.platformRevenueLabel || "platform gelir değeri";
  const monetization = Math.max(
    0,
    data.platformRevenueTotal ?? 0,
    data.giftValue ?? 0,
  );
  const topTerm = data.topTerms?.[0];
  const ratio = averageViewers > 0 ? peakViewers / averageViewers : 0;
  const primaryAction =
    pendingLinks >= 3
      ? {
          title: "Link kuyruğunu yayında temizle",
          when: "Linkler sekmesinde bekleyen sayı 3'e ulaştığında",
          impact: `${pendingLinks} bekleyen link izleyici akışını yavaşlatıyor; hızlı onay/gizle ritmi chat güvenini korur.`,
        }
      : ratio >= 1.6
        ? {
            title: "Zirve anını klip ve komuta bağla",
            when: "PV/AV sıçramasından sonraki ilk 2 dakikada",
            impact: `${formatNumber(ratio)}x sıçrama tekrar izlenebilir ana dönüştürülür; !klip veya sabit duyuru takip kararını hızlandırır.`,
          }
        : {
            title: "Açılışa ölçülebilir hedef koy",
            when: "Bir sonraki yayının ilk 15 dakikasında",
            impact:
              "İlk segmentte net hedef chat eşiğini yükseltir ve pasif izleyiciyi aksiyona çeker.",
          };
  const chatAction =
    messagesPerMinute >= 1
      ? {
          title: "Chat temposunu mikro aksiyona çevir",
          when: `${formatNumber(messagesPerMinute)} mesaj/dk üstünde tempo korunurken`,
          impact:
            commands > 0
              ? `${commands} komut sinyali var; !tahmin, !klip veya !cekilis çağrısını aynı anda görünür yap.`
              : "Tempo var ama komut izi zayıf; tek komutla chat enerjisini ölçülebilir etkileşime çevir.",
        }
      : {
          title: topTerm
            ? `"${topTerm}" kelimesiyle chat sorusu aç`
            : "Tek kelimelik chat sorusu aç",
          when: "Her sakin blokta 8-10 dakikada bir",
          impact:
            uniqueChatters > 0
              ? `${uniqueChatters} tekil chatter içinden sessiz kalanları düşük eforlu cevapla geri çağırır.`
              : "Sohbet verisi azsa cevap eşiğini düşürür ve AI için daha iyi örnek toplar.",
        };
  const growthAction =
    subscribersGained > 0 || gifts > 0 || monetization > 0
      ? {
          title: "Destek anını görünür teşekküre çevir",
          when: `Abone, ${platformGiftLabel} veya platform gelir sinyali geldiği anda`,
          impact: `${formatNumber(subscribersGained)} abone, ${formatNumber(gifts)} ${platformGiftLabel} ve ${formatNumber(monetization)} ${platformRevenueLabel} tekrar destek davranışını tetikler.`,
        }
      : {
          title:
            capturedLinks > 0
              ? "Linkleri içerik CTA'sına bağla"
              : "Zirve sonrası takip CTA'sı koy",
          when:
            capturedLinks > 0
              ? "Onaylı link açıldıktan hemen sonra"
              : "Pik anından sonraki 8-10 dakikada",
          impact:
            capturedLinks > 0
              ? `${capturedLinks} link yakalanmış; link ilgisini takip, Discord veya sonraki yayın hatırlatmasına taşı.`
              : "Yeni gelen izleyiciye bağlam verir ve yayından çıkmadan önce takip kararını hızlandırır.",
        };

  return [primaryAction, chatAction, growthAction];
}

export function readActionField(line: string, labels: string[]) {
  for (const label of labels) {
    const pattern = new RegExp(`${label}\\s*[:=]\\s*([^|]+)`, "i");
    const match = line.match(pattern);
    if (match?.[1]) return stripMarkdownLine(match[1]).trim();
  }
  return "";
}

export function parseActionLine(line: string) {
  const normalized = stripMarkdownLine(line)
    .replace(/\s+[|]\s+/g, " | ")
    .trim();
  const titleFromField = readActionField(normalized, ["başlık", "baslik", "title"]);
  const when = readActionField(normalized, ["ne zaman", "zaman", "when"]);
  const impact = readActionField(normalized, ["beklenen etki", "etki", "impact"]);
  if (titleFromField || when || impact) {
    const title =
      titleFromField ||
      normalized
        .split("|")[0]
        ?.replace(/^(başlık|baslik|title)\s*[:=]\s*/i, "")
        .trim() ||
      "";
    return { title, when, impact };
  }
  const parts = normalized
    .split("|")
    .map((item) => item.trim())
    .filter(Boolean);
  if (parts.length >= 3)
    return { title: parts[0], when: parts[1], impact: parts.slice(2).join(" | ") };
  const [title = "", ...rest] = normalized.split(/[:.!?]\s+/);
  return { title: title.trim(), when: "", impact: rest.join(". ").trim() };
}

export function buildActionCards(markdownSection: string, data: StudioStrategyRawData) {
  const fallback = buildFallbackActionCards(data);
  const lines = extractActionLines(markdownSection).slice(0, 3);
  if (lines.length === 0) return fallback;

  return fallback.map((item, index) => {
    const line = lines[index];
    if (!line) return item;
    const parsed = parseActionLine(line);
    const compactTitle = parsed.title
      .replace(/^bir sonraki yayında\s+/i, "")
      .replace(/^her\s+10\s+dakikada\s+bir\s+/i, "")
      .trim();
    return {
      title: compactTitle.length > 58 ? item.title : compactTitle || item.title,
      when: parsed.when || item.when,
      impact: parsed.impact || item.impact,
    };
  });
}
