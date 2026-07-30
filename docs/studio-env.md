# Studio — Gerekli ortam değişkenleri (.env)

API anahtarları **kullanıcı arayüzünde değil**, sunucu tarafında `.env` dosyasında tutulur.

## Zorunlu (Studio’nun çalışması için)

| Değişken | Açıklama |
|----------|----------|
| `MONGODB_URI` | Creator metrikleri, link kuyruğu ve sohbet kayıtları için veritabanı |
| `KICK_CHAT_BOT_SECRET` | Harici/özel bot mesaj gönderiyorsa gizli anahtar (header: `x-kick-bot-secret`) |
| `KICK_WEBHOOK_PUBLIC_KEY` | Opsiyonel. Boşsa Kick public key `https://api.kick.com/public/v1/public-key` üzerinden alınır |
| `PLATFORM_TOKEN_ENCRYPTION_KEY` | Twitch/Kick OAuth tokenlarını AES-GCM ile şifrelemek için uzun secret |
| `PLATFORM_OAUTH_BASE_URL` | OAuth callback base URL'i. Local için `http://localhost:3000`, production için public domain |
| `KICK_REDIRECT_URI` | Kick Developer Portal'a birebir kaydedilecek callback. Varsayılan: `/api/platform-connections/callback` |
| `TWITCH_REDIRECT_URI` | Twitch Developer Console'a birebir kaydedilecek callback. Varsayılan: `/api/platform-connections/callback` |

## Firebase (giriş / oturum)

| Değişken | Açıklama |
|----------|----------|
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Firebase web API key |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Auth domain |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Proje ID |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Storage bucket |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Messaging sender |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | App ID |

## Creator onayı ve kimlik (Cüzdan başvurusu)

| Değişken | Açıklama |
|----------|----------|
| `TC_IDENTITY_ENCRYPTION_KEY` | Kimlik başvurusunda T.C. şifreleme (profiles PATCH) |

## Canlı izleyici / platform metrikleri (ileride — şu an opsiyonel)

Bunlar eklendiğinde Studio’da gerçek Twitch/Kick izleyici, bitrate ve yayın süresi gösterilebilir:

| Değişken | Platform | Ne işe yarar |
|----------|----------|----------------|
| `KICK_CLIENT_ID` | Kick | Developer Portal uygulama Client ID |
| `KICK_CLIENT_SECRET` | Kick | Developer Portal Client Secret |
| `KICK_API_KEY` | Kick | Eski tek anahtar (opsiyonel; client id/secret yoksa) |
| `TWITCH_CLIENT_ID` | Twitch | Developer Console Application Client ID |
| `TWITCH_CLIENT_SECRET` | Twitch | Application Client Secret (OAuth) |
| `TWITCH_ACCESS_TOKEN` | Twitch | Opsiyonel fallback. Asıl akış yayıncının “Twitch ile Bağlan” OAuth bağlantısıdır |
| `YOUTUBE_DATA_API_KEY` | YouTube | Canlı yayın / kanal verisi |

## Kick chat olayları

Kick chat, link ve çekiliş verileri için yayıncı “Kick ile Bağlan” akışından geçer. Uygulama OAuth sonrası `events:subscribe` scope'u ile `chat.message.sent`, follow, subscription, livestream ve KICKs event aboneliklerini açmayı dener. Kick Developer Portal'da webhook URL'i public adresindeki `/api/kick-chat` endpoint'ini göstermeli. Localhost doğrudan çalışmaz; geliştirmede ngrok/Cloudflare Tunnel gibi public tunnel gerekir.

## Twitch chat olayları

Yayıncı “Twitch ile Bağlan” dediğinde user access token şifreli saklanır. Server açılışında ve bağlantı sonrası Twitch IRC WebSocket (`wss://irc-ws.chat.twitch.tv:443`) ile bağlanıp `chat:read` scope'u üzerinden canlı sohbeti dinler. Gelen mesajlar ortak `kick_chat_events` koleksiyonuna `platform=twitch` olarak yazılır; Studio analytics, link yakalama ve çekiliş bu stream event tablosundan beslenir.

## Ödeme ve Fire (Cüzdan — Studio ile dolaylı)

| Değişken | Açıklama |
|----------|----------|
| `STORE_PAYMENT_GATEWAY_URL` | Kıvılcım paketi ödemesi |
| `STORE_PAYMENT_GATEWAY_KEY` | Ödeme gateway anahtarı |
| `STORE_PAYMENT_WEBHOOK_SECRET` | Webhook doğrulama |
| `FIRE_WITHDRAWAL_GATEWAY_URL` | Fire çekimi |
| `FIRE_WITHDRAWAL_GATEWAY_KEY` | Çekim gateway anahtarı |

## Güvenlik

| Değişken | Açıklama |
|----------|----------|
| `SECURITY_EVENT_SECRET` | Güvenlik olayları |

Admin yetkisi public environment değişkeninden okunmaz; owner e-posta kuralı `lib/adminPolicy.ts` içinde server doğrulamasıyla uygulanır.

## Örnek `.env` satırları

```env
MONGODB_URI=mongodb+srv://...
KICK_CHAT_BOT_SECRET=uzun-rastgele-bir-deger
KICK_WEBHOOK_PUBLIC_KEY=

# Kick API
KICK_CLIENT_ID=
KICK_CLIENT_SECRET=
PLATFORM_TOKEN_ENCRYPTION_KEY=
PLATFORM_OAUTH_BASE_URL=http://localhost:3000
KICK_REDIRECT_URI=http://localhost:3000/api/platform-connections/callback
TWITCH_REDIRECT_URI=http://localhost:3000/api/platform-connections/callback

# Twitch API
TWITCH_CLIENT_ID=
TWITCH_CLIENT_SECRET=
TWITCH_ACCESS_TOKEN=

YOUTUBE_DATA_API_KEY=
```

`.env` dosyasını asla repoya commit etme; sadece `.env.example` güncelle.
