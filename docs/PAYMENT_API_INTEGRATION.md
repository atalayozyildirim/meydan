# Payment API Entegrasyonu

Bu dokuman `/store` Kivilcim paketleri, checkout baslatma, webhook ile bakiye yukleme ve Fire cekim gateway entegrasyonunu anlatir.

## Ortam Degiskenleri

```bash
STORE_PAYMENT_GATEWAY_URL="https://payment.example.com/checkout"
STORE_PAYMENT_GATEWAY_KEY="server-secret"
STORE_PAYMENT_WEBHOOK_SECRET="webhook-secret"

FIRE_WITHDRAWAL_GATEWAY_URL="https://payment.example.com/transfers"
FIRE_WITHDRAWAL_GATEWAY_KEY="server-secret"
```

Bu key'ler sadece backend'de kullanilir. Client'a `paymentAccountId`, `gatewayPriceId`, gateway key veya webhook secret donulmez.

## Magaza Paketleri

Admin panelindeki `Mağaza` sekmesi MongoDB `monetization_settings` kaydini gunceller.

```json
{
  "key": "default",
  "tokenPackages": [
    {
      "id": "starter",
      "title": "25 Kivilcim",
      "tokens": 25,
      "priceLabel": "25 TL",
      "currency": "TRY",
      "amountMinor": 2500,
      "paymentAccountId": "acct_live_xxx",
      "gatewayPriceId": "price_live_xxx",
      "active": true
    }
  ],
  "boost": {
    "cost": 12,
    "durationMinutes": 30
  }
}
```

Public `/api/monetization` sadece guvenli alanlari dondurur: `id`, `title`, `tokens`, `priceLabel`, `currency`.

## Checkout Baslatma

Client `/api/monetization` endpointine su body ile gelir:

```json
{
  "action": "purchase_tokens",
  "uid": "firebase-user-id",
  "displayName": "Atalay",
  "packageId": "starter"
}
```

Backend paketi DB'den okur ve `STORE_PAYMENT_GATEWAY_URL` adresine server-side istek atar:

```json
{
  "userId": "firebase-user-id",
  "displayName": "Atalay",
  "packageId": "starter",
  "tokens": 25,
  "amountMinor": 2500,
  "currency": "TRY",
  "paymentAccountId": "acct_live_xxx",
  "gatewayPriceId": "price_live_xxx"
}
```

Gateway beklenen cevap:

```json
{
  "id": "checkout_session_id",
  "checkoutUrl": "https://payment.example.com/pay/session",
  "paid": false
}
```

`paid: false` ise `store_orders` kaydi `pending` olur ve client `checkoutUrl` adresine yonlendirilir. `paid: true` donerse bakiye ayni istekte eklenir.

## Webhook

Odeme tamamlandiginda gateway su endpointi cagirir:

```http
POST /api/monetization/webhook
x-store-webhook-secret: webhook-secret
content-type: application/json
```

Body:

```json
{
  "type": "checkout.paid",
  "gatewaySessionId": "checkout_session_id"
}
```

Desteklenen success event type degerleri:

- `checkout.paid`
- `payment.succeeded`
- `paid`

Webhook `store_orders.gatewaySessionId` ile siparisi bulur. Siparis daha once `paid` degilse kullanicinin `tokenBalance` alanina `tokens` kadar ekler, siparisi `paid` yapar ve notification olusturur. Ayni webhook ikinci kez gelirse bakiye tekrar artmaz.

## Cekim Gateway'i

Fire/Kivilcim cekimi icin `FIRE_WITHDRAWAL_GATEWAY_URL` server-side cagrilir. Kullanici minimum limit ve IBAN validasyonundan gecmeden gateway'e gidilmez.

Gateway'e giden temel payload:

```json
{
  "userId": "firebase-user-id",
  "amount": 100,
  "destinationAccount": "TR..."
}
```

Gateway basarili donerse transfer id kaydedilir. Production'da banka/Stripe Connect benzeri saglayicinin durum webhook'u ayrica takip edilmelidir.

## Guvenlik Notlari

- Paket fiyatlari client'tan okunmaz; satin alimda MongoDB'deki admin ayari kullanilir.
- `amountMinor` kurus cinsindedir. `25 TL` icin `2500` yazilir.
- Gateway key ve webhook secret `.env` disinda commitlenmez.
- Audit log action'lari: `store.settings_update`, `store.purchase`, `store.webhook`, `store.withdrawal`.
- Admin paket guncellemesi `/api/monetization/settings` uzerinden yapilir ve Firebase token e-postasi `lib/adminPolicy.ts` icindeki owner admin e-postasi ile dogrulanir.
