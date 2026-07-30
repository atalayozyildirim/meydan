import {
  buildFallbackActionCards,
  extractTopTerms,
  formatNumber,
  includesAny,
} from "./helpers";
import type { StudioStrategyRawData, StudioStrategySection } from "./types";

export function buildStudioStrategyReport(input: {
  streamerName?: string;
  platformLabel?: string;
  category?: string;
  durationHours?: number;
  averageViewers?: number;
  peakViewers?: number;
  followersGained?: number;
  subscribersGained?: number;
  gifts?: number;
  giftValue?: number;
  platformRevenueTotal?: number;
  platformRevenueLabel?: string;
  platformGiftLabel?: string;
  commands?: number;
  capturedLinks?: number;
  pendingLinks?: number;
  uniqueChatters?: number;
  messagesPerMinute?: number;
  retentionRate?: number;
  conversionRate?: number;
  recentMessages: Array<{ message?: string }>;
}): StudioStrategySection[] {
  const averageViewers = Math.max(0, Math.round(input.averageViewers ?? 0));
  const peakViewers = Math.max(0, Math.round(input.peakViewers ?? 0));
  const messagesPerMinute = Math.max(0, input.messagesPerMinute ?? 0);
  const topTerms = extractTopTerms(input.recentMessages);
  const snapshot = input.recentMessages
    .map((item) => item.message?.trim())
    .filter((message): message is string => Boolean(message))
    .slice(0, 2);
  const termText = topTerms.length
    ? topTerms.join(", ")
    : "belirgin anahtar kelime yok";
  const snapshotText = snapshot.length
    ? snapshot.map((message) => `"${message}"`).join(" / ")
    : "zirve anı snapshot yok";
  const peakRatio = averageViewers > 0 ? peakViewers / averageViewers : 0;
  const chatPerViewer = averageViewers > 0 ? messagesPerMinute / averageViewers : 0;

  const raidLike = includesAny(topTerms, [/raid|baskın|host/i]);
  const dropLike = includesAny(topTerms, [/drop|kod|key|ödül|odul/i]);
  const techIssue = includesAny(topTerms, [/lag|dondu|ses|delay|çök|coktu|bug/i]);
  const giveawayLike = includesAny(topTerms, [
    /çekiliş|cekilis|giveaway|katıldım|katildim/i,
  ]);
  const hypeLike = includesAny(topTerms, [/hype|gg|wow|clutch|efsane|oha|clip/i]);

  let peakCause =
    "Zirve sebebi için yeterli PV/AV sinyali yok; mevcut veri daha çok sohbet hareketi ve canlı bağlantı durumunu gösteriyor.";
  if (peakViewers > 0 && averageViewers > 0) {
    if (peakRatio >= 3) {
      peakCause = `PV, AV'nin yaklaşık ${formatNumber(peakRatio)} katına çıkmış; bu organik yükselişten çok anlık bir tetikleyiciye benziyor.`;
    } else if (peakRatio >= 1.6) {
      peakCause = `PV, AV'nin yaklaşık ${formatNumber(peakRatio)} katı; yayında fark edilir bir tempo kırılması veya dış trafik etkisi var.`;
    } else {
      peakCause = `PV ile AV arasındaki fark kontrollü; zirve muhtemelen yayın akışı içindeki doğal bir yoğunlaşma.`;
    }
  }

  let likelyMoment =
    "En mantıklı tahmin: izleyiciyi kısa süreli içeri çeken bir oyun içi an, sosyal paylaşım veya chat tetikleyicisi.";
  if (raidLike)
    likelyMoment =
      "En güçlü olasılık raid/host etkisi; chat kelimeleri dışarıdan gelen kitle akışına benziyor.";
  else if (dropLike)
    likelyMoment =
      "En güçlü olasılık drop/kod/ödül beklentisi; zirve satın alma değil fırsat motivasyonuyla gelmiş olabilir.";
  else if (giveawayLike)
    likelyMoment =
      "En güçlü olasılık çekiliş tetiklemesi; chat katılımı izleyici sayısındaki sıçramayı destekliyor.";
  else if (techIssue)
    likelyMoment =
      "Zirve anında teknik problem konuşulmuş olabilir; sayı yükselse bile deneyim kalitesi risk altında.";
  else if (hypeLike)
    likelyMoment =
      "En güçlü olasılık büyük oyun içi an veya kliplik reaksiyon; chat tonu hype yönünde.";

  let chatQuality =
    "Chat verisi sınırlı; etkileşim kalitesi için daha fazla mesaj ve izleyici örneği gerekiyor.";
  if (messagesPerMinute > 0) {
    const density =
      averageViewers > 0
        ? `izleyici başına dakika yoğunluğu yaklaşık ${formatNumber(chatPerViewer)}`
        : "AV verisi olmadığı için izleyici başına oran net değil";
    if (messagesPerMinute >= 4) {
      chatQuality = `Dakika başına ${formatNumber(messagesPerMinute)} mesaj yüksek tempo demek; ${density}. Kitle sadece izlemiyor, yayının ritmine aktif tepki veriyor.`;
    } else if (messagesPerMinute >= 1) {
      chatQuality = `Dakika başına ${formatNumber(messagesPerMinute)} mesaj orta seviye etkileşim gösteriyor; ${density}. Doğru tetikleyiciyle chat rahatlıkla hızlanabilir.`;
    } else {
      chatQuality = `Dakika başına ${formatNumber(messagesPerMinute)} mesaj düşük tempo; ${density}. İzleyici varlığı chat katılımına tam dönüşmemiş.`;
    }
  }

  let mood =
    "Genel ruh hali nötr; daha belirgin emote/anahtar kelime paterni oluşmamış.";
  if (techIssue)
    mood =
      "Genel ruh hali teknik sorun odaklı; lag/ses/delay algısı retention'ı düşürebilir.";
  else if (giveawayLike || dropLike)
    mood = "Genel ruh hali fırsat ve katılım odaklı; kitle aksiyon almaya hazır.";
  else if (hypeLike)
    mood =
      "Genel ruh hali pozitif ve yüksek enerjili; klip/shorts çıkarma potansiyeli güçlü.";

  const actions = buildFallbackActionCards({
    ...input,
    topTerms,
    peakChatSnapshot: snapshot,
  }).map(
    (item) =>
      `Başlık: ${item.title} | Ne zaman: ${item.when} | Beklenen etki: ${item.impact}`,
  );

  return [
    {
      id: "peak",
      heading: "🔍 1. Zirve Noktası (Neden Analizi)",
      body: `${peakCause} Zirve çevresindeki kelime sinyalleri: ${termText}. Snapshot: ${snapshotText}. ${likelyMoment}`,
    },
    {
      id: "chat",
      heading: "💬 2. Chat Reaksiyon ve Etkileşim Kalitesi",
      body: `${chatQuality} ${mood}`,
    },
    {
      id: "actions",
      heading: "🎯 3. Özelleştirilmiş Aksiyon Planı",
      body: "",
      bullets: actions,
    },
  ];
}

export function buildStudioStrategyRawData(input: {
  streamerName?: string;
  platformLabel?: string;
  category?: string;
  durationHours?: number;
  averageViewers?: number;
  peakViewers?: number;
  followersGained?: number;
  subscribersGained?: number;
  gifts?: number;
  giftValue?: number;
  platformRevenueTotal?: number;
  platformRevenueLabel?: string;
  platformGiftLabel?: string;
  streamsCount?: number;
  activeDays?: number;
  totalFollowers?: number;
  totalSubscribers?: number;
  liveViewers?: number;
  chatMessages?: number;
  commands?: number;
  capturedLinks?: number;
  pendingLinks?: number;
  approvedLinks?: number;
  hiddenLinks?: number;
  uniqueChatters?: number;
  messagesPerMinute?: number;
  retentionRate?: number;
  conversionRate?: number;
  recentMessages: Array<{ message?: string }>;
  daily?: StudioStrategyRawData["daily"];
}): StudioStrategyRawData {
  return {
    streamerName: input.streamerName || "Yayıncı",
    platformLabel: input.platformLabel || "Platform",
    category: input.category || "Kategori bilinmiyor",
    durationHours: Math.max(0, Number(input.durationHours ?? 0)),
    averageViewers: Math.max(0, Math.round(input.averageViewers ?? 0)),
    peakViewers: Math.max(0, Math.round(input.peakViewers ?? 0)),
    followersGained: Math.max(0, Math.round(input.followersGained ?? 0)),
    subscribersGained: Math.max(0, Math.round(input.subscribersGained ?? 0)),
    gifts: Math.max(0, Math.round(input.gifts ?? 0)),
    giftValue: Math.max(0, Math.round(input.giftValue ?? 0)),
    platformRevenueTotal: Math.max(
      0,
      Math.round(input.platformRevenueTotal ?? input.giftValue ?? 0),
    ),
    platformRevenueLabel: input.platformRevenueLabel || "Platform gelir değeri",
    platformGiftLabel: input.platformGiftLabel || "Platform hediyesi",
    streamsCount: Math.max(0, Math.round(input.streamsCount ?? 0)),
    activeDays: Math.max(0, Math.round(input.activeDays ?? 0)),
    totalFollowers: Math.max(0, Math.round(input.totalFollowers ?? 0)),
    totalSubscribers: Math.max(0, Math.round(input.totalSubscribers ?? 0)),
    liveViewers: Math.max(0, Math.round(input.liveViewers ?? 0)),
    chatMessages: Math.max(0, Math.round(input.chatMessages ?? 0)),
    commands: Math.max(0, Math.round(input.commands ?? 0)),
    capturedLinks: Math.max(0, Math.round(input.capturedLinks ?? 0)),
    pendingLinks: Math.max(0, Math.round(input.pendingLinks ?? 0)),
    approvedLinks: Math.max(0, Math.round(input.approvedLinks ?? 0)),
    hiddenLinks: Math.max(0, Math.round(input.hiddenLinks ?? 0)),
    uniqueChatters: Math.max(0, Math.round(input.uniqueChatters ?? 0)),
    messagesPerMinute: Math.max(0, Number(input.messagesPerMinute ?? 0)),
    retentionRate: Math.max(0, Number(input.retentionRate ?? 0)),
    conversionRate: Math.max(0, Number(input.conversionRate ?? 0)),
    daily: (input.daily ?? []).slice(-7).map((item) => ({
      date: item.date,
      chatMessages: Math.max(0, Math.round(item.chatMessages ?? 0)),
      peakViewers: Math.max(0, Math.round(item.peakViewers ?? 0)),
      newFollowers: Math.max(0, Math.round(item.newFollowers ?? 0)),
      newSubscribers: Math.max(0, Math.round(item.newSubscribers ?? 0)),
      streamMinutes: Math.max(0, Math.round(item.streamMinutes ?? 0)),
    })),
    topTerms: extractTopTerms(input.recentMessages),
    peakChatSnapshot: input.recentMessages
      .map((item) => item.message?.trim())
      .filter((message): message is string => Boolean(message))
      .slice(0, 2),
  };
}

export function buildStudioStrategyPrompt(data: StudioStrategyRawData) {
  const topTerms = data.topTerms?.length ? data.topTerms.join(", ") : "yok";
  const snapshot = data.peakChatSnapshot?.length
    ? data.peakChatSnapshot.join(" | ")
    : "yok";
  return `Sen, canlı yayın dünyasını (Twitch, Kick, YouTube Gaming) çok iyi bilen, veri odaklı bir AI Yayın Stratejistisin.

Cevap verirken giriş cümlesi ve çıkış cümlesi yazma. Doğrudan ve SADECE aşağıdaki 3 ana başlığı içeren, Markdown formatında, temiz ve profesyonel bir rapor oluştur:

### 🔍 1. Zirve Noktası (Neden Analizi)
Ortalama izleyici ile zirve izleyici farkını yorumla. Chat kelimeleri ve snapshot üzerinden o anda ne olmuş olabileceğini mantıklı şekilde tahmin et.

### 💬 2. Chat Reaksiyon ve Etkileşim Kalitesi
Dakika başına mesaj sayısı ile izleyici oranını kıyasla. Kitlenin ruh halini, hype/lag/drop/çekiliş gibi sinyalleri yorumla.

### 🎯 3. Özelleştirilmiş Aksiyon Planı
Bir sonraki yayında büyüme veya retention için hemen uygulanabilir 3 somut taktik öner.
Her maddeyi MUTLAKA şu formatta yaz:
- Başlık: kısa emir cümlesi | Ne zaman: net zamanlama | Beklenen etki: veriye bağlı ölçülebilir sonuç
Genel geçer öneri yazma; aşağıdaki ham veriden en az 2 metrik kullan.

HAM VERİ:
[YAYIN BİLGİLERİ]
- Yayıncı Adı: ${data.streamerName || "Yayıncı"}
- Platform: ${data.platformLabel || "Platform"}
- Kategori/Oyun: ${data.category || "Bilinmiyor"}
- Yayın Süresi: ${Number(data.durationHours ?? 0).toFixed(2)} Saat

[SAYISAL METRİKLER]
- Ortalama İzleyici (AV): ${Math.round(data.averageViewers ?? 0)}
- Zirve İzleyici (PV): ${Math.round(data.peakViewers ?? 0)}
- Kazanılan Takipçi: ${Math.round(data.followersGained ?? 0)}
- Kazanılan Abone: ${Math.round(data.subscribersGained ?? 0)}
- Hediye: ${Math.round(data.gifts ?? 0)}
- Toplam Takipçi: ${Math.round(data.totalFollowers ?? 0)}
- Toplam Abone: ${Math.round(data.totalSubscribers ?? 0)}
- Aktif Gün: ${Math.round(data.activeDays ?? 0)}

[CHAT ANALİTİĞİ]
- Toplam Mesaj: ${Math.round(data.chatMessages ?? 0)}
- Komut: ${Math.round(data.commands ?? 0)}
- Yakalanan Link: ${Math.round(data.capturedLinks ?? 0)}
- Bekleyen Link: ${Math.round(data.pendingLinks ?? 0)}
- Tekil Chatter: ${Math.round(data.uniqueChatters ?? 0)}
- Dakika Başına Mesaj: ${Number(data.messagesPerMinute ?? 0).toFixed(2)}
- En Sık Geçen Kelimeler/Emotelar: ${topTerms}
- Zirve İzleyici Anındaki Chat Snapshot: ${snapshot}

[MONETİZASYON]
- Gelir Kaynağı: ${data.platformRevenueLabel || "Platform gelir değeri"}
- Toplam Abone: ${Math.round(data.totalSubscribers ?? 0)}
- Kazanılan Abone: ${Math.round(data.subscribersGained ?? 0)}
- ${data.platformGiftLabel || "Platform hediyesi"}: ${Math.round(data.gifts ?? 0)}
- Tahmini Platform Hediye Değeri: ${Math.round(data.platformRevenueTotal ?? data.giftValue ?? 0)}`;
}

export function normalizeStudioStrategyMarkdown(value: string) {
  const cleaned = value
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/^\s*(tabii|elbette|işte|iste)[^\n]*\n+/i, "")
    .trim();
  if (isLowQualityStudioStrategyOutput(cleaned)) return "";
  const required = [
    "### 🔍 1. Zirve Noktası (Neden Analizi)",
    "### 💬 2. Chat Reaksiyon ve Etkileşim Kalitesi",
    "### 🎯 3. Özelleştirilmiş Aksiyon Planı",
  ];
  if (required.every((heading) => cleaned.includes(heading))) return cleaned;
  const normalized = `${required[0]}\n${cleaned || "Zirve analizi için yeterli model çıktısı üretilemedi."}\n\n${required[1]}\nChat reaksiyon kalitesi için daha fazla veri gerekiyor.\n\n${required[2]}\n- Yayın başlangıcına net bir hedef koy.\n- Chat için tek kelimelik katılım soruları kullan.\n- Zirve sonrası 10 dakikalık retention bloğu hazırla.`;
  return isLowQualityStudioStrategyOutput(normalized) ? "" : normalized;
}

function isLowQualityStudioStrategyOutput(value: string) {
  const text = value.trim();
  if (!text || text.length < 180) return true;
  if (/[�]{1,}/.test(text)) return true;
  if (/(önü ve önü|ve önü|ve ve|undefined|null)/i.test(text)) return true;
  if (
    /Ortalama izleyici ile zirve izleyici farkını yorumla/i.test(text) ||
    /Dakika başına mesaj sayısını izleyici oranını kıyasla/i.test(text) ||
    /Bir sonuca ulaşmak için bir sonuca ulaşmak/i.test(text) ||
    /\[YAYIN BİLGİLEŞİMLER\]|\[YAYIN BİLGİLERİ\]/i.test(text)
  ) {
    return true;
  }
  const repeatedPhrase = text.match(/\b([\p{L}\p{N}]{3,}(?:\s+[\p{L}\p{N}]{2,}){0,3})\b(?:[\s.,;:|]+\\?\1\b){3,}/iu);
  if (repeatedPhrase) return true;
  const signalCount = [
    /izleyici/i,
    /chat|mesaj/i,
    /yayın/i,
    /takipçi|abone/i,
    /zirve|ortalama|retention|etkileşim/i,
    /\d/,
  ].filter((pattern) => pattern.test(text)).length;
  return signalCount < 3;
}

export function renderFallbackStrategyMarkdown(
  input: Parameters<typeof buildStudioStrategyReport>[0],
) {
  return buildStudioStrategyReport(input)
    .map((section) => {
      const body = section.body ? `\n${section.body}` : "";
      const bullets = section.bullets?.length
        ? `\n${section.bullets.map((item) => `- ${item}`).join("\n")}`
        : "";
      return (
        `### ${section.heading.replace(/^([🔍💬🎯])\s*/, "$1 ")}`.replace(
          "### ###",
          "###",
        ) +
        body +
        bullets
      );
    })
    .join("\n\n");
}
