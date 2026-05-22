# 🐾 Para Panteri Store Bot

> Telegram tabanlı dijital ürün mağazası — Stripe & USDT TRC20 ödeme, anında teslimat.

![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue)
![Node](https://img.shields.io/badge/Node.js-22+-green)
![Prisma](https://img.shields.io/badge/Prisma-6.19-cyan)
![Fastify](https://img.shields.io/badge/Fastify-v5-orange)

---

## ✨ Özellikler

| Alan | Destek |
|------|--------|
| **Ödeme** | Stripe Checkout · USDT TRC20 (Tron) |
| **Teslimat** | Anında metin · Dosya · Stok kodlu ürün |
| **Admin** | Web dashboard + Telegram bot |
| **Reklam** | Zamanlı grup kampanyaları |
| **Güvenlik** | Token auth · Audit log · Kill switch'ler |
| **İzleme** | Health endpoints · Prometheus metrics |
| **Incident** | Dahili incident takip sistemi |

---

## 🏗️ Mimari

```
┌─────────────────────────────────────────────────────────┐
│                     Customer Telegram Bot                │
└─────────────────────┬───────────────────────────────────┘
                      │ Telegram
┌─────────────────────▼───────────────────────────────────┐
│                        Fastify API                       │
│  POST /api/v1/orders  ·  Stripe webhook  ·  Crypto scan  │
└──────┬─────────────────┬──────────────────┬───────────┘
       │                 │                  │
   PostgreSQL        Redis              Worker
   (Prisma)         (BullMQ)        (delivery,crypto,
                                      ads,cleanup)
                      │
          ┌───────────┴───────────┐
          │    Admin Web (React)   │  ← /admin/incidents, /admins
          └───────────────────────┘
```

**Uygulamalar**
```
apps/
├── api/          Fastify REST API (port 8100)
├── bot/          Müşteri + Admin Telegram botları
├── worker/       BullMQ job worker (teslimat, ödeme, reklam)
└── admin-web/    React admin dashboard (port 4100)
```

**Paketler**
```
packages/
├── config/       Zod env validation + tüm env tipleri
├── db/           Prisma client singleton + servisler
└── shared/       Paylaşılan tipler, şemalar, sabitler
```

---

## 🚀 Hızlı Başlangıç

### Gereksinimler
- Node.js 22+ · pnpm 9+ · Docker · PostgreSQL 16+ · Redis 7+

```bash
# 1. Bağımlılıklar
pnpm install

# 2. .env dosyası
cp .env.example .env
# .env → BOT_TOKEN, DATABASE_URL, REDIS_URL, STRIPE_SECRET_KEY, BOT_USERNAME

# 3. Veritabanı
pnpm --filter @parapanteri/db migrate deploy

# 4. Başlat
docker compose -f infra/docker/docker-compose.yml up -d
pnpm dev
```

### Üretim Dağıtımı

```bash
# Build
pnpm build

# Çalıştır
docker compose -f infra/docker/docker-compose.prod.yml --env-file .env.production up -d

# Sağlık kontrolü
curl http://localhost:8100/ready | jq .
```

---

## ⚙️ Ortam Değişkenleri

### Zorunlu
| Değişken | Açıklama |
|----------|----------|
| `BOT_TOKEN` | Telegram bot token |
| `DATABASE_URL` | PostgreSQL connection string |
| `REDIS_URL` | Redis connection string |
| `JWT_SECRET` | Min 32 karakter gizli anahtar |

### Ödeme
| Değişken | Açıklama |
|----------|----------|
| `STRIPE_SECRET_KEY` | Stripe live/test secret |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook imzası |
| `CRYPTO_TRC20_USDT_ADDRESS` | USDT TRC20 cüzdan adresi |
| `TRON_API_KEY` | Tron API anahtarı |

### Üretim Kill Switch'leri
| Değişken | Varsayılan | Açıklama |
|----------|-----------|----------|
| `DISABLE_BUYING` | `false` | Tüm alışverişi durdurur |
| `DISABLE_STRIPE` | `false` | Stripe ödemelerini kapatır |
| `DISABLE_CRYPTO` | `false` | Kripto ödemeleri kapatır |
| `DISABLE_ADS` | `false` | Reklam kampanyalarını durdurur |
| `DISABLE_DELIVERY_AUTO_RETRY` | `false` | Teslimat auto-retry'yi kapatır |
| `MAX_SINGLE_ORDER_AMOUNT` | `999999` | Tek sipariş USD limiti |

---

## 🧪 Test

```bash
pnpm typecheck   # Tüm tipler kontrol edilir
pnpm test        # 342 test çalışır (18 dosya)
pnpm build       # Tüm uygulamalar build edilir
```

---

## 📊 Doğrulama Sonuçları

| Test | Durum |
|------|-------|
| `pnpm typecheck` | ✅ 7/7 paket |
| `pnpm test` | ✅ 342/342 test |
| `pnpm build` | ✅ Tüm uygulamalar |
| Docker compose config | ✅ Geçerli |

---

## 📁 Proje Yapısı

```
para-panteri-store-bot/
├── apps/
│   ├── api/              Fastify REST API
│   ├── bot/              Telegram bot (grammY)
│   ├── worker/           BullMQ job worker
│   └── admin-web/        React admin panel
├── packages/
│   ├── config/          Zod env validation
│   ├── db/               Prisma ORM
│   └── shared/           Paylaşılan tipler
├── docs/
│   ├── product/          Ürün belgeleri (01-26)
│   └── deployment/       Dağıtım rehberleri
├── final_launch_audit/   NO-GO ve audit raporları
├── infra/docker/         Docker compose dosyaları
└── scripts/              Operasyonel scriptler
```

---

## 📖 Belgeler

| # | Belge | Açıklama |
|---|-------|----------|
| 22 | [Private Pilot Runbook](docs/product/22_PRIVATE_PILOT_RUNBOOK.md) | Pilot operasyon rehberi |
| 23 | [Public Production Runbook](docs/product/23_PUBLIC_PRODUCTION_RUNBOOK.md) | Üretim dağıtım rehberi |
| 24 | [Incident Response](docs/product/24_INCIDENT_RESPONSE.md) | Olay müdahale playbook'ları |
| 25 | [Refund & Manual Settlement](docs/product/25_REFUND_AND_MANUAL_SETTLEMENT.md) | Manuel ödeme settlement rehberi |
| 26 | [Admin Management Guide](docs/product/26_ADMIN_MANAGEMENT_GUIDE.md) | Admin yönetimi |

---

## 🔒 Güvenlik

- **Admin auth**: JWT token + Telegram login kodu
- **RBAC**: OWNER / ADMIN / STAFF roller
- **Rate limiting**: Global + per-route limit'ler
- **Webhook verification**: Stripe signature doğrulama
- **Audit log**: Tüm admin aksiyonları loglanır
- **Kill switch'ler**: Acil durdurma mekanizmaları

---

## ⚠️ NO-GO Durumları (Çözüldü)

| # | Sorun | Durum |
|---|-------|-------|
| NG-1 | Rate limiting yok | ✅ Çözüldü |
| NG-2 | Stock orphan recovery yok | ✅ Çözüldü |
| NG-3 | Stripe webhook fail-fast yok | ✅ Çözüldü |
| NG-4 | BOT_USERNAME validation yok | ✅ Çözüldü |

---

## 📝 Lisans

Proprietary — Tüm hakları saklıdır.