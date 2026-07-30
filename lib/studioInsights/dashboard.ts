import {
  buildActionCards,
  clamp,
  cleanStrategyText,
  formatNumber,
  kpiBadge,
  kpiTone,
  percentOf,
  splitStrategySections,
  summarizeSection,
} from "./helpers";
import type {
  StudioStrategyDashboard,
  StudioStrategyKpi,
  StudioStrategyRawData,
  StudioStrategySignal,
} from "./types";

export function buildStudioStrategyDashboard(
  markdown: string,
  data: StudioStrategyRawData,
): StudioStrategyDashboard {
  const averageViewers = Math.max(0, Math.round(data.averageViewers ?? 0));
  const peakViewers = Math.max(0, Math.round(data.peakViewers ?? 0));
  const followersGained = Math.max(0, Math.round(data.followersGained ?? 0));
  const subscribersGained = Math.max(0, Math.round(data.subscribersGained ?? 0));
  const gifts = Math.max(0, Math.round(data.gifts ?? 0));
  const platformRevenueTotal = Math.max(
    0,
    Math.round(data.platformRevenueTotal ?? data.giftValue ?? 0),
  );
  const platformRevenueLabel = data.platformRevenueLabel || "Platform gelir değeri";
  const platformGiftLabel = data.platformGiftLabel || "Platform hediyesi";
  const totalFollowers = Math.max(0, Math.round(data.totalFollowers ?? 0));
  const totalSubscribers = Math.max(0, Math.round(data.totalSubscribers ?? 0));
  const liveViewers = Math.max(0, Math.round(data.liveViewers ?? 0));
  const chatMessages = Math.max(0, Math.round(data.chatMessages ?? 0));
  const commands = Math.max(0, Math.round(data.commands ?? 0));
  const capturedLinks = Math.max(0, Math.round(data.capturedLinks ?? 0));
  const pendingLinks = Math.max(0, Math.round(data.pendingLinks ?? 0));
  const approvedLinks = Math.max(0, Math.round(data.approvedLinks ?? 0));
  const hiddenLinks = Math.max(0, Math.round(data.hiddenLinks ?? 0));
  const uniqueChatters = Math.max(0, Math.round(data.uniqueChatters ?? 0));
  const durationHours = Math.max(0, Number(data.durationHours ?? 0));
  const messagesPerMinute = Math.max(0, Number(data.messagesPerMinute ?? 0));
  const retentionRate = Math.max(0, Number(data.retentionRate ?? 0));
  const conversionRate = Math.max(0, Number(data.conversionRate ?? 0));
  const ratio =
    averageViewers > 0 && peakViewers > 0 ? peakViewers / averageViewers : 0;
  const sections = splitStrategySections(markdown);
  const topTerms = (data.topTerms ?? [])
    .map(cleanStrategyText)
    .filter(Boolean)
    .slice(0, 5);
  const snapshot = (data.peakChatSnapshot ?? [])
    .map(cleanStrategyText)
    .filter(Boolean)
    .slice(0, 2);
  const hasViewerSignal = averageViewers > 0 || peakViewers > 0;
  const hasChatSignal =
    messagesPerMinute > 0 || topTerms.length > 0 || snapshot.length > 0;

  const ratioBadge: StudioStrategyKpi["badge"] = !ratio
    ? "Veri yok"
    : ratio >= 1.6
      ? "Sıçrama"
      : ratio >= 1.15
        ? "Normal"
        : "Düşük";
  const chatBadge = kpiBadge(messagesPerMinute, 1, 4);
  const monetizationTotal = platformRevenueTotal + gifts + subscribersGained;
  const daily = (data.daily ?? []).slice(-7);
  const bestDailyValue = Math.max(
    1,
    ...daily.map((item) =>
      Math.max(
        Number(item.chatMessages ?? 0),
        Number(item.peakViewers ?? 0),
        Number(item.newFollowers ?? 0) + Number(item.newSubscribers ?? 0),
      ),
    ),
  );
  const dataCoverageScore = [
    peakViewers > 0 || liveViewers > 0,
    chatMessages > 0,
    uniqueChatters > 0,
    followersGained > 0 || totalFollowers > 0,
    subscribersGained > 0 || totalSubscribers > 0,
    capturedLinks > 0 || approvedLinks > 0 || pendingLinks > 0,
    monetizationTotal > 0,
    daily.some((item) => item.chatMessages > 0 || item.peakViewers > 0),
  ].filter(Boolean).length;
  const performanceScore = clamp(
    Math.round(
      dataCoverageScore * 8 +
        Math.min(18, messagesPerMinute * 4) +
        Math.min(14, ratio * 6) +
        Math.min(12, followersGained * 2 + subscribersGained * 3) +
        Math.min(10, commands + capturedLinks) +
        Math.min(10, platformRevenueTotal / 10 + gifts + subscribersGained * 2),
    ),
    0,
    100,
  );
  const usedSignals = [
    peakViewers || liveViewers ? "İzleyici verisi" : "",
    chatMessages ? "Chat akışı" : "",
    uniqueChatters ? "Tekil chatter" : "",
    capturedLinks || pendingLinks || approvedLinks ? "Link moderasyonu" : "",
    followersGained || subscribersGained || totalFollowers || totalSubscribers
      ? "Büyüme verisi"
      : "",
    gifts ? "Hediye sinyali" : "",
    monetizationTotal ? "Platform gelir sinyali" : "",
    daily.length ? "Günlük trend" : "",
  ].filter(Boolean);

  const metrics: StudioStrategyKpi[] = [
    {
      id: "average-viewers",
      label: "Ortalama izleyici",
      value: formatNumber(averageViewers),
      detail: "AV",
      badge: kpiBadge(averageViewers, 5, 50),
      tone: kpiTone(kpiBadge(averageViewers, 5, 50)),
    },
    {
      id: "peak-viewers",
      label: "Zirve izleyici",
      value: formatNumber(peakViewers),
      detail: "PV",
      badge: kpiBadge(peakViewers, 5, 75),
      tone: kpiTone(kpiBadge(peakViewers, 5, 75)),
    },
    {
      id: "pv-av-ratio",
      label: "PV/AV oranı",
      value: ratio ? `${formatNumber(ratio)}x` : "0x",
      detail: "Sıçrama sinyali",
      badge: ratioBadge,
      tone: kpiTone(ratioBadge),
    },
    {
      id: "messages-per-minute",
      label: "Dakika başı chat",
      value: formatNumber(messagesPerMinute),
      detail: "Mesaj/dk",
      badge: chatBadge,
      tone: kpiTone(chatBadge),
    },
    {
      id: "retention-rate",
      label: "Tutma oranı",
      value: retentionRate ? `${formatNumber(retentionRate)}%` : "0%",
      detail: "AV / PV",
      badge: kpiBadge(retentionRate, 25, 55),
      tone: kpiTone(kpiBadge(retentionRate, 25, 55)),
    },
    {
      id: "conversion-rate",
      label: "Dönüşüm",
      value: conversionRate ? `${formatNumber(conversionRate)}%` : "0%",
      detail: "Takip/abone/hediye / chat",
      badge: kpiBadge(conversionRate, 1, 5),
      tone: kpiTone(kpiBadge(conversionRate, 1, 5)),
    },
    {
      id: "followers-gained",
      label: "Büyüme",
      value: formatNumber(followersGained + subscribersGained),
      detail: `${formatNumber(followersGained)} takipçi / ${formatNumber(subscribersGained)} abone`,
      badge: kpiBadge(followersGained, 1, 10),
      tone: kpiTone(kpiBadge(followersGained, 1, 10)),
    },
    {
      id: "stream-duration",
      label: "Yayın süresi",
      value: durationHours > 0 ? `${formatNumber(durationHours)} sa` : "0 sa",
      detail: "Ölçülen süre",
      badge: kpiBadge(durationHours, 0.5, 3),
      tone: kpiTone(kpiBadge(durationHours, 0.5, 3)),
    },
    {
      id: "moderation",
      label: "Link işleme",
      value: formatNumber(capturedLinks || approvedLinks + pendingLinks + hiddenLinks),
      detail: `${formatNumber(pendingLinks)} bekleyen / ${formatNumber(approvedLinks)} onaylı`,
      badge:
        pendingLinks >= 5
          ? "Düşük"
          : capturedLinks || approvedLinks
            ? "Normal"
            : "Veri yok",
      tone:
        pendingLinks >= 5
          ? "warning"
          : capturedLinks || approvedLinks
            ? "neutral"
            : "warning",
    },
    {
      id: "monetization",
      label: "Platform geliri",
      value: formatNumber(monetizationTotal),
      detail: `${formatNumber(subscribersGained)} abone / ${formatNumber(gifts)} ${platformGiftLabel} / ${formatNumber(platformRevenueTotal)} ${platformRevenueLabel}`,
      badge: kpiBadge(monetizationTotal, 1, 50),
      tone: kpiTone(kpiBadge(monetizationTotal, 1, 50)),
    },
  ];

  const engagementMax = Math.max(
    chatMessages,
    commands,
    capturedLinks,
    uniqueChatters,
    1,
  );
  const growthMax = Math.max(
    totalFollowers,
    totalSubscribers,
    followersGained,
    subscribersGained,
    gifts,
    1,
  );
  const charts: StudioStrategyDashboard["charts"] = {
    engagementMix: [
      {
        label: "Chat mesajı",
        value: percentOf(chatMessages, engagementMax),
        display: formatNumber(chatMessages),
        tone: chatMessages > 0 ? "positive" : "warning",
      },
      {
        label: "Komut",
        value: percentOf(commands, engagementMax),
        display: formatNumber(commands),
        tone: commands > 0 ? "neutral" : "warning",
      },
      {
        label: "Yakalanan link",
        value: percentOf(capturedLinks, engagementMax),
        display: formatNumber(capturedLinks),
        tone: capturedLinks > 0 ? "neutral" : "warning",
      },
      {
        label: "Tekil chatter",
        value: percentOf(uniqueChatters, engagementMax),
        display: formatNumber(uniqueChatters),
        tone: uniqueChatters > 0 ? "positive" : "warning",
      },
    ],
    growthFunnel: [
      {
        label: "Toplam takipçi",
        value: percentOf(totalFollowers, growthMax),
        display: totalFollowers ? formatNumber(totalFollowers) : "API yok",
        tone: totalFollowers > 0 ? "positive" : "warning",
      },
      {
        label: "Toplam abone",
        value: percentOf(totalSubscribers, growthMax),
        display: totalSubscribers
          ? formatNumber(totalSubscribers)
          : formatNumber(subscribersGained),
        tone: totalSubscribers + subscribersGained > 0 ? "positive" : "warning",
      },
      {
        label: "Yeni takipçi",
        value: percentOf(followersGained, growthMax),
        display: formatNumber(followersGained),
        tone: followersGained > 0 ? "positive" : "neutral",
      },
      {
        label: "Hediye",
        value: percentOf(gifts, growthMax),
        display: formatNumber(gifts),
        tone: gifts > 0 ? "positive" : "neutral",
      },
    ],
    dailyTrend: daily.map((item) => {
      const value = Math.max(
        Number(item.chatMessages ?? 0),
        Number(item.peakViewers ?? 0),
        Number(item.newFollowers ?? 0) + Number(item.newSubscribers ?? 0),
      );
      return {
        label: item.date.slice(5),
        value: percentOf(value, bestDailyValue),
        display: `${formatNumber(Number(item.chatMessages ?? 0))} chat / ${formatNumber(Number(item.peakViewers ?? 0))} PV`,
        tone: value > 0 ? "positive" : "warning",
      };
    }),
  };

  const risks: StudioStrategyDashboard["risks"] = [];
  if (pendingLinks >= 3) {
    risks.push({
      title: "Link kuyruğu birikiyor",
      detail: `${formatNumber(pendingLinks)} link beklemede. Moderasyon gecikirse izleyici güveni düşer.`,
      tone: "warning",
    });
  }
  if (!chatMessages) {
    risks.push({
      title: "Chat verisi düşük",
      detail:
        "AI chat kalitesini güçlü yorumlayamıyor. Sohbet tetikleyicisi veya komut kullan.",
      tone: "warning",
    });
  }
  if (!peakViewers && !liveViewers) {
    risks.push({
      title: "İzleyici kırılımı eksik",
      detail: "PV/AV analizi için canlı snapshot veya platform API verisi gerekiyor.",
      tone: "warning",
    });
  }
  if (messagesPerMinute >= 4) {
    risks.push({
      title: "Chat fırsatı yüksek",
      detail: "Tempo iyi. Bu anlarda çekiliş, klip komutu veya abone hedefi göster.",
      tone: "positive",
    });
  }
  if (monetizationTotal > 0) {
    risks.push({
      title: "Platform gelir sinyali var",
      detail: `${formatNumber(subscribersGained)} abone, ${formatNumber(gifts)} ${platformGiftLabel} ve ${formatNumber(platformRevenueTotal)} ${platformRevenueLabel} içerik değerinin arttığını gösteriyor.`,
      tone: "positive",
    });
  }

  const signalMap = new Map<string, StudioStrategySignal>();
  const addSignal = (signal: StudioStrategySignal) => signalMap.set(signal.id, signal);
  if (!hasViewerSignal)
    addSignal({
      id: "viewer-empty",
      label: "İzleyici kırılımı bekleniyor",
      tone: "warning",
    });
  if (!hasChatSignal)
    addSignal({ id: "chat-empty", label: "Chat örneği bekleniyor", tone: "warning" });
  if (ratio >= 1.6)
    addSignal({ id: "spike", label: "Zirve sıçraması", tone: "positive" });
  if (messagesPerMinute >= 4)
    addSignal({ id: "chat-high", label: "Chat temposu yüksek", tone: "positive" });
  if (messagesPerMinute > 0 && messagesPerMinute < 1)
    addSignal({ id: "chat-low", label: "Chat katılımı düşük", tone: "warning" });
  if (topTerms.some((term) => /lag|dondu|ses|delay|bug|çök|cok/i.test(term)))
    addSignal({ id: "tech-risk", label: "Teknik risk", tone: "warning" });
  if (
    topTerms.some((term) => /çekiliş|cekilis|giveaway|drop|kod|ödül|odul/i.test(term))
  )
    addSignal({ id: "activation", label: "Katılım tetikleyicisi", tone: "positive" });
  if (topTerms.some((term) => /raid|host|baskın/i.test(term)))
    addSignal({ id: "raid", label: "Dış trafik olasılığı", tone: "positive" });
  if (topTerms.length > 0)
    addSignal({
      id: "keywords",
      label: `Anahtar kelime: ${topTerms.slice(0, 3).join(", ")}`,
      tone: "neutral",
    });
  const signals = [...signalMap.values()].slice(0, 6);

  const peakFallback = hasViewerSignal
    ? "Zirve davranışı ölçülüyor. PV/AV farkı büyüdükçe bu alan olası raid, drop, çekiliş veya oyun içi moment nedenini daha net ayırır."
    : "Zirve analizi için henüz yeterli izleyici kırılımı yok. Canlı yayın sırasında PV/AV farkı oluştuğunda bu alan otomatik dolar.";
  const chatFallback = hasChatSignal
    ? "Chat sinyalleri akışa girdi. Mesaj yoğunluğu, tekrar eden kelimeler ve snapshot örnekleri üzerinden ruh hali ayrıştırılıyor."
    : "Chat yoğunluğu henüz ölçüm eşiğinin altında. Mesaj akışı başladığında duygu, hype ve risk etiketleri otomatik dolar.";

  const peakEvidence = [
    ratio ? `PV/AV oranı ${formatNumber(ratio)}x` : "PV/AV oranı için ölçüm bekleniyor",
    topTerms.length
      ? `Kelime sinyalleri: ${topTerms.slice(0, 3).join(", ")}`
      : "Belirgin kelime sinyali henüz oluşmadı",
    snapshot.length
      ? `Snapshot: ${snapshot.join(" / ")}`
      : "Zirve anı chat snapshot'ı bekleniyor",
  ];

  const chatEvidence = [
    `Dakika başına ${formatNumber(messagesPerMinute)} mesaj`,
    topTerms.length
      ? `Tekrar eden ifadeler: ${topTerms.slice(0, 3).join(", ")}`
      : "Tekrar eden ifade eşiği henüz aşılmadı",
    snapshot.length ? `Son örnek: ${snapshot[0]}` : "Canlı mesaj örneği bekleniyor",
  ];

  return {
    overview: {
      score: performanceScore,
      verdict:
        performanceScore >= 75
          ? "Güçlü yayın ivmesi"
          : performanceScore >= 45
            ? "Gelişen yayın sinyali"
            : "Veri ve etkileşim eşiği düşük",
      dataCoverage: `${dataCoverageScore}/8 veri seti işlendi`,
      usedSignals: usedSignals.length ? usedSignals : ["Veri bekleniyor"],
    },
    metrics,
    signals,
    charts,
    risks: risks.slice(0, 5),
    peak: {
      summary: summarizeSection(
        hasViewerSignal || hasChatSignal ? sections.peak : "",
        peakFallback,
      ),
      evidence: peakEvidence,
      confidence:
        ratio >= 1.6 && hasChatSignal
          ? "Yüksek"
          : hasViewerSignal || hasChatSignal
            ? "Orta"
            : "Veri bekleniyor",
      tone: ratio >= 1.6 ? "positive" : hasViewerSignal ? "neutral" : "warning",
    },
    chat: {
      summary: summarizeSection(hasChatSignal ? sections.chat : "", chatFallback),
      intensity:
        messagesPerMinute >= 4
          ? "Yüksek tempo"
          : messagesPerMinute >= 1
            ? "Orta tempo"
            : "Düşük tempo",
      mood: topTerms.some((term) => /lag|dondu|ses|delay|bug/i.test(term))
        ? "Teknik hassasiyet"
        : topTerms.some((term) => /gg|wow|hype|oha|efsane|clutch/i.test(term))
          ? "Pozitif hype"
          : topTerms.some((term) => /çekiliş|cekilis|giveaway|drop|kod/i.test(term))
            ? "Aksiyon odaklı"
            : "Nötr / ölçüm bekliyor",
      evidence: chatEvidence,
      tone:
        messagesPerMinute >= 4
          ? "positive"
          : messagesPerMinute > 0
            ? "neutral"
            : "warning",
    },
    actions: buildActionCards(sections.actions, data),
  };
}
