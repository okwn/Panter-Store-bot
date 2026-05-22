# Bilinen Sınırlılıklar

## Üretim Öncesi Düzeltilmesi Gerekenler

### 1. Stripe Webhook İmza Doğrulama

`apps/api/src/lib/stripe.ts` dosyasında `handleStripeWebhook` fonksiyonu, `STRIPE_WEBHOOK_SECRET` boş olsa bile çalışır ve Stripe'ın imza doğrulaması atlanır.

**Etki:** Sahte webhook istekleri kabul edilebilir.
**Düzeltme:** `STRIPE_WEBHOOK_SECRET` boş olduğunda Stripe entegrasyonunu devre dışı bırakın veya imza doğrulamasını zorunlu kılın.

### 2. Stok Havuzu Yarış Durumu

`deliverStockPool` fonksiyonu yüksek eşzamanlılıkta aynı stok kodunu iki müşteriye verebilir.

**Etki:** Nadir ama mümkün — aynı kod iki kez teslim edilebilir.
**Düzeltme:** Prisma raw SQL ile `UPDATE stock_items SET status='RESERVED' WHERE id=(SELECT id FROM stock_items WHERE product_id=X AND status='AVAILABLE' ORDER BY created_at ASC LIMIT 1)` kullanın.

### 3. Rate Limiting Yok

Admin API endpoints hiçbir rate limiting uygulanmamış.

**Etki:** Brute force saldırıları mümkün.
**Düzeltme:** `@fastify/rate-limit` ekleyin, özellikle `/admin/auth/*` ve `/admin/delivery/*` endpoints için.

---

## Yapılması Gereken İyileştirmeler

### Ürün Oluşturma Akışı

- Bot üzerinden ürün oluştururken teslimat türü seçilemiyor (sadece API/admin web ile)
- Ürün görseli yükleme bot üzerinden çalışmıyor
- **Bot ile ürün oluşturma:** Sadece SINGLE_TEXT teslimat için çalışır

### Ödeme

- Stripe ödeme iptal edildiğinde sipariş otomatik iptal edilmiyor
- Crypto ödeme fazla gönderim otomatik iade yok
- Stripe Checkout redirect sonrası bot mesajı güncellenmiyor (müşteri eski mesajı görür)

### Admin Web

- Dashboard'da Ciro hesaplaması sadece DELIVERED siparişlerden (PAID değil)
- Ürün düzenleyicide zengin metin editörü yok (sadece plain text)
- Toplu sipariş işlemi yok (tek tek seçim gerekli)
- Excel/stok kodları CSV import yok

### Gözlem (Observability)

- Hiçbir metrik endpoint yok (Prometheus vs)
- Yapılandırılmış (structured) loglama sadece Fastify logger ile
- Sağlık kontrolü `/health` Redis kontrolü içermiyor
- Açık oturumlar (sessions) izlenemiyor

### Güvenlik

- Admin web'de oturum zaman aşımı yok (24 saatlik token var ama yenilenebilir değil)
- Şifre değişikliği akışı yok
- İki faktörlü kimlik doğrulama (2FA) yok
- API anahtarları için yönetim paneli yok

---

## Bilinen Davranışlar

1. **Bot grup bildirimleri** — Bot bir gruba eklendiğinde sadece owner'a bildirim gider, grupta mesaj gönderilmez
2. **Öne çıkan ürün değişimi** — FEATURED_PRODUCTS modunda sıradaki ürün seçimi bellekte tutulmaz, her kampanya çalışmasında veritabanından okunur
3. **Stripe iade** — İade akışı yok, manual olarak Stripe dashboard üzerinden yapılmalı
4. **Destek URL** — `SUPPORT_CONTACT_URL` boşsa destek butonu gösterilmez
5. **Ürün resmi** — Telegram `file_id` kullanır, bu sadece aynı bot için geçerlidir. Bot değişirse tüm görseller kaybolur

---

## Dış Bağımlılıklar

| Servis | Durum | Not |
|--------|-------|-----|
| TronGrid API | Çalışıyor | Ücretsiz katmanda rate limit: ~100 req/s |
| Stripe API | Çalışıyor | Webhook imza doğrulama düzeltilmeli |
| Telegram API | Çalışıyor | Bot token gerekiyor |
| PostgreSQL | Çalışıyor | Prisma migrate gerekli |
| Redis | Çalışıyor | BullMQ bağlantısı için |

---

## Kapatılamayan Bilinen Sorunlar

1. **TronGrid API yanıt vermezse** — Scanner 30 saniye bekler ve hata loglar. Otomatik yeniden deneme yok.
2. **Stripe webhook timeout** — 30 saniyeden uzun webhook işlemleri timeout olabilir. Stripe 5 saniye içinde 200 döndürür, sorun yok.
3. **Dosya teslimatında büyük dosya** — Telegram 50MB limiti. Büyük dosyalar için alternatif delivery yöntemi gerekli.