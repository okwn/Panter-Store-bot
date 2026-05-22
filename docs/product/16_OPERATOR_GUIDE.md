# Server Operator Guide (Operatör Rehberi)

Bu belge, Para Panteri mağaza botu sistemininGuncel operatorleri icin hazirlanmisti. Uretim ortaminda calisan tum hizmetleri yonetmek, izlemek ve sorun gidermek icin gereken tum bilgileri icerir.

---

## 1. Hizmet Durumu Izleme

### 1.1 Tum Calisan Container'lari Gormek

```bash
# Tum docker container'larini listele (durum dahil)
docker ps

# Sadece bu projenin container'larini goster
docker ps --filter "name=parapanteri"

# Container'larin durumunu tablo olarak goster
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
```

Ornek cikti:
```
NAME                    STATUS          PORTS
parapanteri_postgres    Up (healthy)    5433->5432/tcp
parapanteri_redis       Up (healthy)    6380->6379/tcp
parapanteri_api         Up (healthy)    0.0.0.0:8100->8100/tcp
parapanteri_bot         Up (running)    -
parapanteri_worker      Up (running)    -
parapanteri_admin_web   Up (healthy)    -
```

### 1.2 Tek Bir Hizmetin Logs'unu İzlemek

```bash
# API loglari (canli takip)
docker logs -f parapanteri_api

# Son 100 satiri goster
docker logs --tail 100 parapanteri_bot

# Belirli bir zaman araliginda loglari goster
docker logs --since "2026-05-22T10:00:00" parapanteri_worker

# Hata satirlarini filtrele
docker logs parapanteri_api 2>&1 | grep -i error

# Timestamp ile loglari goster
docker logs --timestamps parapanteri_api | tail -50
```

### 1.3 Hizmet Yeniden Baslatma

```bash
# Tek bir hizmeti yeniden baslat
docker restart parapanteri_api
docker restart parapanteri_bot
docker restart parapanteri_worker

# Butun sistemi yeniden baslat (sirasiyla, saglik kontrolleri ile)
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production restart

# Butun sistemi tamamen durdurup baslat
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production down
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production up -d
```

### 1.4 Hizmet Durumu Kontrolu

```bash
# Container icinde healthcheck calistir
docker inspect --format='{{.State.Health.Status}}' parapanteri_api
docker inspect --format='{{.State.Health.Status}}' parapanteri_postgres

# Tum container'larin health durumlarini goster
docker ps --format "{{.Names}}: {{.Status}}" | grep -v Up
```

---

## 2. Health Endpoint Kontrolleri

### 2.1 API Health Check

```bash
# Temel saglik kontrolu
curl -s http://localhost:8100/health | jq .

# Donen yanit ornegi:
# {
#   "status": "ok",
#   "services": {
#     "db": "connected"
#   }
# }

# "degraded" donuyorsa veritabani baglantisi sorunu var demektir

# readiness endpoint
curl -s http://localhost:8100/ready | jq .
```

### 2.2 Health, Ready ve System Status Endpointleri

```bash
# Liveness — hizmetin ayakta olup olmadigini kontrol eder
curl -s http://localhost:8100/health | jq .

# Donen yanit ornegi:
# { "status": "ok", "timestamp": "2026-05-22T10:00:00.000Z" }

# Readiness — DB, Redis ve temel yapilandirmalari kontrol eder
curl -s http://localhost:8100/ready | jq .

# Donen yanit ornegi:
# {
#   "ready": true,
#   "checks": { "db": "ok", "redis": "ok", "botToken": "ok" },
#   "timestamp": "2026-05-22T10:00:00.000Z"
# }
# ready=false donerse hangi servisin sorunlu oldugunu "checks" icinde gorun

# Sistem durumu (admin yetkisi gerektirir)
curl -s -H "Authorization: Bearer <token>" http://localhost:8100/admin/system/status | jq .

# Donen yanit: db/redis durumu, kuyruk derinlikleri, worker heartbeat,
# Stripe/crypto/bot yapilandirmasi, metrikler, son basarisiz teslimatlar,
# son inceleme bekleyen odemeler

# Prometheus metrikleri (dahili kullanım)
curl -s http://localhost:8100/metrics | head -50

# Metrikler: orders_created_total, payments_confirmed_total,
# payments_failed_total, deliveries_success_total, deliveries_failed_total,
# crypto_scans_total, ad_posts_success_total, ad_posts_failed_total,
# kuyruk derinlikleri (queue_depth_delivery_waiting, vb.)
```

### 2.3 Veritabani Baglantisi Kontrolu

```bash
# PostgreSQL'e baglan ve sorgu calistir
docker exec -it parapanteri_postgres psql -U parapanteri_user -d parapanteri_db -c "SELECT 1;"

# Veritabani boyutunu goster
docker exec -it parapanteri_postgres psql -U parapanteri_user -d parapanteri_db -c "SELECT pg_database_size('parapanteri_db');"

# Aktif baglanti sayisini goster
docker exec -it parapanteri_postgres psql -U parapanteri_user -d parapanteri_db -c "SELECT count(*) FROM pg_stat_activity;"

# Yavas sorgulari izle
docker exec -it parapanteri_postgres psql -U parapanteri_user -d parapanteri_db -c "SELECT pid, now() - query_start AS duration, query FROM pg_stat_activity WHERE state = 'active' AND now() - query_start > interval '5 seconds';"
```

### 2.3 Redis Baglantisi Kontrolu

```bash
# Redis'e ping at
docker exec -it parapanteri_redis redis-cli -a $(grep REDIS_PASSWORD .env.production | cut -d'=' -f2) ping

# Redis bilgilerini goster
docker exec -it parapanteri_redis redis-cli -a $(grep REDIS_PASSWORD .env.production | cut -d'=' -f2) info

# Tuketilen bellek
docker exec -it parapanteri_redis redis-cli -a $(grep REDIS_PASSWORD .env.production | cut -d'=' -f2) info memory

# Broker durumu (worker queue)
docker exec -it parapanteri_redis redis-cli -a $(grep REDIS_PASSWORD .env.production | cut -d'=' -f2) info clients
```

---

## 3. Log Analizi

### 3.1 Uygulama Loglarini Okuma

```bash
# API uygulama loglari
docker logs parapanteri_api 2>&1 | tail -f

# Bot loglari
docker logs parapanteri_bot 2>&1 | tail -f

# Worker loglari
docker logs parapanteri_worker 2>&1 | tail -f

# Tum hizmetlerin loglarini ayni anda izle
docker logs -f parapanteri_api &
docker logs -f parapanteri_bot &
docker logs -f parapanteri_worker
```

### 3.2 Hata Loglarini Filtreleme

```bash
# Son 1 saatteki hatalari goster
docker logs --since "1h" parapanteri_api 2>&1 | grep -E "error|Error|ERROR|fatal|FATAL|exception|Exception"

# Belirli bir siparis numarasina ait loglari bul
docker logs parapanteri_api 2>&1 | grep -i "ORDER-123"

# Belirli bir musterinin loglarini bul
docker logs parapanteri_bot 2>&1 | grep -i "telegram_id_123456789"
```

### 3.3 Sistem Kaynak Kullanimi

```bash
# Container CPU/RAM kullanimi
docker stats parapanteri_api parapanteri_bot parapanteri_worker parapanteri_postgres parapanteri_redis --no-stream

# Tum container'lari izle (surekli)
docker stats --no-stream

# Disk kullanimi
docker system df

# Volume'leri goster
docker volume ls | grep parapanteri
```

---

## 4. Manuel Yedekleme

### 4.1 Veritabani Yedegi

```bash
# Canli yedekleme ((container adini ve yedek dosya adini kendi sisteminize gore ayarlayin)
docker exec parapanteri_postgres pg_dump -U parapanteri_user parapanteri_db > backup_$(date +%Y%m%d_%H%M%S).sql

# Sikistirilmis yedek
docker exec parapanteri_postgres pg_dump -U parapanteri_user -Fc parapanteri_db > backup_$(date +%Y%m%d_%H%M%S).dump

# Yedegi geri yukleme
docker exec -i parapanteri_postgres psql -U parapanteri_user -d parapanteri_db < backup_20260522_143000.sql

# S3'e yedek upload (opsiyonel, awscli gerektirir)
aws s3 cp backup_$(date +%Y%m%d).sql s3://parapanteri-backups/
```

### 4.2 Redis Veri Yedegi

```bash
# Redis RDB yedegi al
docker exec parapanteri_redis redis-cli -a $(grep REDIS_PASSWORD .env.production | cut -d'=' -f2) SAVE

# Volume'u yedekle (docker cp)
docker run --rm -v parapanteri_redisdata:/data -v $(pwd):/backup alpine tar czf /backup/redis_backup_$(date +%Y%m%d).tar.gz -C /data .
```

### 4.3 Yedek Otomasyonu (Cron)

Her gece saat 03:00'de yedek almak icin:

```bash
# Crontab duzenle
crontab -e

# Eklenen satir:
0 3 * * * docker exec parapanteri_postgres pg_dump -U parapanteri_user parapanteri_db > /backups/parapanteri_$(date +\%Y\%m\%d).sql 2>> /var/log/backup.log
```

---

## 5. Hizmet Olceklendirme

### 5.1 Worker Hizmetini Olceklendirme

```bash
# Tek bir worker container'ini yeniden baslat
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production restart worker

# Birden fazla worker replicas'i calistir (scale)
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production up -d --scale worker=3

# Sadece belirli sayida worker calistir
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production up -d --scale worker=2

# Replica sayisini kontrol et
docker ps --filter "name=parapanteri_worker"
```

### 5.2 API Hizmetini Olceklendirme

```bash
# API'yi yeniden baslat (deployment sirasinda)
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production up -d --no-deps --build api

# Rolling update yap
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production up -d --build api
docker service update --force parapanteri_api  # swarm modu kullaniliyorsa
```

---

## 6. Ortam Degiskenleri Referansi

### 6.1 Hangi Degiskenler Yeniden Baslatma Gerektirir

| Degisken | Hizmet | Yeniden Baslatma Gerekir |
|----------|--------|-------------------------|
| `STRIPE_SECRET_KEY` | api | Evet |
| `STRIPE_WEBHOOK_SECRET` | api | Evet |
| `CRYPTO_TRC20_USDT_ADDRESS` | api, worker | Evet |
| `TRON_API_KEY` | api, worker | Evet |
| `CRYPTO_SCAN_INTERVAL_SECONDS` | worker | Evet |
| `CRYPTO_PAYMENT_EXPIRY_MINUTES` | api, worker | Evet |
| `JWT_SECRET` | api | Evet |
| `JWT_EXPIRES_IN` | api | Evet |
| `ADMIN_USERNAME` | api | Evet |
| `ADMIN_PASSWORD` | api | Evet |
| `SUPPORT_CONTACT_URL` | bot | Evet |
| `API_PORT` | api | Evet |
| `LOG_LEVEL` | api, bot, worker | Hayir (hot reload) |

### 6.2 Canli Ortamda Degisken Güncelleme

```bash
# .env.production dosyasini duzenle
nano .env.production

# Degisiklikleri kaydet ve hizmetleri yeniden baslat
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production up -d --force-recreate

# Belirli bir hizmeti yeniden baslat (degisiklik uygulamak icin)
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production restart api
```

---

## 7. Sik Kullanilan Operasyonel Gorevler

### 7.1 Siparis Durumunu Manuel Olarak Degistirme

```bash
# Veritabanina gir
docker exec -it parapanteri_postgres psql -U parapanteri_user -d parapanteri_db

# Siparisi bul
SELECT id, public_order_no, status, delivery_status FROM orders WHERE public_order_no = 'ORDER_123';

# Siparisi "PAID" olarak isaretle (NOT_READY veya FAILED durumundan)
UPDATE orders SET status = 'PAID', delivery_status = 'READY' WHERE public_order_no = 'ORDER_123';

# Manuel retry sonrasi siparisi yeniden tetikle
UPDATE orders SET delivery_status = 'READY', delivery_retry_count = delivery_retry_count + 1 WHERE public_order_no = 'ORDER_123';

# Alternatif: API uzerinden
curl -X POST http://localhost:8100/api/v1/admin/orders/{orderId}/mark-paid -H "Content-Type: application/json"
```

### 7.2 Teslimat Manuel Inceleme Durumu Cozme

```bash
# NEEDS_MANUAL_REVIEW durumundaki siparisleri bul
SELECT id, public_order_no, delivery_status, delivery_retry_count FROM orders
WHERE delivery_status = 'NEEDS_MANUAL_REVIEW';

# Sorunu cozduktan sonra tekrar READY durumuna getir
UPDATE orders SET delivery_status = 'READY' WHERE id = 'ORDER_ID';

# Teslimat islemi tetikle
curl -X POST http://localhost:8100/api/v1/admin/orders/{orderId}/retry-delivery -H "Content-Type: application/json"
```

### 7.3 Stok Tahsis Sorunlarini Cozme (STOCK_POOL)

```bash
# Bir siparis icin ayrilmis (RESERVED) ama teslim EDILMEMIS stok kalemlerini bul
SELECT id, status, reserved_order_id, delivered_order_id FROM stock_items
WHERE reserved_order_id = 'ORDER_ID' AND status = 'RESERVED';

# Eger siparis iptal edildiyse ve stok henuz teslim EDILMEMIS, geri birak
UPDATE stock_items SET status = 'AVAILABLE', reserved_order_id = NULL, reserved_at = NULL
WHERE reserved_order_id = 'ORDER_ID' AND status = 'RESERVED';

# DIKKAT: Teslim edilmis (DELIVERED) stok kalemlerini geri ALMAYIN
# Eger teslim edilmiss天花 stok, teslim edilmis olarak kalmali
```

### 7.2 Stok Kodu Ekleme

```bash
# Veritabanina gir
docker exec -it parapanteri_postgres psql -U parapanteri_user -d parapanteri_db

# Urunun stock_item tablosuna kod ekle
INSERT INTO stock_items (id, product_id, content, status, created_at, updated_at)
VALUES (gen_random_uuid(), 'urun_id_here', 'KOD_BURAYA', 'AVAILABLE', NOW(), NOW());
```

### 7.3 Bot'a Manuel Mesaj Gonderme

```bash
# Bot'a test mesaji gonder (container icinden)
docker exec -it parapanteri_bot sh -c "echo 'Test mesaji' | curl -X POST 'http://localhost:8100/api/v1/admin/bot/send?chat_id=CHAT_ID'"

# Telegram API uzerinden dogrudan gonder
curl -s "https://api.telegram.org/bot${BOT_TOKEN}/sendMessage" \
  -d "chat_id=CHAT_ID&text=Mesaj_metni&parse_mode=HTML"
```

### 7.4 Admin Paneli Sifresini Sifirla

```bash
# Veritabanina gir
docker exec -it parapanteri_postgres psql -U parapanteri_user -d parapanteri_db

# Admin sifresini guncelle (hash gerekir - once yeni sifreyi hashleyin)
# veya ADMIN_PASSWORD env degiskenini guncelleyip container'i yeniden baslatin
```

### 7.5 Temizlik Gorevleri

```bash
# Bitmis container'lari temizle
docker container prune -f

# Kullanilmayan image'lari temizle
docker image prune -a -f

# Sistem genelinde temizlik
docker system prune -a -f

# Yedek diski temizle (30 gunden eski yedekleri sil)
find /backups -name "*.sql" -mtime +30 -delete
```

---

## 8. Acil Durum Durumunda

### 8.1 Tum Hizmetleri Durdurma

```bash
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production down
```

### 8.2 Veritabanina Acil Erisim

```bash
# PostgreSQL'e emergency erisim
docker exec -it parapanteri_postgres psql -U parapanteri_user -d parapanteri_db

# Root olarak gir
docker exec -it parapanteri_postgres psql -U postgres
```

### 8.3 Redis'i Fluslamak (Dikkat!)

```bash
# Tum Redis verilerini sil - dikkatli kullanin!
docker exec -it parapanteri_redis redis-cli -a $(grep REDIS_PASSWORD .env.production | cut -d'=' -f2) FLUSHALL

# Sadece belirli bir database'yi sil
docker exec -it parapanteri_redis redis-cli -a $(grep REDIS_PASSWORD .env.production | cut -d'=' -f2) FLUSHDB
```

---

## 9. Kontrol Listesi

Operatorlik yapmadan once su kontrolleri yapin:

- [ ] Tum container'lar `Up` durumunda
- [ ] Health endpoint'leri `ok` donuyor
- [ ] Veritabani baglantisi saglikli
- [ ] Redis baglantisi saglikli
- [ ] Yeterli disk alani var (`docker system df`)
- [ ] Son 24 saatte hata logu yok (`docker logs --since 24h parapanteri_api 2>&1 | grep -i error | wc -l`)
- [ ] Yedekler son 24 saatte alnmis
- [ ] Bildirimler (Stripe webhook, Telegram) akti

---

## 10. Destek ve Iletisim

Teknik sorunlar icin: [Dokumantasyon](docs/product/19_TROUBLESHOOTING.md)

Acik olmayan sorunlar icin: proje yoneticisi ile iletisime gecin.