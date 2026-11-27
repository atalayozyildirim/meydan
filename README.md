# Meydan

**Meydan**, Next.js, React ve TypeScript ile geliştirilmiş; sosyal akış, topluluklar, canlı yayın, içerik üreticisi araçları, dijital ekonomi ve eşleşme özelliklerini tek çatı altında birleştiren kapsamlı bir full-stack platformudur.

🌐 **Canlı Demo:** https://meydan-md8t.onrender.com

---

## Proje Özeti

Meydan; kullanıcıların içerik paylaşabildiği, topluluklara katılabildiği, birbirini takip edebildiği, canlı yayın bağlarını yönetebildiği ve platform içi dijital ekonomiyle etkileşim kurabildiği modern bir sosyal platformdur. Proje; kullanıcı arayüzü, API katmanı, gerçek zamanlı iletişim, ödeme altyapısı ve kapsamlı veri yönetimini tek bir TypeScript odaklı uygulama içinde sunar.

## Öne Çıkan Özellikler

- Sosyal akış, keşfet ve takip edilenler görünümü
- Kullanıcı profilleri, takip sistemi, rozetler ve bildirimler
- Topluluk oluşturma ve topluluk içeriği yönetimi
- Email/şifre tabanlı kayıt ve giriş akışı
- Cloudflare Turnstile ile bot ve güvenlik koruması
- Creator başvuru, onaylama ve yönetim süreçleri
- Admin paneli ve moderasyon araçları
- Kick ve Twitch platform bağlantıları
- Canlı yayın, OBS overlay ve yayıncı paneli araçları
- WebSocket tabanlı gerçek zamanlı akış, yayın ve eşleşme iletişimi
- Fire dijital token sistemi, mağaza paketleri ve çekim başvuruları
- Stripe altyapısı, ödeme ve webhook entegrasyonu
- Eşleşme, mesajlaşma, canlı sohbet ve etkileşim bileşenleri
- Çoklu dil desteği ve çevrilebilir arayüz
- Google Analytics, Tag Manager ve Google Ads entegrasyonu
- VPN/Tor/Proxy tespiti ve güvenlik olayı kayıt altyapısı
- ONNX/Transformers tabanlı tarayıcı içi moderasyon ve yapay zekâ özellikleri

## Mimari ve Teknik Yaklaşım

- Next.js App Router tabanlı full-stack mimari
- Aynı uygulama içinde UI, API route ve özel Node.js sunucu
- React 19 ile bileşen tabanlı istemci mimarisi
- TypeScript ile güçlü tip güvenliği
- MongoDB ile kullanıcı, içerik, topluluk ve işlem verileri
- Redis ile cache ve hızlı veri erişimi
- Yerel HMAC imzalı oturum token sistemi
- GraphQL Yoga üzerinden GraphQL API
- WebSocketServer ile düşük gecikmeli iletişim
- Real-time feed, studio ve match servisleri
- MongoDB transaction desteği ile Fire işlemleri
- Render üzerinde native Node.js deployment
- Güvenlik başlıkları ve CSP yapılandırması

## Teknoloji Yığını

| Katman | Teknoloji |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS |
| UI/Animasyon | Framer Motion, Lucide React, Lottie, Recharts |
| Backend | Node.js, Next.js Route Handlers, GraphQL Yoga |
| Veritabanı | MongoDB |
| Cache | Redis |
| Gerçek Zamanlı İletişim | WebSocket, ws |
| Kimlik ve Güvenlik | HMAC Session Token, Cloudflare Turnstile |
| Ödeme | Stripe Connect |
| Yayın Platformları | Kick API, Twitch API, YouTube Data API |
| AI/Moderasyon | Hugging Face Transformers, ONNX |
| Analitik ve Reklam | Google Analytics, GTM, Google Ads, AdSense |
| Hosting | Render |

## Ekran Görüntüleri

![Meydan ana sayfa](docs/screenshots/home.png)

![Giriş ekranı](docs/screenshots/login.png)

![Kayıt ekranı](docs/screenshots/register.png)

![Giriş sonrası ana akış](docs/screenshots/feed.png)

## Mimari Modüller

```text
app/          Next.js sayfaları, route ve API endpointleri
components/   Yeniden kullanılabilir UI bileşenleri
context/      React context sağlayıcıları
hooks/        Özelleştirilmiş React hook'ları
lib/          Auth, cache, database, payment, security, feed, AI modülleri
server/       WebSocket durumları, runtime ve güvenlik yardımcıları
services/     Harici ve gerçek zamanlı servis entegrasyonları
src/          Kick ve yardımcı alan modülleri
scripts/      Build, bootstrap ve bakım scriptleri
public/       Statik varlıklar
workers/      Arka plan iş ve worker modülleri
```

## Fire Sistemi

Fire sistemi, platform içi dijital destek ve para birimi olarak tasarlanmıştır. Fire gönderme işlemleri istemciden gelen değerlere güvenmeden backend üzerinde yeniden doğrulanır.

- Gönderen bakiyesi otomatik olarak düşürülür
- Alıcının bakiyesi artırılır
- Post veya işlem sayacı güncellenir
- İşlem kaydı `fire_transactions` koleksiyonuna eklenir
- Bakiye, alıcı ve işlem kayıtları MongoDB transaction içinde yürütülür
- Cekim ve ödeme işlemleri için ayrı doğrulama katmanı bulunur

## WebSocket ve Gerçek Zamanlı İletişim

Özel Node.js sunucusu; Next.js uygulamasıyla aynı process içinde HTTP ve WebSocket trafiğini yönetir.

- `/ws` üzerinden WebSocket upgrade desteği
- Kanal bazlı yayın, feed ve studio iletişimi
- IP başına bağlantı sınırı
- Mesaj boyutu ve mesaj hız limiti
- Heartbeat/ping-pong kontrolü
- Origin doğrulaması
- Match, chat, typing, reaction ve rematch eventleri
- Feed, studio, provider chat ve snapshot eventleri

## Güvenlik Yaklaşımı

- Environment variable ve secret yönetimi
- HMAC tabanlı oturum imzalama
- Cloudflare Turnstile doğrulaması
- Server-side ödeme ve Fire doğrulaması
- VPN/Proxy/Tor istek engelleme mekanizması
- Security event kayıtları
- Content Security Policy ve güvenlik header'ları
- XSS, frame embedding ve MIME sniffing önlemleri
- CORS ve OAuth callback doğrulama kontrolleri
- Secret değerlerinin repoya commit edilmemesi

## Gereksinimler

- Node.js 22–26
- npm
- MongoDB
- Redis
- Firebase yapılandırması
- Opsiyonel olarak Stripe, Kick, Twitch, YouTube, Turnstile ve Web AI API anahtarları

## Yerel Kurulum

```bash
# Depoyu klonlayın
git clone https://github.com/atalayozyildirim/meydan.git
cd meydan

# Bağımlılıkları yükleyin
npm install

# Ortam değişkenlerini hazırlayın
cp .env.example .env.local

# Geliştirme sunucusunu başlatın
npm run dev
```

Uygulama varsayılan olarak şu adreste çalışır:

```text
http://localhost:3000
```

## Ortam Değişkenleri

Temel ortam değişkenleri aşağıdaki grupları içerir:

```dotenv
MONGODB_URI=
REDIS_URL=
AUTH_SESSION_SECRET=
TURNSTILE_SECRET_KEY=
NEXT_PUBLIC_TURNSTILE_SITE_KEY=
NEXT_PUBLIC_SITE_URL=http://localhost:3000
PLATFORM_OAUTH_BASE_URL=http://localhost:3000
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
KICK_CLIENT_ID=
KICK_CLIENT_SECRET=
TWITCH_CLIENT_ID=
TWITCH_CLIENT_SECRET=
YOUTUBE_DATA_API_KEY=
```

Güvenlik amaçlı production secret değerleri Render veya benzeri bir hosting panelinden eklenmelidir; repoya commit edilmemelidir.

## Cloudflare Turnstile

```dotenv
NEXT_PUBLIC_TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=
```

Geliştirme ve production ortamları için hostname listesine aşağıdaki adresler eklenebilir:

```text
localhost
127.0.0.1
meydan-md8t.onrender.com
```

Özel bir domain kullanılıyorsa ilgili domain Turnstile widget ayarlarına da eklenmelidir.

## Önemli Komutlar

```bash
npm run dev       # Geliştirme sunucusu
npm run dev:ws    # WebSocket sunucusu
npm run dev:all   # Tüm geliştirme servisleri
npm run build     # Production build
npm start         # Production Next.js sunucusu
npm run lint      # TypeScript kontrolü
npm run format    # Prettier formatlama
```

## Render Üzerinde Deployment

Uygulama native Node.js servisi olarak çalışacak şekilde yapılandırılmıştır. Production ortamında en azından aşağıdaki secret değerlerin tanımlanması gerekir:

```dotenv
MONGODB_URI=
REDIS_URL=
AUTH_SESSION_SECRET=
TURNSTILE_SECRET_KEY=
NEXT_PUBLIC_TURNSTILE_SITE_KEY=
NEXT_PUBLIC_SITE_URL=https://meydan-md8t.onrender.com
PLATFORM_OAUTH_BASE_URL=https://meydan-md8t.onrender.com
```

`AUTH_SESSION_SECRET` uzun, rastgele ve production ortamında korunan bir değer olmalıdır. Secret değiştirildiğinde mevcut oturum tokenları geçersiz olabilir.

## API ve Entegrasyon Katmanı

Proje aşağıdaki entegrasyon alanlarını destekler:

- Kick OAuth ve canlı yayın verileri
- Twitch OAuth ve canlı yayın verileri
- YouTube Data API
- Stripe Connect ve webhook işlemleri
- Firebase yapılandırmaları
- Google Analytics ve Google Tag Manager
- AdSense ve reklam yerleşimleri
- Cloudflare Turnstile
- Redis cache
- GraphQL Yoga
- WebSocket gerçek zamanlı servisleri
- Web AI ve moderasyon modelleri

## Teknik Zorluklar ve Kazanımlar

Bu proje kapsamında; Next.js ve özel Node.js sunucusunun birlikte çalıştırılması, WebSocket bağlantılarının kanal ve güvenlik kontrolü, MongoDB transaction kullanımı, ödeme ve Fire sistemlerinin sunucu tarafında doğrulanması, gerçek zamanlı feed/studio yapısı, çoklu OAuth entegrasyonu, VPN tespiti ve ölçeklenebilir ortam değişkeni yönetimi gibi full-stack konular üzerinde çalışılmıştır.

## Lisans

Bu depo için lisans bilgisi `LICENSE` dosyasında bulunabilir.

## Yazar

**Atalay Özyıldırım**

- GitHub: https://github.com/atalayozyildirim
