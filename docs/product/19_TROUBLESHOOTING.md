# Sorun Giderme Rehberi (Troubleshooting)

Sisteminizde olusabilecek sik sorunlar ve cozumleri asagida listelenmistir. Her sorun icin belirtilen adimlari sirasyla takip edin.

---

## Sorun #1: Bot /start Komutuna Yanit Vermiyor

### Belirti
Kullanici Telegram'da `/start` yaziyor ama bot yanit vermiyor. Mesaj iletilmis gorunuyor ama yanit gelmiyor.

### Muhtemel Nedenler

1. **Bot token yanlis veya suresi dolmus**
   - `.env.production` dosyasinda `BOT_TOKEN` yanlis veya bot @BotFather'dan banlanmis olabilir.

2. **Bot container durmus**
   - Container dogru calismiyor olabilir.

3. **Telegram API erisim sorunu**
   - Sunucu internetinden Telegram'a erisilemiyor olabilir.

### Kontrol ve Cozum

```bash
# 1. Bot container calisiyor mu kontrol et
docker ps | grep parapanteri_bot

# Container durmus veya cikmis ise:
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production up -d bot

# 2. Bot loglarini incele
docker logs parapanteri_bot 2>&1 | tail -30

# 3. Bot token gecerli mi kontrol et
# https://api.telegram.org/bot<TOKEN>/getMe adresine istek at
curl -s "https://api.telegram.org/bot${BOT_TOKEN}/getMe" | jq .

# 4. Telegram API'ye erisim var mi
curl -s -o /dev/null -w "%{http_code}" https://api.telegram.org
```

### Sonuc
Bot calisiyor gorunuyor ama hala yanit vermiyorsa: botun yonettici ile iletisime gecin. Muhtemelen token yenilenmis veya bot banlanmis olabilir.

---

## Sorun #2: Stripe Odeme Calismiyor

### Belirti
Musteri "Kart ile Ode" butonuna tikliyor ama odeme sayfasi acilmniyor veya hata aliniyor.

### Muhtemel Nedenler

1. **Stripe webhook URL'si yanlis**
   - Stripe panelinde webhook URL'si yanlis veya ulasilamiyor.

2. **Test mode aktif** (yanlislikla test key kullanilmis)
   - `STRIPE_SECRET_KEY` test key olarak kalmis.

3. **Webhook secret yanlis**
   - `STRIPE_WEBHOOK_SECRET` yanlis girilmis.

4. **API base URL yanlis**
   - `PUBLIC_BASE_URL` veya `API_BASE_URL` yanlis.

### Kontrol ve Cozum

```bash
# 1. Stripe webhook URL'sini kontrol et
# Stripe Dashboard > Developers > Webhooks
# URL: https://sizin-domain.com/api/v1/webhooks/stripe

# 2. Webhook'un erisilebilirligini test et
curl -s -X POST https://sizin-domain.com/api/v1/webhooks/stripe \
  -H "Content-Type: application/json" \
  -d '{"type":"checkout.session.completed","fake":true}'

# 3. .env.production dosyasinda Stripe ayarlarini kontrol et
grep STRIPE .env.production

# 4. Stripe test modunda mi kontrol et
# STRIPE_SECRET_KEY sk_test_ ile basliyorsa test modu
# sk_live_ ile basliyorsa canlı mod
```

### Stripe Webhook Test

```bash
# Stripe CLI ile local webhook testi
stripe listen --forward-to localhost:8100/api/v1/webhooks/stripe

# Webhook eventlerini izle
stripe trigger checkout.session.completed
```

### En Sik Yapilan Hatalar

- Webhook URL'si `http://localhost` kullaniliyor - bu calismaz
- Webhook secret `whsec_` ile baslamiyor
- HTTPS yok - Stripe webhook'lar icin HTTPS zorunlu

---

## Sorun #3: Kripto Odeme Tespit Edilmiyor

### Belirti
Musteri USDT gonderdi ama siparis durumu "Beklemede" olarak kalyor. Odeme onaylanmiyor.

### Muhtemel Nedenler

1. **TronGrid API anahtari yanlis veya suresi dolmus**
   - `TRON_API_KEY` yanlis veya limit dolmus.

2. **Cuzdan adresi yanlis**
   - `CRYPTO_TRC20_USDT_ADDRESS` yanlis girilmis.

3. **Worker calismiyor**
   - Crypto tarama isleri worker uzerinden yapiliyor.

4. **Confirmations yetersiz**
   - Muhtemelen 19 confirmations bekleniyor ama yetersiz.

### Kontrol ve Cozum

```bash
# 1. Worker calisiyor mu kontrol et
docker ps | grep parapanteri_worker

# 2. Worker loglarinda kripto tarama mesajlarini kontrol et
docker logs parapanteri_worker 2>&1 | grep -i crypto

# 3. TronGrid API'ye erisim test et
curl -s "https://api.trongrid.io/v1/contracts/{adres}/transactions" \
  -H "TRON-PRO-API-KEY: ${TRON_API_KEY}" | jq .

# 4. Cuzdan adresinin dogru agda oldugunu kontrol et
# TronScan uzerinden adresi kontrol edin

# 5. CRYPTO_TRC20_USDT_ADDRESS dogru mu kontrol et
grep CRYPTO_TRC20 .env.production
```

### Kripto Tarama Interval'i

```bash
# Tarama araligi cok uzun mu kontrol et
grep CRYPTO_SCAN .env.production
# CRYPTO_SCAN_INTERVAL_SECONDS=30 (veya daha dusuk olmali)

# Interval'i azaltmak icin .env.production dosyasini duzenle
# Sonra worker'i yeniden baslat
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production restart worker
```

---

## Sorun #4: Odeme Sonrasi Teslimat Yapilmadi

### Belirti
Stripe odemesi basarili oldu, siparis "Odendi" olarak isaretlendi ama urun musteriye ulasmadi.

### Muhtemel Nedenler

1. **Teslimat turu yanlis yapilandirilmis**
   - Urunun `deliveryType` ayari eksik veya yanlis.

2. **Delivery worker calismiyor**
   - Delivery isleri worker uzerinden yapiliyor.

3. **Stok yok (STOCK_POOL urunleri icin)**
   - Stoklu urunlerde kod yoksa teslimat yapilamaz.

### Kontrol ve Cozum

```bash
# 1. Siparis detayini kontrol et
docker exec -it parapanteri_postgres psql -U parapanteri_user -d parapanteri_db \
  -c "SELECT id, public_order_no, status, delivery_status FROM orders WHERE public_order_no = 'SIPARIS_NO';"

# 2. Delivery loglarini kontrol et
docker exec -it parapanteri_postgres psql -U parapanteri_user -d parapanteri_db \
  -c "SELECT * FROM delivery_logs WHERE order_id = 'ORDER_ID';"

# 3. Urunun deliveryType ayarini kontrol et
docker exec -it parapanteri_postgres psql -U parapanteri_user -d parapanteri_db \
  -c "SELECT id, title, delivery_type FROM products;"

# 4. Stoklu urunse stok kontrol et
docker exec -it parapanteri_postgres psql -U parapanteri_user -d parapanteri_db \
  -c "SELECT product_id, status, count(*) FROM stock_items WHERE product_id = 'URUN_ID' GROUP BY status;"
```

### Manuel Teslimat Tetikleme

```bash
# Admin API ile manuel teslimat
curl -X POST http://localhost:8100/api/v1/admin/delivery/{orderId}/execute \
  -H "Content-Type: application/json"

# veya veritabanindan manuel isaretle
docker exec -it parapanteri_postgres psql -U parapanteri_user -d parapanteri_db \
  -c "UPDATE orders SET delivery_status = 'DELIVERED' WHERE id = 'ORDER_ID';"
```

---

## Sorun #4b: Teslimat Durumu "BASARISIZ" veya "MANUEL INCELEME"

### Belirti
Siparis "Odendi" olarak gorunuyor ama teslimat basarisiz oldu. Musteri urunune erisemiyor.

### Muhtemel Nedenler

1. **Telegram API hatasi**
   - Telegram'a mesaj gonderilemedi (rate limit, bot ban, ag sorunu).

2. **FILE_DELIVERY urunu icin file_id eksik**
   - Urun "Dosya" tipinde ama Telegram file_id atanmamis.

3. **Maksimum retry asildi**
   - 5 otomatik deneme ve 5 manuel deneme sonrasi siparis "MANUEL INCELEME" durumuna gecti.

4. **STOCK_POOL urununde stok tukendi**
   - Teslimat sirasinda mevcut kod kalmadi.

### Teslimat Durumlarini Kontrol Etme

```bash
# Siparisin teslimat durumunu gore
docker exec -it parapanteri_postgres psql -U parapanteri_user -d parapanteri_db \
  -c "SELECT public_order_no, status, delivery_status, delivery_retry_count FROM orders WHERE public_order_no = 'SIPARIS_NO';"

# Teslimat loglarini incele (hata mesajlari [REDACTED] olarak gizlenmistir)
docker exec -it parapanteri_postgres psql -U parapanteri_user -d parapanteri_db \
  -c "SELECT status, message, retry_count, last_error, created_at FROM delivery_logs WHERE order_id = 'ORDER_ID' ORDER BY created_at DESC;"

# Stok durumunu kontrol et (STOCK_POOL urunleri icin)
docker exec -it parapanteri_postgres psql -U parapanteri_user -d parapanteri_db \
  -c "SELECT id, status, reserved_order_id FROM stock_items WHERE product_id = 'URUN_ID';"
```

### Teslimat Durumu Donusumleri

| Durum | Anlami | Cozum |
|-------|--------|-------|
| `READY` | Odeme onaylandi, teslimat bekliyor | Bekle veya manuel tetikle |
| `PROCESSING` | Teslimat islemde | Biraz bekleyin |
| `DELIVERED` | Basariyla teslim edildi | Tamamlandi |
| `FAILED` | Telegram hatasi, tekrar denenebilir | Admin retry butonu |
| `NEEDS_MANUAL_REVIEW` | Maksimum retry asildi | Admin manuelmudahale gerekli |

### Manuel Retry (Basarili Durumlarda)

```bash
# Admin API ile retry
curl -X POST http://localhost:8100/api/v1/admin/orders/{orderId}/retry-delivery \
  -H "Content-Type: application/json"

# Not: Max 5 retry hakki var. Bu sayiya ulasilinca siparis
# NEEDS_MANUAL_REVIEW durumuna gecer ve admin mudahalesi gerekir.
```

### FILE_DELIVERY Urununde file_id Kontrolu

```bash
# file_id atanmis mi kontrol et
docker exec -it parapanteri_postgres psql -U parapanteri_user -d parapanteri_db \
  -c "SELECT p.id, p.title, p.delivery_type, dc.file_telegram_file_id
      FROM products p
      LEFT JOIN product_delivery_configs dc ON dc.product_id = p.id
      WHERE p.delivery_type = 'FILE_DELIVERY';"

# file_id bos ise urun duzenleyiciden girilmesi gerekir
# file_id Telegram bot'a ozel bir degerdir - baska botunkiler calismaz
```

---

## Sorun #5: Admin Paneli (/admin) Erisimi Reddedildi

### Belirti
Telegram'da `/admin` yaziyor ama "⛔ Bu islem icin admin yetkisi gereklidir" mesaji aliniyor.

### Muhtemel Nedenler

1. **Telegram ID admin listesinde yok**
   - `ADMIN_TELEGRAM_IDS` veya `OWNER_TELEGRAM_ID` icinde bu ID yok.

2. **AdminUser veritabaninda kayitli degil**
   - Admin panelden eklenmemis.

3. **Admin pasif durumda**
   - `is_active = false` olarak isaretlenmis.

### Kontrol ve Cozum

```bash
# 1. Kendi Telegram ID'nizi ogrenin
# @userinfobot veya @getidsbot kullanarak ID'nizi ogrenin

# 2. .env.production dosyasinda ID'leri kontrol edin
grep TELEGRAM .env.production

# 3. Veritabaninda admin kaydi var mi kontrol edin
docker exec -it parapanteri_postgres psql -U parapanteri_user -d parapanteri_db \
  -c "SELECT telegram_user_id, display_name, role, is_active FROM admin_users;"

# 4. Yeni admin ekleme
docker exec -it parapanteri_postgres psql -U parapanteri_user -d parapanteri_db \
  -c "INSERT INTO admin_users (id, telegram_user_id, display_name, role, is_active, created_at, updated_at) VALUES (gen_random_uuid(), 'TAM_TELEGRAM_ID', 'Admin Name', 'ADMIN', true, NOW(), NOW());"
```

---

## Sorun #6: Veritabani Baglanti Hatalari

### Belirti
API yanit vermiyor veya "database connection error" hatasi aliniyor.

### Muhtemel Nedenler

1. **PostgreSQL container durmus**
   - Container hata vermis veya durmus.

2. **Baglanti bilgileri yanlis**
   - `DATABASE_URL` yanlis veya format hatali.

3. **Baglanti havuzu dolmus**
   - Cok fazla baglanti acti, limit asildi.

### Kontrol ve Cozum

```bash
# 1. PostgreSQL container calisiyor mu
docker ps | grep parapanteri_postgres

# Container calismiyorsa baslat
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production up -d postgres

# 2. PostgreSQL healthy mi
docker inspect --format='{{.State.Health.Status}}' parapanteri_postgres

# 3. Veritabanina baglanabiliyor mu
docker exec -it parapanteri_postgres psql -U parapanteri_user -d parapanteri_db -c "SELECT 1;"

# 4. DATABASE_URL formatini kontrol et
grep DATABASE .env.production
# Format: postgresql://user:password@host:port/dbname

# 5. Connection sayisini kontrol et
docker exec -it parapanteri_postgres psql -U parapanteri_user -d parapanteri_db \
  -c "SELECT count(*) FROM pg_stat_activity;"
```

### PostgreSQL'i Yeniden Baslatma

```bash
# PostgreSQL'i guvenli sekilde yeniden baslat
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production restart postgres

# Veritabani tamamen yeniden baslat (VERI KAYBI OLABILIR - dikkat!)
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production down -v postgres
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production up -d postgres
```

---

## Sorun #7: Redis Baglanti Hatalari

### Belirti
Bot veya worker "Redis connection error" hatasi veriyor. Isler isleme alinmiyor.

### Muhtemel Nedenler

1. **Redis container durmus**
   - Redis hata vermis veya durmus.

2. **Sifre yanlis**
   - `REDIS_PASSWORD` yanlis veya Redis config ile uyumsuz.

3. **Port cakismasi**
   - Baska bir servis 6379 portunu kullaniyor.

### Kontrol ve Cozum

```bash
# 1. Redis container calisiyor mu
docker ps | grep parapanteri_redis

# 2. Redis healthy mi
docker inspect --format='{{.State.Health.Status}}' parapanteri_redis

# 3. Redis'e ping at
docker exec -it parapanteri_redis redis-cli -a "${REDIS_PASSWORD}" ping

# 4. REDIS_URL formatini kontrol et
grep REDIS .env.production
# Format: redis://:password@host:6379

# 5. Redis loglarini kontrol et
docker logs parapanteri_redis 2>&1 | tail -20
```

### Redis'i Yeniden Baslatma

```bash
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production restart redis
```

---

## Sorun #8: Nginx 502 Bad Gateway

### Belirti
Tarayicida "502 Bad Gateway" hatasi aliniyor. Web sitesi acilmiyor.

### Muhtemel Nedenler

1. **API container calismiyor**
   - Nginx arkasindaki API hizmeti durmus.

2. **Port yanlis yonlendirme**
   - Nginx yanlis porta yonlendiriyor.

3. **Nginx yanlis config**
   - Proxy config hatali.

### Kontrol ve Cozum

```bash
# 1. API container calisiyor mu
docker ps | grep parapanteri_api

# 2. API'ye direkt erisilebiliyor mu
curl -s http://localhost:8100/health

# 3. Nginx loglarini kontrol et
docker logs nginx 2>&1 | tail -30
# veya
tail -f /var/log/nginx/error.log

# 4. Nginx config dosyasini kontrol et
cat /etc/nginx/sites-enabled/parapanteri.conf

# Ornek nginx config:
# location / {
#     proxy_pass http://parapanteri_api:8100;
# }
```

### Cozum

```bash
# API'yi yeniden baslat
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production restart api

# Nginx config test et
nginx -t

# Nginx'i yeniden yukle
nginx -s reload
```

---

## Sorun #9: Docker Container Surekli Yeniden Basliyor

### Belirti
Bir container baslatildiktan sonra hemen duruyor veya yeniden basliyor. "Restarting" durumu.

### Muhtemel Nedenler

1. **Uygulama hatasi**
   - Kod iceisinde crash veya unhandled exception.

2. **Bellek yetersizligi**
   - OOM (Out of Memory) nedeniyle kill ediliyor.

3. **Volume veya dosya izinleri**
   - Uygulama gerekli dosyalara erisemiyor.

4. **Yanlis environment degiskenleri**
   - Uygulama baslamak icin gerekli degiskenler eksik.

### Kontrol ve Cozum

```bash
# 1. Container durumunu ve restart count'u gor
docker ps -a | grep parapanteri

# Ornek cikti:
# parapanteri_api        Restarting   Up Less than a second   0.0.0.0:8100->8100/tcp

# 2. Container loglarini incele (son kapanma nedenini gormek icin)
docker logs parapanteri_api 2>&1 | tail -50

# 3. Bellek kullanimini kontrol et
docker stats --no-stream

# 4. Sistem bellegi
free -h

# 5. Disk alani kontrol et
df -h

# 6. Container icinde environment degiskenlerini kontrol et
docker exec parapanteri_api env | sort
```

### Muhtemel Cozumler

```bash
# Bellek sikintisi varsa: swap ekle veya container memory limitini artir
# docker-compose.yml'de:
# services:
#   api:
#     deploy:
#       resources:
#         limits:
#           memory: 1G

# Environment degiskeni eksikse: .env.production dosyasini kontrol et
grep -E "DATABASE_URL|REDIS_URL|BOT_TOKEN" .env.production
```

---

## Hata Kodu Referansi

| Kod / Mesaj | Anlami | Cozum |
|-------------|--------|-------|
| `ECONNREFUSED` | Port veya servis yanit vermiyor | Servis calisiyor mu kontrol et |
| `ETIMEDOUT` | Baglanti zaman asimina ugradi | Ag durumunu kontrol et |
| `ENOTFOUND` | Host adresi cozulemedi | DNS ayarlarini kontrol et |
| `Authentication failed` | Veritabani sifresi yanlis | Sifreyi kontrol et |
| `Connection refused` | Port dinlenmiyor | Servis baslatilmamis |
| `ENOMEM` | Bellek yetersiz | Container yeniden baslat |

---

## Acil Destek Durumlari

Eger yukaridaki adimlar sorununuzu cozmezse:

1. **Loglari toplayin:**
   ```bash
   docker logs parapanteri_api > api_logs.txt 2>&1
   docker logs parapanteri_bot > bot_logs.txt 2>&1
   docker logs parapanteri_worker > worker_logs.txt 2>&1
   ```

2. **Sistem durumunu kaydedin:**
   ```bash
   docker ps > container_status.txt
   docker stats --no-stream > resource_usage.txt
   ```

3. **Destek ekibine gonderin** - siparis numaranizi ve olusturma zamanini belirtmeyi unutmayin.

---

## Hizli Kontrol Listesi

```
[ ] Container'lar calisiyor mu?     -> docker ps
[ ] Health endpoint donuyor mu?     -> curl localhost:8100/health
[ ] Readiness kontrolu              -> curl localhost:8100/ready
[ ] Veritabani erisilebiliyor mu?   -> docker exec -it parapanteri_postgres psql -U parapanteri_user -d parapanteri_db -c "SELECT 1;"
[ ] Redis erisilebiliyor mu?        -> docker exec -it parapanteri_redis redis-cli ping
[ ] Son loglarda hata var mi?        -> docker logs parapanteri_api 2>&1 | grep -i error
[ ] Yeterli disk alani var mi?       -> df -h
[ ] Yeterli bellek var mi?           -> free -h
[ ] Worker heartbeat var mi?         -> docker exec -it parapanteri_redis redis-cli GET worker:heartbeat
[ ] Kuyrukta bekleyen is var mi?     -> curl localhost:8100/metrics | grep queue_depth
```

### Yeni Observability Endpointleri

```bash
# Liveness
curl localhost:8100/health

# Full readiness (Redis dahil)
curl localhost:8100/ready

# Admin system status (yetki gerekli)
# Token ile: Admin panel > System Status sayfasi
curl -H "Authorization: Bearer <token>" localhost:8100/admin/system/status

# Prometheus metrikleri
curl localhost:8100/metrics
```