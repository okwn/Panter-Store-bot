# Musteri Yonelimi - Para Panteri

Para Panteri Telegram botunu kullanarak nasil alisveris yapacaginizi adim adim anlatiyoruz.

---

## Musteri Yolculugu Haritasi

```
Uygulamayi Ac -> Urunlere Bak -> Urun Sec -> Odeme Yap -> Urunuu Al
     |              |              |            |            |
   /start       Urun listesi   Detaylar    Kart/Kripto   Teslimat
   karsilama      butonu         bak         onay          bildirimi
```

---

## Adim 1: Botu Baslat

Telegram uygulamanizda botu bulun ve **/start** yazin.

Karsiniza hosgeldin mesaji gelecek:

```
🐆 Para Panteri

Hos geldiniz! Ucretsiz ve guvenli odeme ile aninda teslimat imkani sunuyoruz.
```

Bu mesajin altinda ana menu butonlari olacak.

---

## Adim 2: Urunlere Bakin

Ana menude **"🛍 Urunler"** butonuna tiklayin.

Karsiniza aktif urunler listesi gelecek:

```
🛍 Urunler

📦 Telegram Hesap + Premium — 19.99 USD
📦 Steam Cüzdan Kodu — 10.00 USD
📦 Netflix Hesap — 5.99 USD
...
```

Her urunun yaninda **fiyat** da gosterilir.

---

## Adim 3: Urun Detayini Inceleyin

Begendiginiz urune tiklayin.

Karsiniza urun detay sayfasi gelecek:

```
📦 Steam Cüzdan Kodu — 10.00 USD

Aninda teslim edilen Steam cüzdan kodu.
Kodu girerek Steam hesabiniza bakiye yukleyebilirsiniz.

Fiyat: 10.00 USD

⏱ Aninda teslimat
```

Detay sayfasinda **"Kart ile Ode"** ve **"Kripto ile Ode"** butonlari olacak.

---

## Adim 4: Odeme Yontemi Secin

Iki odeme secenegi var:

### Secenek A: Kart ile Odeme (Stripe)

1. **"Kart ile Ode"** butonuna tiklayin
2. Kredi/karti bilgilerinizi Stripe guvenli ekraninda girin
3. Odeyin
4. **Basarili** olursa: Siparisiniz onaylanir

### Secenek B: Kripto ile Odeme (USDT TRC20)

1. **"Kripto ile Ode"** butonuna tiklayin
2. Karsiniza **TRC20 USDT cüzdan adresi** ve **gonderilecek tutar** gelecek
3. USDT TRC20 agi uzerinden tam tutari gonderin
4. **Onay bekleyin** - 1-5 dakika surebilir
5. Onaylandiginda **"Odeme Onaylandi"** mesaji alacaksiniz

**Onemli Uyarilar:**
- ⚠️ Sadece **USDT TRC20** gonderin. Diger tokenlar kaybolabilir.
- ⚠️ Tam tutari gonderin, eksik veya fazla gondermeyin.
- ⏱ Odeme onay suresi: 1-5 dakika (agakirliksina bagli)
- ⏱ Odeme linkinin gecerlilik suresi: 60 dakika

---

## Adim 5: Siparisinizi Kontrol Edin

Odeme yaptiktan sonra siparisinizin durumunu kontrol edebilirsiniz.

Ana menude **"📦 Siparislerim"** butonuna tiklayin.

Aktif siparisleriniz listelenecek:

```
📦 Siparislerim

#ORD-20260522-001 — Beklemede
#ORD-20260522-002 — Odendi
#ORD-20260522-003 — Teslim Edildi
```

Siparis numarasina tiklayarak detaylari gorebilirsiniz:

```
Siparis Detayi

Siparis No: #ORD-20260522-001
Urun: Steam Cüzdan Kodu — 10.00 USD
Durum: Odendi
Odeme: Kart
Tarih: 22/05/2026
Toplam: 10.00 USD
```

---

## Adim 6: Teslimat

### Aninda Teslimat (Dijital Urunler)

Odeme onaylandiktan hemen sonra urununuz Telegram uzerinden gonderilir. Bildirimini kontrol edin.

### Stoklu Urunler (Kodlar)

Odeme onaylandiktan sonra stokta kod varsa aninda gonderilir. Stok yoksa en kisa surede temin edilir.

### Siparis Durumlari

| Durum | Anlami |
|-------|--------|
| 🕐 **Beklemede** | Odemeniz bekleniyor |
| 💰 **Odendi** | Odeme alindi, teslimat bekleniyor |
| 🚀 **Teslim Edildi** | Urununuz gonderildi |

---

## Sikayet ve Destek

Bir sorun yasanirsa veya siparisiniz 24 saat icinde gelmezse:

Ana menude **"📞 Destek"** butonuna tiklayin.

Karsiniza destek bilgileri gelecek:

```
📞 Destek

Bir sorununuz mu var? Bize ulasin.

Destek: https://t.me/support
```

Telegram uzerinden destek ekibine yazin. Siparis numaranizi belirtmeyi unutmayin.

---

## Sikca Sorulan Sorular (SSS)

**S: Odeme yaptim ama siparis gelmedi.**
C: Once siparis durumunuzu kontrol edin (📦 Siparislerim). Beklemede ise odemeniz isleme alinmadi demektir. Destek ile iletisime gecin.

**S: Kripto odeyecegim, ne kadar surer?**
C: Normalde 1-5 dakika. Agakirlikseste 30 dakika kadar surebilir.

**S: Yanlis tutar gonderdim ne yapabilirim?**
C: Destek ile iletisime gecin. Siparis numaranizi ve gonderdiginiz tutari belirtin.

**S: Stokta urun yok ne olacak?**
C: En kisa surede stok temin edilir. 24 saat icinde sonuc alamazsaniz destek ile gorusun.

---

## Kisa Yol Haritasi

```
1. /start            -> Botu ac
2. 🛍 Urunler        -> Urunleri gor
3. Urune tikla       -> Detaylari incele
4. Ode butonuna tikla -> Odeme ekranina git
5. Ode               -> Bekle
6. 📦 Teslimat al    -> Islem tamam
```

---

**Guvenli alisverisler! 🐆**