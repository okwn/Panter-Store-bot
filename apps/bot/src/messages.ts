// ===== Customer Bot Messages =====
// Turkish (TR) is the default language

export const TR = {
  // ===== General =====
  BOT_NAME: 'Para Panteri Mağaza',
  LOADING: '⏳ İşleniyor...',
  ERROR_GENERIC: '⛔ Bir hata oluştu. Tekrar deneyin.',
  ERROR_PRODUCT_NOT_FOUND: '⛔ Ürün bulunamadı.',
  ERROR_ORDER_NOT_FOUND: '⛔ Sipariş bulunamadı.',
  ERROR_STOCK_EMPTY: '❌ Bu ürün tükendi.',
  ERROR_UNAUTHORIZED: '⛔ Bu işlem için yetkiniz yok.',

  // ===== Start / Welcome =====
  WELCOME_TITLE: '🐆 Para Panteri',
  WELCOME_SUBTITLE: 'Dijital ürünler için hızlı ve güvenli alışveriş',

  // ===== Main Menu =====
  MENU_PRODUCTS: '🛍 Ürünler',
  MENU_FEATURED: '⭐ Öne Çıkanlar',
  MENU_MY_ORDERS: '📦 Siparişlerim',
  MENU_SUPPORT: '🆘 Destek',

  // ===== Products =====
  PRODUCTS_TITLE: '🛍 Ürünler',
  PRODUCTS_EMPTY: '😔 Henüz satışta ürün yok.',
  PRODUCTS_PAGE: 'Sayfa {page} / {total}',
  PRODUCT_DETAIL_TITLE: 'Ürün Detayı',
  PRODUCT_PRICE: '💰 Fiyat',
  PRODUCT_STOCK_AVAILABLE: '✅ Stokta',
  PRODUCT_STOCK_LOW: '⚠️ Son birkaç!',
  PRODUCT_STOCK_OUT: '❌ Tükendi',

  // ===== Delivery Types =====
  DELIVERY_INSTANT_DIGITAL: '⚡ Anında teslimat',
  DELIVERY_FILE: '📁 Dosya gönderimi',
  DELIVERY_STOCK_CODE: '🎫 Kod teslimatı',

  // ===== Buy Flow =====
  BUY_SELECT_METHOD: 'Nasıl ödeme yapmak istersiniz?',
  BUY_CARD: '💳 Kart ile Öde',
  BUY_CRYPTO: '🪙 USDT ile Öde',
  BUY_CANCEL: '◀️ Vazgeç',
  BUY_CONFIRM: '✅ Onayla',
  BUY_GO_BACK: '◀️ Geri',

  // ===== Order Created =====
  ORDER_CREATED_TITLE: '🛒 Sipariş Oluşturuldu',
  ORDER_CREATED_DESC: 'Ürün: {product}\nTutar: {price}\n\nSipariş No: {orderNo}',

  // ===== Payment - Stripe =====
  PAYMENT_STRIPE_TITLE: '💳 Kart ile Ödeme',
  PAYMENT_STRIPE_CHECK: '🔄 Ödemeyi Kontrol Et',
  PAYMENT_STRIPE_PAY: '💳 Ödemeye Git',
  PAYMENT_STRIPE_CHECK_DESC: 'Ödeme onaylandığında siparişiniz otomatik işleme girer.',
  PAYMENT_STRIPE_NOT_CONNECTED: '⏳ Kart ödeme şu an aktif değil.',
  PAYMENT_STRIPE_EXPIRED: '❌ Ödeme süresi doldu. Yeni sipariş oluşturun.',

  // ===== Payment - Crypto =====
  PAYMENT_CRYPTO_TITLE: '🪙 USDT ile Ödeme',
  PAYMENT_CRYPTO_AMOUNT_LABEL: '💰 Gönderilecek:',
  PAYMENT_CRYPTO_ADDRESS_LABEL: '📪 Cüzdan:',
  PAYMENT_CRYPTO_TIME_LABEL: '⏱️ Süre:',
  PAYMENT_CRYPTO_ORDER_NO: 'Sipariş No:',
  PAYMENT_CRYPTO_NETWORK_NOTE: '⚠️ Sadece USDT TRC20 gönderin. Diğer tokenlar kaybolur!',
  PAYMENT_CRYPTO_CHECK: '🔄 Kontrol Et',
  PAYMENT_CRYPTO_NOT_CONNECTED: '⏳ Kripto ödeme şu an aktif değil.',
  PAYMENT_CRYPTO_EXPIRED: '❌ Ödeme süresi doldu. Yeni sipariş oluşturun.',
  PAYMENT_CRYPTO_PENDING: '⏳ Ödemeniz kontrol ediliyor...',
  PAYMENT_CRYPTO_PLEASE_WAIT: 'Lütfen bekleyin, ödemenizi doğruluyoruz.',

  // ===== Order Status =====
  ORDER_STATUS_PAID: '✅ Ödeme onaylandı!',
  ORDER_STATUS_DELIVERED: '📦 Siparişiniz teslim edildi.',
  ORDER_STATUS_PENDING: '⏳ Ödeme bekleniyor',
  ORDER_STATUS_PENDING_DESC: 'Siparişiniz oluşturuldu. Ödemeyi tamamlayın.',
  ORDER_STATUS_PAID_FULL: '✅ <b>Ödeme Onaylandı!</b>\n\nSipariş No: {orderNo}\n\nSiparişiniz en kısa sürede işleme alınacaktır.',
  ORDER_STATUS_REVIEW: '⏳ <b>Ödeme İnceleniyor</b>\n\nSipariş No: {orderNo}\n\nÖdemeniz inceleniyor. En kısa sürede onaylanacaktır.',
  ORDER_STATUS_EXPIRED: '❌ <b>Ödeme Süresi Doldu</b>\n\nSipariş No: {orderNo}\n\nÖdeme süresi doldu. Lütfen yeni bir sipariş oluşturun.',

  // ===== Orders =====
  ORDERS_TITLE: '📦 Siparişlerim',
  ORDERS_EMPTY: '📭 Henüz siparişiniz yok.',
  ORDERS_RECENT: 'Son Siparişler',

  // ===== Order Detail =====
  ORDER_DETAIL: '<b>Sipariş Detayı</b>\n\nNo: #{orderNo}\nÜrün: {product}\nTutar: {amount} {currency}\nDurum: {status}\nTarih: {date}',

  // ===== Support =====
  SUPPORT_TITLE: '🆘 Destek',
  SUPPORT_MESSAGE: 'Sorularınız için:',
  SUPPORT_CONTACT: '📱 Destek Al',

  // ===== Order Created =====
  ORDER_CREATED_BODY: 'Ürün: {product}\nFiyat: {price}\n\nSipariş No: {orderNo}',

  // ===== Featured =====
  FEATURED_EMPTY: '⭐ Henüz öne çıkan ürün yok.',
  FEATURED_TITLE: '⭐ <b>Öne Çıkanlar</b>',

  // ===== Payment Pending (generic) =====
  PAYMENT_PENDING_TITLE: '⏳ Ödeme Bekleniyor',
  PAYMENT_PENDING_BODY: 'Sipariş No: {orderNo}\nLütfen {amount} {currency} ödeyin.',

  // ===== Delivery Success =====
  DELIVERY_TITLE: '📦 Teslimat',
  DELIVERY_CODE: '🔑 Kodunuz:',
  DELIVERY_DESC: 'Ödemeniz onaylandı!\n\n{content}',
  DELIVERY_FILE_DESC: 'Ödemeniz onaylandı!\n\n📎 Dosyanız gönderiliyor...',

  // ===== Delivery Failure =====
  DELIVERY_FAILED_TITLE: '📦 Teslimat Bekleniyor',
  DELIVERY_FAILED_BODY: 'Ödemeniz onaylandı!\n\nSipariş No: {orderNo}\n\n⚠️ Teslimat şu an yapılamıyor. Destek ekibimiz bilgilendirildi ve en kısa sürede sorunu çözeceğiz.\n\nTeşekkürler!',
  DELIVERY_FAILED_CONTACT_SUPPORT: '🆘 Destekle İletişime Geç',

  // ===== Navigation =====
  NAV_BACK: '◀️ Geri',
  NAV_HOME: '🏠 Ana Menü',
  NAV_CANCEL: '❌ İptal',
} as const;

export type Messages = typeof TR;

export function t(key: keyof Messages): string {
  return TR[key] ?? key;
}

export function formatMessage(template: string, vars: Record<string, string | number>): string {
  let result = template;
  for (const [key, value] of Object.entries(vars)) {
    result = result.replace(new RegExp(`\\{${key}\\}`, 'g'), String(value));
  }
  return result;
}