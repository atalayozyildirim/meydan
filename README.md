# Meydan

Meydan; sosyal akis, creator profilleri, topluluklar, canli yayin araclari,
Fire destek sistemi, magaza ve yayin panelini tek Next.js uygulamasinda
birlesiren sosyal platform projesidir.

Production domain:

```text
https://meydan-md8t.onrender.com
```

Ozel domain eklenecekse buraya yaz:



## Ekran Goruntuleri

![Meydan ana sayfa](docs/screenshots/home.png)

![Kompakt giris ekrani](docs/screenshots/login.png)

![Kompakt kayit ekrani](docs/screenshots/register.png)

![Giris sonrasi ana akis](docs/screenshots/feed.png)

## Ozellikler

- Sosyal akis, kesfet ve takip edilenler gorunumleri
- Kullanici profilleri, rozetler, bildirimler ve topluluk sayfalari
- Yerel email/sifre giris/kayit akis altyapisi
- Cloudflare Turnstile ile auth guvenlik dogrulamasi
- Fire token sistemi, destek gonderme, magaza paketleri ve cekim basvurulari
- Creator basvurusu, influencer onayi ve admin paneli
- Kick/Twitch baglantilari, canli yayin paneli ve OBS overlay destegi
- MongoDB, Redis, yerel auth, Stripe ve GraphQL Yoga entegrasyonlari

## Teknoloji

- Next.js 16 ve React 19
- TypeScript
- MongoDB
- Redis
- Yerel HMAC oturum tokeni
- GraphQL Yoga
- Cloudflare Turnstile
- Render Node servisi

## Lokal Kurulum

```bash
npm install
cp .env.example .env.local
npm run dev
```

Uygulama varsayilan olarak `http://localhost:3000` adresinde calisir.

## Render Deploy

Bu repo Render native Node servisi olarak deploy edilecek sekilde ayarlandi.
`render.yaml` build/start komutlarini ve yerel auth ayarlarini icerir.

Render'da secret env olarak en az su degerleri gir:

```bash
MONGODB_URI=
REDIS_URL=
TURNSTILE_SECRET_KEY=
AUTH_SESSION_SECRET=
```

`AUTH_SESSION_SECRET` uzun ve rastgele bir secret olmalidir. Degisir veya kaybolursa
mevcut oturum tokenleri gecersiz olur.

Kick, Twitch, Stripe veya AI ozellikleri kullanilacaksa `render.yaml` icindeki
`sync: false` olan ilgili secret degerleri de Render dashboard'da doldur.

## Cloudflare Turnstile

Turnstile icin iki deger gerekir:

```bash
NEXT_PUBLIC_TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=
```

`NEXT_PUBLIC_TURNSTILE_SITE_KEY` client tarafinda kullanilir. `TURNSTILE_SECRET_KEY`
sadece backend tarafinda secret env olarak tutulmalidir ve repoya yazilmamalidir.

Cloudflare widget hostname listesine sunlari ekle:

```text
meydan-md8t.onrender.com
localhost
127.0.0.1
```

Ozel domain kullanilacaksa ayni listeye o domaini de ekle.

## Domain ve OAuth Ayarlari

Render production ayarlari `meydan-md8t.onrender.com` icin guncellendi:

```bash
NEXT_PUBLIC_SITE_URL=https://meydan-md8t.onrender.com
PLATFORM_OAUTH_BASE_URL=https://meydan-md8t.onrender.com
KICK_REDIRECT_URI=https://meydan-md8t.onrender.com/api/platform-connections/callback
TWITCH_REDIRECT_URI=https://meydan-md8t.onrender.com/api/platform-connections/callback
WS_ALLOWED_ORIGINS=https://meydan-md8t.onrender.com
```

Ozel domain aktif edilirse bu degerleri yeni domainle degistir.

## Onemli Komutlar

```bash
npm run dev
npm run build
npm start
npm run lint
```

## Fire Sistemi

Fire gonderimi ve cekimi backend kontrolleriyle calisir. Client'tan gelen tutarlar
backend'de tekrar dogrulanir; bakiye dusme, alici bakiyesi artma, post sayaci ve
`fire_transactions` kaydi MongoDB transaction icinde yapilir.

Temel mutation'lar:

- `sendFire`: Bir kullanici baska bir kullanicinin postuna Fire gonderir.
- `withdrawFire`: Kullanici Fire bakiyesini odeme gateway'i ile paraya cevirir.

Odeme entegrasyonu icin ayrintilar:

- [docs/PAYMENT_API_INTEGRATION.md](docs/PAYMENT_API_INTEGRATION.md)
- [SECURITY.md](SECURITY.md)

## Guvenlik Notlari

- Secret, token, key ve password benzeri degerler commitlenmez.
- `TURNSTILE_SECRET_KEY`, payment secret'lari, OAuth secret'lari ve MongoDB URI
  yalnizca deploy ortaminda secret env olarak tutulur.
- Production'da Cloudflare Turnstile site key ile secret key ayni widget'a ait
  olmalidir.
- MongoDB transaction kullanmak icin MongoDB Atlas veya transaction destekleyen
  replica set gerekir.
