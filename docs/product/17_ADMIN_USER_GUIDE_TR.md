# Yönetici Kullanıcı Rehberi — Para Panteri Mağaza Bot

## Telegram Yönetici Paneli

### Giriş

Telegram botuna `/admin` komutunu göndererek yönetici paneline erişin.

**Yetki:** Sadece `OWNER_TELEGRAM_ID` veya `ADMIN_TELEGRAM_IDS` içinde tanımlı kullanıcılar erişebilir.

---

## Ürün Yönetimi

### Yeni Ürün Oluşturma

1. `/admin` → **📦 Ürünler** → **🆕 Yeni Ürün**
2. Ürün başlığını girin
3. Kısa açıklama girin
4. Fiyat girin (sayısal, örn: `9.99`)
5. Para birimi seçin: USD veya TRY
6. Teslimat türü seçin:
   - **SINGLE_TEXT** — Anında teslimat (metin içerik)
   - **STOCK_POOL** — Stoklu kod teslimatı
   - **FILE_DELIVERY** — Telegram dosya teslimatı
7. Kaydet: **📝 Taslak Kaydet** (sonra düzenle) veya **✅ Aktif Et** (hemen satışa aç)

### Ürün Düzenleme (Admin Web)

Ürün detayları ve teslimat içeriği için **admin web paneline** gidin:

`https://admin.yourdomain.com`

- Ürün başlığı, fiyat, açıklama düzenleme
- Teslimat içeriği belirleme (tek metin, stok kodları, dosya)
- Ürün görseli yükleme
- Ürünü yayınlama/duraklatma/arşivleme

### Stok Yönetimi (STOCK_POOL ürünler)

1. `/admin` → **🔑 Stok** → ürün seçin
2. **➕ Tek Kod Ekle** — tek bir kod girin
3. **📝 Toplu Kod Ekle** — her satıra bir kod olmak üzere yapıştırın

> **Önemli:** Her kodun benzersiz olması gerekir. Mükerrer kodlar eklenmez.

---

## Sipariş Yönetimi

### Sipariş Durumları

| Durum | Açıklama |
|-------|----------|
| `CREATED` | Sipariş oluşturuldu |
| `PENDING_PAYMENT` | Ödeme bekleniyor |
| `PAID` | Ödeme alındı |
| `DELIVERED` | Teslimat yapıldı |
| `EXPIRED` | Ödeme süresi doldu |
| `CANCELLED` | İptal edildi |

### Sipariş İşlemleri

- **💰 Ödenmiş İşaretle** — Manual ödeme onayı (Stripe webhook gecikmesinde)
- **❌ İptal Et** — Siparişi iptal et
- **🔄 Teslimatı Yeniden Dene** — Başarısız teslimatı tekrar dene

---

## Reklam Kampanyaları

### Grup Tanımlama

Bot bir gruba eklendiğinde otomatik olarak `TelegramGroups` tablosuna eklenir. Grupları görmek için:

`/admin` → **👥 Gruplar**

### Kampanya Oluşturma

Admin web paneline gidin: `https://admin.yourdomain.com/campaigns`

1. **Grup seçin** — Reklamın gönderileceği Telegram grubu
2. **Mod seçin:**
   - **SINGLE_PRODUCT** — Sabit bir ürün tanıtılır
   - **FEATURED_PRODUCTS** — Sırayla öne çıkan ürünler tanıtılır
3. **Ürün seçin** (SINGLE_PRODUCT modu için)
4. **Mesaj şablonu** — `{{productTitle}}`, `{{price}}`, `{{buyButtonText}}` gibi değişkenler kullanılabilir
5. **Buton metni** — Telegram butonunda gösterilecek metin (örn: "Satın Al")
6. **Gönderim aralığı** — Dakika cinsinden (minimum 30 dakika)

### Kampanya Test Etme

Admin web'de kampanya kartında **"Test"** butonu ile gruba hemen bir test mesajı gönderin.

### Kampanya Durdurma/Başlatma

`/admin` → **📢 Reklamlar** → kampanya seçin → **⏸️ Pasif Et** veya **▶️ Aktif Et**

---

## Teslimat Sorunları

### Teslimat Başarısız Olursa

1. Sipariş detayına gidin
2. **🔄 Teslimatı Yeniden Dene** seçin
3. Eğer sorun devam ederse:
   - Telegram kullanıcısının botu engellemediğinden emin olun
   - Stok kodlu ürünlerde stok durumunu kontrol edin
   - Dosya teslimatlarında dosya ID'sinin geçerli olduğunu kontrol edin

### Teslimat Logları

Her teslimat girişimi `DeliveryLog` tablosuna kaydedilir. Admin web'de sipariş detayında sonuç görülebilir.

---

## Destek ve Yardım

Destek için: `/admin` → **⚙️ Ayarlar** → **🆘 Destek**

---

## Güvenlik Notları

- Yönetici paneline erişim `OWNER_TELEGRAM_ID` ile sınırlıdır
- Tüm yönetici eylemleri `AuditLog` tablosuna kaydedilir
- Sipariş ödeme onayı loglanır
- Stok değişiklikleri loglanır