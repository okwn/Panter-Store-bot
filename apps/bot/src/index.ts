import { Bot, Context, InlineKeyboard, session } from 'grammy';
import { env } from '@parapanteri/config';
import { PrismaClient } from '@parapanteri/db';
import { upsertCustomer, listActiveProducts, getProductById, getCustomerByTelegramId, getOrdersByCustomer, getOrderById, createOrder, setOrderPaymentMethod } from '@parapanteri/db';
import { TR as msg, formatMessage } from './messages.js';
import { CB_ACTIONS, cb } from './callback-data.js';

const prisma = new PrismaClient();
type MyContext = Context & { session: Record<string, unknown> };
const bot = new Bot<MyContext>(env.BOT_TOKEN);
bot.use(session({ initial: (): Record<string, unknown> => ({}) }));

// ===== ADMIN AUTH =====
async function isAdmin(tgId: string): Promise<boolean> {
  if (env.OWNER_TELEGRAM_ID === tgId) return true;
  if (env.ADMIN_TELEGRAM_IDS.includes(tgId)) return true;
  const a = await prisma.adminUser.findUnique({ where: { telegramUserId: tgId } });
  return a?.isActive ?? false;
}
function denyMsg(): string { return '⛔ Bu işlem için admin yetkisi gereklidir.'; }

// ===== ADMIN MESSAGES =====
const ADMIN = {
  PANEL: '🐆 Para Panteri Admin Paneli',
  SUBTITLE: 'Yönetim paneline hoş geldiniz',
  PRODUCTS: '📦 Ürünler', NEW_PRODUCT: '🆕 Yeni Ürün', ORDERS: '🧾 Siparişler',
  STOCK: '🔑 Stok', ADS: '📢 Reklamlar', GROUPS: '👥 Gruplar', SETTINGS: '⚙️ Ayarlar',
  BACK: '◀️ Geri', HOME: '🏠 Ana Menü', SUCCESS: '✅ İşlem başarılı.',
  ALL: 'Tümü', ACTIVE: 'Aktif', DRAFT: 'Taslak', ARCHIVED: 'Arşiv',
  EDIT: '✏️ Düzenle', ACTIVATE: '✅ Aktif Et', DELETE: '🗑️ Sil',
  STOCK_ADD: '➕ Tek Kod Ekle', STOCK_BULK: '📝 Toplu Kod Ekle',
  STOCK_AVAIL: '🟢 Mevcut', STOCK_RESERVED: '🟡 Rezerve', STOCK_DELIVERED: '🔵 Teslim Edildi',
  PENDING: 'Ödeme Bekleyen', PAID: 'Ödenmiş', DELIVERED: 'Teslim Edildi',
  MARK_PAID: '💰 Ödenmiş İşaretle', RETRY: '🔄 Teslimatı Yeniden Dene', CANCEL: '❌ İptal Et',
  SAVE_DRAFT: '📝 Taslak Kaydet', SAVE_ACTIVE: '✅ Aktif Et',
  STEP_TITLE: '1️⃣ Başlık\n\nÜrün başlığını girin:',
  STEP_SHORT: '2️⃣ Kısa Açıklama\n\nÜrünün kısa açıklamasını girin:',
  STEP_PRICE: '3️⃣ Fiyat\n\nFiyat girin:',
  STEP_CURRENCY: '4️⃣ Para Birimi\n\nSeçin:',
  STEP_DELIVERY: '5️⃣ Teslimat Türü\n\nSeçin:',
  STEP_CONFIG: '6️⃣ Teslimat İçeriği\n\nİçerik girin:',
  STEP_SAVE: '7️⃣ Kaydet\n\nNasıl kaydetmek istersiniz?',
  CREATE_AD: '➕ Yeni Kampanya',
  STEP_GROUP: '1️⃣ Grup seçin:',
  STEP_MODE: '2️⃣ Mod seçin:',
  STEP_PRODUCT: '3️⃣ Ürün seçin:',
  STEP_INTERVAL: '4️⃣ Aralık (dakika):',
  STEP_MESSAGE: '5️⃣ Mesaj şablonu:\n({product} = ürün adı)',
  STEP_BUTTON: '6️⃣ Buton metni:',
  STEP_SAVE_AD: '7️⃣ Kaydet\n\nNasıl kaydetmek istersiniz?',
};

// ===== ADMIN CB =====
const AC = {
  HOME: 'a:home', BACK: 'a:back',
  PL: 'a:pl', PA: 'a:pa', PACT: 'a:pact', PD: 'a:pd', PAV: 'a:pav',
  PC: 'a:pc', PDTL: 'a:p', PACTV: 'a:pactv', PARC: 'a:parc',
  PSD: 'a:psd', PSA: 'a:psa',
  OL: 'a:ol', OA: 'a:oa', OP: 'a:op', OPA: 'a:opa', OD: 'a:od',
  ODTL: 'a:o', OMP: 'a:omp', ORD: 'a:ord', OC: 'a:oc',
  SL: 'a:sl', SV: 'a:sv', SSA: 'a:ssa', SSB: 'a:ssb',
  GL: 'a:gl', GDT: 'a:g', GAT: 'a:gat', GDE: 'a:gde',
  AL: 'a:al', ACRT: 'a:acrt', ADTL: 'a:ad',
  AMF: 'a:amf', AMS: 'a:ams', AMC: 'a:amc',
  AIP: 'a:aip', AIC: 'a:aic', AIN: 'a:ain',
  ASA: 'a:asa', ASD: 'a:asd',
  SET: 'a:set',
  USEL: 'a:usel', TRYEL: 'a:tryel', USDEL: 'a:usdel',
  SNGL: 'a:sngl', BLK: 'a:blk',
};
function ac(action: string, id?: string): string { return id ? `${action}:${id}` : action; }

// Redis session (simple in-memory for now)
const adminSessions = new Map<string, { step: string; data: Record<string, unknown> }>();
function getSession(tgId: string) { return adminSessions.get(tgId); }
function setSession(tgId: string, s: { step: string; data: Record<string, unknown> }) { adminSessions.set(tgId, s); }
function delSession(tgId: string) { adminSessions.delete(tgId); }

// ===== KEYBOARDS =====
function mainKB() {
  const k = new InlineKeyboard();
  k.text(msg.MENU_PRODUCTS, CB_ACTIONS.P_LIST);
  k.text(msg.MENU_FEATURED, CB_ACTIONS.FEATURED).row();
  k.text(msg.MENU_MY_ORDERS, CB_ACTIONS.O_LIST);
  k.text(msg.MENU_SUPPORT, CB_ACTIONS.SUPPORT);
  return k;
}
function adminKB() {
  const k = new InlineKeyboard();
  k.text(ADMIN.PRODUCTS, AC.PL);
  k.text(ADMIN.NEW_PRODUCT, AC.PC).row();
  k.text(ADMIN.ORDERS, AC.OL).row();
  k.text(ADMIN.STOCK, AC.SL);
  k.text(ADMIN.ADS, AC.AL).row();
  k.text(ADMIN.GROUPS, AC.GL);
  k.text(ADMIN.SETTINGS, AC.SET).row();
  k.text(ADMIN.BACK, AC.HOME);
  return k;
}

const apiBase = (env as { API_BASE_URL?: string }).API_BASE_URL || `http://localhost:${env.API_PORT || 8100}`;

// ===== RETRY WRAPPER =====
async function fetchWithRetry(url: string, options: RequestInit, retries = 3): Promise<Response> {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, options);
      if (res.ok) return res;
      if (i === retries - 1) return res;
      await new Promise(r => setTimeout(r, 1000 * (i + 1)));
    } catch (e) {
      if (i === retries - 1) throw e;
      await new Promise(r => setTimeout(r, 1000 * (i + 1)));
    }
  }
  throw new Error('Max retries exceeded');
}

// ===== COMMANDS =====
bot.command('start', async (ctx) => {
  const u = ctx.from; if (!u) return;
  await upsertCustomer({ telegramUserId: String(u.id), username: u.username ?? null, firstName: u.first_name, lastName: u.last_name ?? null, languageCode: u.language_code ?? null });
  await ctx.reply(`${msg.WELCOME_TITLE}\n\n${msg.WELCOME_SUBTITLE}`, { parse_mode: 'HTML', reply_markup: mainKB() });
});
bot.command('admin', async (ctx) => {
  const u = ctx.from; if (!u) return;
  if (!await isAdmin(String(u.id))) { await ctx.reply(denyMsg()); return; }
  await ctx.reply(`${ADMIN.PANEL}\n\n${ADMIN.SUBTITLE}`, { parse_mode: 'HTML', reply_markup: adminKB() });
});
bot.command('help', async (ctx) => {
  const k = new InlineKeyboard();
  k.text(msg.MENU_PRODUCTS, CB_ACTIONS.P_LIST).row();
  k.text(msg.MENU_FEATURED, CB_ACTIONS.FEATURED).row();
  k.text(msg.MENU_MY_ORDERS, CB_ACTIONS.O_LIST).row();
  k.text(msg.MENU_SUPPORT, CB_ACTIONS.SUPPORT);
  await ctx.reply('<b>Yardım</b>', { parse_mode: 'HTML', reply_markup: k });
});
bot.command('products', async (ctx) => {
  const prods = await listActiveProducts();
  if (!prods.length) { await ctx.reply(msg.PRODUCTS_EMPTY, { reply_markup: mainKB() }); return; }
  const k = new InlineKeyboard();
  for (const p of prods.slice(0, 10)) k.text(p.title, cb(CB_ACTIONS.P_DETAIL, p.id)).row();
  await ctx.reply(msg.PRODUCTS_TITLE, { parse_mode: 'HTML', reply_markup: k });
});

// ===== CUSTOMER CB =====
bot.callbackQuery(CB_ACTIONS.HOME, async (ctx) => { await ctx.answerCallbackQuery(); await ctx.editMessageText(`${msg.WELCOME_TITLE}\n\n${msg.WELCOME_SUBTITLE}`, { parse_mode: 'HTML', reply_markup: mainKB() }); });
bot.callbackQuery(CB_ACTIONS.P_LIST, async (ctx) => {
  await ctx.answerCallbackQuery();
  const prods = await listActiveProducts();
  if (!prods.length) { await ctx.editMessageText(msg.PRODUCTS_EMPTY, { reply_markup: mainKB() }); return; }
  const k = new InlineKeyboard();
  for (const p of prods.slice(0, 5)) k.text(`📦 ${p.title} — ${p.priceAmount.toString()} ${p.currency}`, cb(CB_ACTIONS.P_DETAIL, p.id)).row();
  k.text(msg.NAV_HOME, CB_ACTIONS.HOME);
  await ctx.editMessageText(msg.PRODUCTS_TITLE, { parse_mode: 'HTML', reply_markup: k });
});
bot.callbackQuery(new RegExp(`^${CB_ACTIONS.P_DETAIL.replace(':', '\\:')}:(.+)`), async (ctx) => {
  await ctx.answerCallbackQuery();
  const m = ctx.match; if (!m) return;
  const p = await getProductById(m[1]!); if (!p) { await ctx.answerCallbackQuery(msg.ERROR_PRODUCT_NOT_FOUND); return; }
  const dl = p.deliveryType === 'SINGLE_TEXT' ? msg.DELIVERY_INSTANT_DIGITAL : p.deliveryType === 'FILE_DELIVERY' ? msg.DELIVERY_FILE : msg.DELIVERY_STOCK_CODE;
  const txt = `<b>${p.title}</b>\n\n${p.shortDescription}\n\n${msg.PRODUCT_PRICE}: <b>${p.priceAmount.toString()} ${p.currency}</b>\n\n${dl}`;
  const k = new InlineKeyboard();
  k.text(msg.BUY_CARD, cb(CB_ACTIONS.P_BUY, p.id)).row();
  k.text(msg.NAV_HOME, CB_ACTIONS.HOME);
  await ctx.editMessageText(txt, { parse_mode: 'HTML', reply_markup: k });
});
bot.callbackQuery(new RegExp(`^${CB_ACTIONS.P_BUY.replace(':', '\\:')}:(.+)`), async (ctx) => {
  await ctx.answerCallbackQuery();
  const m = ctx.match; if (!m) return;
  const u = ctx.from; if (!u) return;
  const p = await getProductById(m[1]!); if (!p) { await ctx.answerCallbackQuery(msg.ERROR_PRODUCT_NOT_FOUND); return; }
  const c = await upsertCustomer({ telegramUserId: String(u.id), username: u.username ?? null, firstName: u.first_name, lastName: u.last_name ?? null, languageCode: u.language_code ?? null });
  const o = await createOrder({ customerId: c.id, productId: p.id, quantity: 1, paymentMethod: 'STRIPE' });
  const k = new InlineKeyboard();
  k.text(msg.BUY_CARD, cb(CB_ACTIONS.PAY_STRIPE, o.id));
  k.text(msg.BUY_CRYPTO, cb(CB_ACTIONS.PAY_CRYPTO, o.id)).row();
  k.text(msg.BUY_CANCEL, CB_ACTIONS.HOME);
  await ctx.editMessageText(`${msg.ORDER_CREATED_TITLE}\n\n${formatMessage(msg.ORDER_CREATED_BODY, { product: p.title, price: `${p.priceAmount.toString()} ${p.currency}`, orderNo: o.publicOrderNo })}\n\n${msg.BUY_SELECT_METHOD}`, { parse_mode: 'HTML', reply_markup: k });
});
bot.callbackQuery(new RegExp(`^${CB_ACTIONS.PAY_STRIPE.replace(':', '\\:')}:(.+)`), async (ctx) => {
  await ctx.answerCallbackQuery();
  const m = ctx.match; if (!m) return;
  await setOrderPaymentMethod(m[1]!, 'STRIPE');
  const o = await getOrderById(m[1]!); if (!o) { await ctx.answerCallbackQuery(msg.ERROR_ORDER_NOT_FOUND); return; }
  const k = new InlineKeyboard();
  if (env.STRIPE_SECRET_KEY) {
    try {
      const res = await fetchWithRetry(`${apiBase}/api/v1/orders/${m[1]}/stripe-session`, { method: 'POST' });
      if (res.ok) {
        const json = await res.json() as { data: { checkoutUrl: string; sessionId: string } };
        k.url(msg.PAYMENT_STRIPE_PAY, json.data.checkoutUrl);
        k.row();
      }
    } catch { /* keep UI without pay button */ }
  }
  k.text(msg.PAYMENT_STRIPE_CHECK, cb(CB_ACTIONS.PAY_CHK, m[1]!)).row();
  k.text(msg.NAV_BACK, cb(CB_ACTIONS.P_BUY, o.productId));
  await ctx.editMessageText(`${msg.PAYMENT_STRIPE_TITLE}\n\nSipariş No: ${o.publicOrderNo}\nToplam: ${o.totalAmount.toString()} ${o.currency}\n\n${msg.PAYMENT_STRIPE_CHECK_DESC}`, { parse_mode: 'HTML', reply_markup: k });
});
bot.callbackQuery(new RegExp(`^${CB_ACTIONS.PAY_CRYPTO.replace(':', '\\:')}:(.+)`), async (ctx) => {
  await ctx.answerCallbackQuery();
  const m = ctx.match; if (!m) return;
  await setOrderPaymentMethod(m[1]!, 'CRYPTO_TRC20');
  const o = await getOrderById(m[1]!); if (!o) { await ctx.answerCallbackQuery(msg.ERROR_ORDER_NOT_FOUND); return; }
  if (!env.CRYPTO_TRC20_USDT_ADDRESS) {
    await ctx.editMessageText(`${msg.PAYMENT_CRYPTO_TITLE}\n\n⏳ Kripto ödeme sistemi henüz yapılandırılmadı.`, { parse_mode: 'HTML', reply_markup: new InlineKeyboard().text(msg.NAV_HOME, CB_ACTIONS.HOME) });
    return;
  }
  const k = new InlineKeyboard();
  try {
    const res = await fetchWithRetry(`${apiBase}/api/v1/orders/${m[1]}/crypto-session`, { method: 'POST' });
    if (res.ok) {
      const json = await res.json() as { data: { destinationAddress: string; expectedAmount: number; expiresAt: string } };
      k.text(msg.PAYMENT_CRYPTO_CHECK, cb(CB_ACTIONS.PAY_CHK, m[1]!)).row();
      k.text(msg.NAV_HOME, CB_ACTIONS.HOME);
      const expiresAt = new Date(json.data.expiresAt);
      const minsLeft = Math.round((expiresAt.getTime() - Date.now()) / 60000);
      await ctx.editMessageText(
        `${msg.PAYMENT_CRYPTO_TITLE}\n\nSipariş No: ${o.publicOrderNo}\nToplam: ${o.totalAmount.toString()} ${o.currency}\n\n` +
        `<b>⏱️ Süre:</b> ${minsLeft} dakika\n\n` +
        `<b>📪 Cüzdan Adresi:</b>\n<code>${json.data.destinationAddress}</code>\n\n` +
        `<b>💰 Gönderilecek Tutar:</b> ${json.data.expectedAmount} USDT\n\n` +
        `<b>⚠️ Uyarı:</b> Sadece USDT TRC20 gönderin. Diğer tokenlar veya ağlar kaybolur.\n\n` +
        `${msg.PAYMENT_CRYPTO_NETWORK_NOTE}`,
        { parse_mode: 'HTML', reply_markup: k }
      );
      return;
    }
  } catch { /* fall through */ }
  k.text(msg.PAYMENT_CRYPTO_CHECK, cb(CB_ACTIONS.PAY_CHK, m[1]!)).row();
  k.text(msg.NAV_HOME, CB_ACTIONS.HOME);
  await ctx.editMessageText(`${msg.PAYMENT_CRYPTO_TITLE}\n\nSipariş No: ${o.publicOrderNo}\nToplam: ${o.totalAmount.toString()} ${o.currency}\n\n⏳ Ödeme adresi alınamadı.`, { parse_mode: 'HTML', reply_markup: k });
});
bot.callbackQuery(new RegExp(`^${CB_ACTIONS.PAY_CHK.replace(':', '\\:')}:(.+)`), async (ctx) => {
  await ctx.answerCallbackQuery();
  const m = ctx.match; if (!m) return;
  const o = await getOrderById(m[1]!); if (!o) { await ctx.answerCallbackQuery(msg.ERROR_ORDER_NOT_FOUND); return; }
  if (o.status === 'PAID') {
    await ctx.editMessageText(formatMessage(msg.ORDER_STATUS_PAID_FULL, { orderNo: o.publicOrderNo }), { parse_mode: 'HTML', reply_markup: mainKB() });
    return;
  }
  if (o.status === 'PENDING_PAYMENT' && o.paymentMethod === 'STRIPE') {
    const k = new InlineKeyboard();
    if (env.STRIPE_SECRET_KEY) {
      try {
        const res = await fetchWithRetry(`${apiBase}/api/v1/orders/${m[1]}/stripe-session`, { method: 'POST' });
        if (res.ok) {
          const json = await res.json() as { data: { checkoutUrl: string; sessionId: string } };
          k.url(msg.PAYMENT_STRIPE_PAY, json.data.checkoutUrl).row();
        }
      } catch { /* fall through */ }
    }
    k.text(msg.NAV_HOME, CB_ACTIONS.HOME);
    await ctx.editMessageText(`${msg.PAYMENT_STRIPE_TITLE}\n\nSipariş No: ${o.publicOrderNo}\nToplam: ${o.totalAmount.toString()} ${o.currency}\n\n⏳ Ödemeniz henüz onaylanmadı.\n\n${msg.PAYMENT_STRIPE_CHECK_DESC}`, { parse_mode: 'HTML', reply_markup: k });
    return;
  }
  if (o.status === 'PENDING_PAYMENT' && o.paymentMethod === 'CRYPTO_TRC20') {
    // Check crypto payment status
    const k = new InlineKeyboard();
    try {
      const res = await fetchWithRetry(`${apiBase}/api/v1/orders/${m[1]}/crypto-status`, { method: 'GET' });
      if (res.ok) {
        const json = await res.json() as { data: { status: string } };
        if (json.data.status === 'CONFIRMED') {
          await ctx.editMessageText(formatMessage(msg.ORDER_STATUS_PAID_FULL, { orderNo: o.publicOrderNo }), { parse_mode: 'HTML', reply_markup: mainKB() });
          return;
        }
        if (json.data.status === 'NEEDS_REVIEW') {
          k.text(msg.NAV_HOME, CB_ACTIONS.HOME);
          await ctx.editMessageText(formatMessage(msg.ORDER_STATUS_REVIEW, { orderNo: o.publicOrderNo }), { parse_mode: 'HTML', reply_markup: k });
          return;
        }
        if (json.data.status === 'EXPIRED') {
          k.text(msg.NAV_HOME, CB_ACTIONS.HOME);
          await ctx.editMessageText(formatMessage(msg.ORDER_STATUS_EXPIRED, { orderNo: o.publicOrderNo }), { parse_mode: 'HTML', reply_markup: k });
          return;
        }
      }
    } catch { /* fall through */ }
    // Show crypto payment instructions
    k.text(msg.NAV_HOME, CB_ACTIONS.HOME);
    await ctx.editMessageText(`${msg.PAYMENT_CRYPTO_TITLE}\n\nSipariş No: ${o.publicOrderNo}\nToplam: ${o.totalAmount.toString()} ${o.currency}\n\n⏳ Ödemeniz henüz onaylanmadı.\n\nLütfen ${o.totalAmount.toString()} USDT (TRC20) gönderin.`, { parse_mode: 'HTML', reply_markup: k });
    return;
  }
  await ctx.editMessageText(formatMessage(msg.PAYMENT_PENDING_BODY, { orderNo: o.publicOrderNo, amount: o.totalAmount.toString(), currency: o.currency }), { reply_markup: mainKB() });
});
bot.callbackQuery(CB_ACTIONS.FEATURED, async (ctx) => {
  await ctx.answerCallbackQuery();
  const { listFeaturedProducts } = await import('@parapanteri/db');
  const prods = await listFeaturedProducts();
  if (!prods.length) { await ctx.editMessageText(msg.FEATURED_EMPTY, { reply_markup: mainKB() }); return; }
  const k = new InlineKeyboard();
  for (const p of prods) k.text(`📦 ${p.title} — ${p.priceAmount.toString()} ${p.currency}`, cb(CB_ACTIONS.P_DETAIL, p.id)).row();
  k.text(msg.NAV_HOME, CB_ACTIONS.HOME);
  await ctx.editMessageText(msg.FEATURED_TITLE, { parse_mode: 'HTML', reply_markup: k });
});
bot.callbackQuery(CB_ACTIONS.O_LIST, async (ctx) => {
  await ctx.answerCallbackQuery();
  const tgId = String(ctx.from?.id);
  const c = await getCustomerByTelegramId(tgId);
  if (!c) { await ctx.editMessageText(msg.ORDERS_EMPTY, { reply_markup: mainKB() }); return; }
  const orders = await getOrdersByCustomer(c.id);
  if (!orders.length) { await ctx.editMessageText(msg.ORDERS_EMPTY, { reply_markup: mainKB() }); return; }
  const k = new InlineKeyboard();
  for (const o of orders.slice(0, 10)) k.text(`#${o.publicOrderNo}`, cb(CB_ACTIONS.O_DETAIL, o.id)).row();
  k.text(msg.NAV_HOME, CB_ACTIONS.HOME);
  await ctx.editMessageText(`📦 <b>${msg.ORDERS_TITLE}</b>\n\n${orders.slice(0, 10).map(o => `#${o.publicOrderNo} — ${o.status}`).join('\n')}`, { parse_mode: 'HTML', reply_markup: k });
});
bot.callbackQuery(CB_ACTIONS.SUPPORT, async (ctx) => {
  await ctx.answerCallbackQuery();
  const url = env.SUPPORT_CONTACT_URL || 'https://t.me/support';
  const k = new InlineKeyboard();
  if (env.SUPPORT_CONTACT_URL) k.url(msg.SUPPORT_CONTACT, url);
  k.text(msg.NAV_HOME, CB_ACTIONS.HOME);
  await ctx.editMessageText(`${msg.SUPPORT_TITLE}\n\n${msg.SUPPORT_MESSAGE}`, { parse_mode: 'HTML', reply_markup: k });
});
bot.callbackQuery(new RegExp(`^${CB_ACTIONS.O_DETAIL.replace(':', '\\:')}:(.+)`), async (ctx) => {
  await ctx.answerCallbackQuery();
  const m = ctx.match; if (!m) return;
  const o = await getOrderById(m[1]!); if (!o) { await ctx.answerCallbackQuery(msg.ERROR_ORDER_NOT_FOUND); return; }

  // Build status display
  let statusText = '';
  if (o.status === 'PAID' && o.deliveryStatus === 'DELIVERED') {
    statusText = '✅ Teslim Edildi';
  } else if (o.status === 'PAID' && o.deliveryStatus === 'FAILED') {
    statusText = '⚠️ Teslimat Başarısız';
  } else if (o.status === 'PAID' && o.deliveryStatus === 'NEEDS_MANUAL_REVIEW') {
    statusText = '🔶 Manuel İnceleme Gerekli';
  } else if (o.status === 'PAID' && (o.deliveryStatus === 'READY' || o.deliveryStatus === 'PROCESSING')) {
    statusText = '📦 Teslimat Hazırlanıyor';
  } else {
    statusText = o.status;
  }

  let message = `<b>Sipariş Detayı</b>\n\nSipariş No: ${o.publicOrderNo}\nÜrün: ${o.product?.title || 'Ürün'}\nDurum: ${statusText}\nÖdeme: ${o.paymentMethod}\nTarih: ${o.createdAt.toLocaleDateString('tr-TR')}\nToplam: ${o.totalAmount.toString()} ${o.currency}`;

  const k = new InlineKeyboard();
  if (o.status === 'PAID' && (o.deliveryStatus === 'FAILED' || o.deliveryStatus === 'NEEDS_MANUAL_REVIEW')) {
    k.text(msg.DELIVERY_FAILED_CONTACT_SUPPORT, CB_ACTIONS.SUPPORT);
  }
  k.text(msg.NAV_HOME, CB_ACTIONS.HOME);

  // If delivery failed and payment is paid, show a notice
  if (o.status === 'PAID' && (o.deliveryStatus === 'FAILED' || o.deliveryStatus === 'NEEDS_MANUAL_REVIEW')) {
    message += `\n\n⚠️ Teslimat şu an yapılamıyor. Destek ekibimiz bilgilendirildi ve en kısa sürede sorunu çözeceğiz.`;
  }

  await ctx.editMessageText(message, { parse_mode: 'HTML', reply_markup: k });
});
bot.callbackQuery(CB_ACTIONS.BACK, async (ctx) => { await ctx.answerCallbackQuery(); await ctx.editMessageText(`${msg.WELCOME_TITLE}\n\n${msg.WELCOME_SUBTITLE}`, { parse_mode: 'HTML', reply_markup: mainKB() }); });

// ===== ADMIN CB =====
bot.callbackQuery(AC.HOME, async (ctx) => {
  await ctx.answerCallbackQuery();
  const u = ctx.from; if (!u || !await isAdmin(String(u.id))) return;
  await ctx.editMessageText(`${ADMIN.PANEL}\n\n${ADMIN.SUBTITLE}`, { parse_mode: 'HTML', reply_markup: adminKB() });
});
bot.callbackQuery(AC.BACK, async (ctx) => {
  await ctx.answerCallbackQuery();
  const u = ctx.from; if (!u || !await isAdmin(String(u.id))) return;
  await ctx.editMessageText(`${ADMIN.PANEL}\n\n${ADMIN.SUBTITLE}`, { parse_mode: 'HTML', reply_markup: adminKB() });
});

// Products
bot.callbackQuery(AC.PL, async (ctx) => {
  await ctx.answerCallbackQuery();
  const u = ctx.from; if (!u || !await isAdmin(String(u.id))) return;
  const k = new InlineKeyboard();
  k.text('📋 Tümü', AC.PA); k.text('✅ Aktif', AC.PACT).row();
  k.text('📝 Taslak', AC.PD); k.text('📦 Arşiv', AC.PAV).row();
  k.text('🆕 Yeni Ürün', AC.PC); k.text(ADMIN.BACK, AC.HOME);
  await ctx.editMessageText('📦 <b>Ürün Yönetimi</b>\n\nFiltreleyin:', { parse_mode: 'HTML', reply_markup: k });
});
bot.callbackQuery(AC.PA, async (ctx) => {
  await ctx.answerCallbackQuery();
  const u = ctx.from; if (!u || !await isAdmin(String(u.id))) return;
  const prods = await prisma.product.findMany({ orderBy: { createdAt: 'desc' } });
  if (!prods.length) { await ctx.editMessageText('Henüz ürün yok.', { reply_markup: adminKB() }); return; }
  const k = new InlineKeyboard();
  for (const p of prods.slice(0, 10)) k.text(`${p.title} [${p.status}]`, ac(AC.PDTL, p.id)).row();
  k.text(ADMIN.BACK, AC.PL);
  await ctx.editMessageText(`📋 Tüm Ürünler (${prods.length})`, { parse_mode: 'HTML', reply_markup: k });
});
bot.callbackQuery(AC.PACT, async (ctx) => {
  await ctx.answerCallbackQuery();
  const u = ctx.from; if (!u || !await isAdmin(String(u.id))) return;
  const prods = await prisma.product.findMany({ where: { status: 'ACTIVE' }, orderBy: { createdAt: 'desc' } });
  const k = new InlineKeyboard();
  for (const p of prods.slice(0, 10)) k.text(p.title, ac(AC.PDTL, p.id)).row();
  k.text(ADMIN.BACK, AC.PL);
  await ctx.editMessageText(`✅ Aktif Ürünler (${prods.length})`, { parse_mode: 'HTML', reply_markup: k });
});
bot.callbackQuery(AC.PD, async (ctx) => {
  await ctx.answerCallbackQuery();
  const u = ctx.from; if (!u || !await isAdmin(String(u.id))) return;
  const prods = await prisma.product.findMany({ where: { status: 'DRAFT' }, orderBy: { createdAt: 'desc' } });
  const k = new InlineKeyboard();
  for (const p of prods.slice(0, 10)) k.text(p.title, ac(AC.PDTL, p.id)).row();
  k.text(ADMIN.BACK, AC.PL);
  await ctx.editMessageText(`📝 Taslak Ürünler (${prods.length})`, { parse_mode: 'HTML', reply_markup: k });
});
bot.callbackQuery(AC.PAV, async (ctx) => {
  await ctx.answerCallbackQuery();
  const u = ctx.from; if (!u || !await isAdmin(String(u.id))) return;
  const prods = await prisma.product.findMany({ where: { status: 'ARCHIVED' }, orderBy: { createdAt: 'desc' } });
  const k = new InlineKeyboard();
  for (const p of prods.slice(0, 10)) k.text(p.title, ac(AC.PDTL, p.id)).row();
  k.text(ADMIN.BACK, AC.PL);
  await ctx.editMessageText(`📦 Arşivli Ürünler (${prods.length})`, { parse_mode: 'HTML', reply_markup: k });
});
bot.callbackQuery(new RegExp(`^${AC.PDTL.replace(':', '\\:')}:(.+)`), async (ctx) => {
  await ctx.answerCallbackQuery();
  const u = ctx.from; if (!u || !await isAdmin(String(u.id))) return;
  const m = ctx.match; if (!m) return;
  const p = await prisma.product.findUnique({ where: { id: m[1]! } });
  if (!p) { await ctx.answerCallbackQuery(ADMIN.SUCCESS); return; }
  const k = new InlineKeyboard();
  if (p.status === 'DRAFT') k.text(ADMIN.ACTIVATE, ac(AC.PACTV, p.id)).row();
  if (p.status !== 'ARCHIVED') k.text(ADMIN.DELETE, ac(AC.PARC, p.id)).row();
  k.text(ADMIN.BACK, AC.PL);
  await ctx.editMessageText(`<b>${p.title}</b>\n\nDurum: ${p.status}\nFiyat: ${p.priceAmount.toString()} ${p.currency}\nAçıklama: ${p.shortDescription}\nTeslimat: ${p.deliveryType}`, { parse_mode: 'HTML', reply_markup: k });
});
bot.callbackQuery(new RegExp(`^${AC.PACTV.replace(':', '\\:')}:(.+)`), async (ctx) => {
  await ctx.answerCallbackQuery();
  const u = ctx.from; if (!u || !await isAdmin(String(u.id))) return;
  const m = ctx.match; if (!m) return;
  await prisma.product.update({ where: { id: m[1]! }, data: { status: 'ACTIVE' } });
  await ctx.answerCallbackQuery(ADMIN.SUCCESS);
});
bot.callbackQuery(new RegExp(`^${AC.PARC.replace(':', '\\:')}:(.+)`), async (ctx) => {
  await ctx.answerCallbackQuery();
  const u = ctx.from; if (!u || !await isAdmin(String(u.id))) return;
  const m = ctx.match; if (!m) return;
  await prisma.product.update({ where: { id: m[1]! }, data: { status: 'ARCHIVED' } });
  await ctx.answerCallbackQuery(ADMIN.SUCCESS);
});

// Product Create
bot.callbackQuery(AC.PC, async (ctx) => {
  await ctx.answerCallbackQuery();
  const u = ctx.from; if (!u || !await isAdmin(String(u.id))) return;
  setSession(String(u.id), { step: 'title', data: {} });
  await ctx.editMessageText(ADMIN.STEP_TITLE);
});
bot.callbackQuery(AC.USEL, async (ctx) => { await ctx.answerCallbackQuery(); const u = ctx.from; if (!u || !await isAdmin(String(u.id))) return; setSession(String(u.id), { step: 'price', data: getSession(String(u.id))?.data || {} }); ctx.reply(ADMIN.STEP_PRICE); });
bot.callbackQuery(AC.TRYEL, async (ctx) => { await ctx.answerCallbackQuery(); const u = ctx.from; if (!u) return; const s = getSession(String(u.id)); if (s) { s.data['currency'] = 'TRY'; setSession(String(u.id), s); } ctx.reply(ADMIN.STEP_DELIVERY); });
bot.callbackQuery(AC.USDEL, async (ctx) => { await ctx.answerCallbackQuery(); const u = ctx.from; if (!u) return; const s = getSession(String(u.id)); if (s) { s.data['currency'] = 'USD'; setSession(String(u.id), s); } ctx.reply(ADMIN.STEP_DELIVERY); });

// Orders
bot.callbackQuery(AC.OL, async (ctx) => {
  await ctx.answerCallbackQuery();
  const u = ctx.from; if (!u || !await isAdmin(String(u.id))) return;
  const k = new InlineKeyboard();
  k.text(ADMIN.ALL, AC.OA); k.text(ADMIN.PENDING, AC.OP).row();
  k.text(ADMIN.PAID, AC.OPA); k.text(ADMIN.DELIVERED, AC.OD).row();
  k.text(ADMIN.BACK, AC.HOME);
  await ctx.editMessageText('🧾 <b>Sipariş Yönetimi</b>', { parse_mode: 'HTML', reply_markup: k });
});
bot.callbackQuery(AC.OA, async (ctx) => {
  await ctx.answerCallbackQuery();
  const u = ctx.from; if (!u || !await isAdmin(String(u.id))) return;
  const orders = await prisma.order.findMany({ take: 20, orderBy: { createdAt: 'desc' }, include: { product: true } });
  if (!orders.length) { await ctx.editMessageText('Henüz sipariş yok.', { reply_markup: adminKB() }); return; }
  const k = new InlineKeyboard();
  for (const o of orders) k.text(`${o.publicOrderNo} [${o.status}]`, ac(AC.ODTL, o.id)).row();
  k.text(ADMIN.BACK, AC.OL);
  await ctx.editMessageText(`📋 Tüm Siparişler (${orders.length})`, { parse_mode: 'HTML', reply_markup: k });
});
bot.callbackQuery(AC.OP, async (ctx) => {
  await ctx.answerCallbackQuery();
  const u = ctx.from; if (!u || !await isAdmin(String(u.id))) return;
  const orders = await prisma.order.findMany({ where: { status: 'PENDING_PAYMENT' }, take: 20, orderBy: { createdAt: 'desc' }, include: { product: true } });
  const k = new InlineKeyboard();
  for (const o of orders) k.text(o.publicOrderNo, ac(AC.ODTL, o.id)).row();
  k.text(ADMIN.BACK, AC.OL);
  await ctx.editMessageText(`⏳ Ödeme Bekleyen (${orders.length})`, { parse_mode: 'HTML', reply_markup: k });
});
bot.callbackQuery(new RegExp(`^${AC.ODTL.replace(':', '\\:')}:(.+)`), async (ctx) => {
  await ctx.answerCallbackQuery();
  const u = ctx.from; if (!u || !await isAdmin(String(u.id))) return;
  const m = ctx.match; if (!m) return;
  const o = await prisma.order.findUnique({ where: { id: m[1]! }, include: { product: true, customer: true } });
  if (!o) { await ctx.answerCallbackQuery(ADMIN.SUCCESS); return; }
  const k = new InlineKeyboard();
  if (o.status === 'PENDING_PAYMENT') k.text(ADMIN.MARK_PAID, ac(AC.OMP, o.id)).row();
  if (o.status === 'PENDING_PAYMENT') k.text(ADMIN.CANCEL, ac(AC.OC, o.id)).row();
  k.text(ADMIN.BACK, AC.OL);
  await ctx.editMessageText(`<b>Sipariş Detayı</b>\n\nNo: ${o.publicOrderNo}\nÜrün: ${o.product?.title || 'Ürün'}\nMüşteri: ${o.customer?.firstName || 'N/A'}\nDurum: ${o.status}\nÖdeme: ${o.paymentMethod}\nTarih: ${o.createdAt.toLocaleDateString('tr-TR')}\nToplam: ${o.totalAmount.toString()} ${o.currency}`, { parse_mode: 'HTML', reply_markup: k });
});
bot.callbackQuery(new RegExp(`^${AC.OMP.replace(':', '\\:')}:(.+)`), async (ctx) => {
  await ctx.answerCallbackQuery();
  const u = ctx.from; if (!u || !await isAdmin(String(u.id))) return;
  const m = ctx.match; if (!m) return;
  await prisma.order.update({ where: { id: m[1]! }, data: { status: 'PAID', deliveryStatus: 'READY' } });
  await ctx.answerCallbackQuery(ADMIN.SUCCESS);
});
bot.callbackQuery(new RegExp(`^${AC.OC.replace(':', '\\:')}:(.+)`), async (ctx) => {
  await ctx.answerCallbackQuery();
  const u = ctx.from; if (!u || !await isAdmin(String(u.id))) return;
  const m = ctx.match; if (!m) return;
  await prisma.order.update({ where: { id: m[1]!, status: 'PENDING_PAYMENT' }, data: { status: 'CANCELLED' } });
  await ctx.answerCallbackQuery(ADMIN.SUCCESS);
});

// Stock
bot.callbackQuery(AC.SL, async (ctx) => {
  await ctx.answerCallbackQuery();
  const u = ctx.from; if (!u || !await isAdmin(String(u.id))) return;
  const prods = await prisma.product.findMany({ where: { deliveryType: 'STOCK_POOL' }, orderBy: { title: 'asc' } });
  if (!prods.length) { await ctx.editMessageText('Stoklu ürün yok.', { reply_markup: adminKB() }); return; }
  const k = new InlineKeyboard();
  for (const p of prods) k.text(p.title, ac(AC.SV, p.id)).row();
  k.text(ADMIN.BACK, AC.HOME);
  await ctx.editMessageText('🔑 <b>Stok Yönetimi</b>', { parse_mode: 'HTML', reply_markup: k });
});
bot.callbackQuery(new RegExp(`^${AC.SV.replace(':', '\\:')}:(.+)`), async (ctx) => {
  await ctx.answerCallbackQuery();
  const u = ctx.from; if (!u || !await isAdmin(String(u.id))) return;
  const m = ctx.match; if (!m) return;
  const p = await prisma.product.findUnique({ where: { id: m[1]! } });
  if (!p) return;
  const counts = await prisma.stockItem.groupBy({ by: ['status'], where: { productId: m[1]! }, _count: true });
  const avail = counts.find(c => c.status === 'AVAILABLE')?._count || 0;
  const reserved = counts.find(c => c.status === 'RESERVED')?._count || 0;
  const delivered = counts.find(c => c.status === 'DELIVERED')?._count || 0;
  const k = new InlineKeyboard();
  k.text(ADMIN.STOCK_ADD, ac(AC.SSA, p.id)).row();
  k.text(ADMIN.STOCK_BULK, ac(AC.SSB, p.id)).row();
  k.text(ADMIN.BACK, AC.SL);
  await ctx.editMessageText(`🔑 <b>${p.title}</b>\n\n${ADMIN.STOCK_AVAIL}: ${avail}\n${ADMIN.STOCK_RESERVED}: ${reserved}\n${ADMIN.STOCK_DELIVERED}: ${delivered}`, { parse_mode: 'HTML', reply_markup: k });
});
bot.callbackQuery(new RegExp(`^${AC.SSA.replace(':', '\\:')}:(.+)`), async (ctx) => {
  await ctx.answerCallbackQuery();
  const u = ctx.from; if (!u || !await isAdmin(String(u.id))) return;
  const m = ctx.match; if (!m) return;
  setSession(String(u.id), { step: 'stock_single', data: { productId: m[1]! } });
  await ctx.editMessageText('Kodu girin:');
});
bot.callbackQuery(new RegExp(`^${AC.SSB.replace(':', '\\:')}:(.+)`), async (ctx) => {
  await ctx.answerCallbackQuery();
  const u = ctx.from; if (!u || !await isAdmin(String(u.id))) return;
  const m = ctx.match; if (!m) return;
  setSession(String(u.id), { step: 'stock_bulk', data: { productId: m[1]! } });
  await ctx.editMessageText('Kodları yapıştırın (her satıra bir kod):');
});

// Groups
bot.callbackQuery(AC.GL, async (ctx) => {
  await ctx.answerCallbackQuery();
  const u = ctx.from; if (!u || !await isAdmin(String(u.id))) return;
  const groups = await prisma.telegramGroup.findMany({ orderBy: { createdAt: 'desc' } });
  if (!groups.length) { await ctx.editMessageText('Henüz kayıtlı grup yok.', { reply_markup: adminKB() }); return; }
  const k = new InlineKeyboard();
  for (const g of groups) k.text(`${g.isActive ? '✅' : '❌'} ${g.title}`, ac(AC.GDT, g.id)).row();
  k.text(ADMIN.BACK, AC.HOME);
  await ctx.editMessageText(`👥 <b>Gruplar</b> (${groups.length})`, { parse_mode: 'HTML', reply_markup: k });
});
bot.callbackQuery(new RegExp(`^${AC.GDT.replace(':', '\\:')}:(.+)`), async (ctx) => {
  await ctx.answerCallbackQuery();
  const u = ctx.from; if (!u || !await isAdmin(String(u.id))) return;
  const m = ctx.match; if (!m) return;
  const g = await prisma.telegramGroup.findUnique({ where: { id: m[1]! }, include: { adCampaigns: true } });
  if (!g) return;
  const k = new InlineKeyboard();
  if (g.isActive) k.text('⏸️ Pasif Et', ac(AC.GDE, g.id)).row();
  else k.text('▶️ Aktif Et', ac(AC.GAT, g.id)).row();
  k.text(ADMIN.BACK, AC.GL);
  await ctx.editMessageText(`<b>${g.title}</b>\n\n@${g.username || 'Yok'}\nDurum: ${g.isActive ? '✅ Aktif' : '❌ Pasif'}\nKampanyalar: ${g.adCampaigns.length}`, { parse_mode: 'HTML', reply_markup: k });
});
bot.callbackQuery(new RegExp(`^${AC.GAT.replace(':', '\\:')}:(.+)`), async (ctx) => {
  await ctx.answerCallbackQuery(); const u = ctx.from; if (!u || !await isAdmin(String(u.id))) return;
  const m = ctx.match; if (!m) return;
  await prisma.telegramGroup.update({ where: { id: m[1]! }, data: { isActive: true } });
  await ctx.answerCallbackQuery(ADMIN.SUCCESS);
});
bot.callbackQuery(new RegExp(`^${AC.GDE.replace(':', '\\:')}:(.+)`), async (ctx) => {
  await ctx.answerCallbackQuery(); const u = ctx.from; if (!u || !await isAdmin(String(u.id))) return;
  const m = ctx.match; if (!m) return;
  await prisma.telegramGroup.update({ where: { id: m[1]! }, data: { isActive: false } });
  await ctx.answerCallbackQuery(ADMIN.SUCCESS);
});

// Ads
bot.callbackQuery(AC.AL, async (ctx) => {
  await ctx.answerCallbackQuery();
  const u = ctx.from; if (!u || !await isAdmin(String(u.id))) return;
  const campaigns = await prisma.adCampaign.findMany({ orderBy: { createdAt: 'desc' }, include: { group: true } });
  const k = new InlineKeyboard();
  for (const c of campaigns) k.text(`${c.isActive ? '🟢' : '🔴'} ${c.name}`, ac(AC.ADTL, c.id)).row();
  k.text(ADMIN.CREATE_AD, AC.ACRT).row();
  k.text(ADMIN.BACK, AC.HOME);
  await ctx.editMessageText(`📢 <b>Reklam Kampanyaları</b> (${campaigns.length})`, { parse_mode: 'HTML', reply_markup: k });
});

// Settings
bot.callbackQuery(AC.SET, async (ctx) => {
  await ctx.answerCallbackQuery();
  const u = ctx.from; if (!u || !await isAdmin(String(u.id))) return;
  await ctx.editMessageText(`⚙️ <b>Ayarlar</b>\n\nMağaza: ${env.STORE_DISPLAY_NAME || 'Para Panteri'}\nDestek: ${env.SUPPORT_CONTACT_URL || 'Ayarlanmamış'}`, { parse_mode: 'HTML', reply_markup: adminKB() });
});

// Text input handler
bot.on('message:text', async (ctx) => {
  const u = ctx.from; if (!u) return;
  const text = ctx.message.text;
  if (text === '/iptal' || text === 'İptal') { delSession(String(u.id)); return; }
  const isAdm = await isAdmin(String(u.id));
  const sess = getSession(String(u.id));
  if (!sess) return;

  // Product creation flow
  if (sess.step === 'title') {
    sess.data['title'] = text;
    sess.step = 'shortDesc';
    setSession(String(u.id), sess);
    await ctx.reply(ADMIN.STEP_SHORT);
  } else if (sess.step === 'shortDesc') {
    sess.data['shortDesc'] = text;
    sess.step = 'price';
    setSession(String(u.id), sess);
    await ctx.reply(ADMIN.STEP_PRICE);
  } else if (sess.step === 'price') {
    const price = parseFloat(text);
    if (isNaN(price) || price <= 0) { await ctx.reply('Geçerli fiyat girin.'); return; }
    sess.data['price'] = price;
    sess.step = 'currency';
    setSession(String(u.id), sess);
    const k = new InlineKeyboard();
    k.text('USD', AC.USEL); k.text('TRY', AC.TRYEL); k.text('USDT', AC.USDEL);
    await ctx.reply(ADMIN.STEP_CURRENCY, { reply_markup: k });
  } else if (sess.step === 'deliveryType') {
    sess.data['deliveryType'] = text;
    sess.step = 'deliveryConfig';
    setSession(String(u.id), sess);
    await ctx.reply(ADMIN.STEP_CONFIG);
  } else if (sess.step === 'deliveryConfig') {
    sess.data['deliveryConfig'] = text;
    sess.step = 'save';
    setSession(String(u.id), sess);
    const d = sess.data;
    const k = new InlineKeyboard();
    k.text(ADMIN.SAVE_DRAFT, AC.PSD); k.text(ADMIN.SAVE_ACTIVE, AC.PSA);
    await ctx.reply(`${ADMIN.STEP_SAVE}\n\nBaşlık: ${d['title']}\nFiyat: ${d['price']} ${d['currency'] || 'USD'}`, { reply_markup: k });
  }

  // Stock input
  if (sess.step === 'stock_single') {
    const { productId } = sess.data as { productId: string };
    const existing = await prisma.stockItem.findFirst({ where: { productId, content: text } });
    if (existing) { await ctx.reply('⚠️ Bu kod zaten mevcut!'); return; }
    await prisma.stockItem.create({ data: { productId, content: text, status: 'AVAILABLE' } });
    delSession(String(u.id));
    await ctx.reply('✅ Kod eklendi.', { reply_markup: adminKB() });
  } else if (sess.step === 'stock_bulk') {
    const { productId } = sess.data as { productId: string };
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
    let added = 0;
    for (const line of lines) {
      const ex = await prisma.stockItem.findFirst({ where: { productId, content: line } });
      if (ex) continue;
      await prisma.stockItem.create({ data: { productId, content: line, status: 'AVAILABLE' } });
      added++;
    }
    delSession(String(u.id));
    await ctx.reply(`✅ ${added} kod eklendi.`, { reply_markup: adminKB() });
  }
});

// Save product callbacks
bot.callbackQuery(AC.PSD, async (ctx) => {
  await ctx.answerCallbackQuery();
  const u = ctx.from; if (!u || !await isAdmin(String(u.id))) return;
  const sess = getSession(String(u.id));
  if (!sess) return;
  const d = sess.data as Record<string, unknown>;
  const slug = (d['title'] as string).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Date.now().toString(36);
  await prisma.product.create({
    data: {
      title: d['title'] as string,
      slug,
      shortDescription: d['shortDesc'] as string,
      priceAmount: new (prisma as any).Decimal(d['price'] as number),
      currency: (d['currency'] as string || 'USD') as any,
      status: 'DRAFT',
      deliveryType: (d['deliveryType'] as string || 'SINGLE_TEXT') as any,
    },
  });
  delSession(String(u.id));
  await ctx.editMessageText('✅ Ürün taslak olarak kaydedildi.', { reply_markup: adminKB() });
});
bot.callbackQuery(AC.PSA, async (ctx) => {
  await ctx.answerCallbackQuery();
  const u = ctx.from; if (!u || !await isAdmin(String(u.id))) return;
  const sess = getSession(String(u.id));
  if (!sess) return;
  const d = sess.data as Record<string, unknown>;
  const slug = (d['title'] as string).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Date.now().toString(36);
  await prisma.product.create({
    data: {
      title: d['title'] as string,
      slug,
      shortDescription: d['shortDesc'] as string,
      priceAmount: new (prisma as any).Decimal(d['price'] as number),
      currency: (d['currency'] as string || 'USD') as any,
      status: 'ACTIVE',
      deliveryType: (d['deliveryType'] as string || 'SINGLE_TEXT') as any,
    },
  });
  delSession(String(u.id));
  await ctx.editMessageText('✅ Ürün oluşturuldu ve aktif edildi.', { reply_markup: adminKB() });
});

// ===== GROUP DETECTION =====
bot.on('my_chat_member', async (ctx) => {
  const u = ctx.from; if (!u) return;
  const chat = ctx.chat;
  if (!chat) return;
  const member = ctx.myChatMember;

  if (member.new_chat_member?.status === 'member' || member.new_chat_member?.status === 'administrator') {
    // Bot was added to a group
    const isGroup = chat.type === 'group' || chat.type === 'supergroup';
    if (isGroup) {
      await prisma.telegramGroup.upsert({
        where: { chatId: String(chat.id) },
        update: { isActive: true, title: chat.title || String(chat.id), username: chat.username ?? null },
        create: { chatId: String(chat.id), title: chat.title || String(chat.id), username: chat.username ?? null },
      });
      console.log(`[Bot] Added to group: ${chat.title} (${chat.id})`);
      // Notify admins
      const admins = [env.OWNER_TELEGRAM_ID, ...env.ADMIN_TELEGRAM_IDS].filter(Boolean);
      for (const adminId of admins) {
        try {
          await bot.api.sendMessage(adminId, `🐆 Bot bir gruba eklendi:\n\n📢 ${chat.title}\n👤 @${chat.username || 'yok'}\n\nGrup ID: \`${chat.id}\``, { parse_mode: 'HTML' });
        } catch { /* ignore */ }
      }
    }
  } else if (member.new_chat_member?.status === 'left' || member.new_chat_member?.status === 'kicked') {
    // Bot was removed from a group
    const isGroup = chat.type === 'group' || chat.type === 'supergroup';
    if (isGroup) {
      await prisma.telegramGroup.updateMany({
        where: { chatId: String(chat.id) },
        data: { isActive: false },
      });
      console.log(`[Bot] Removed from group: ${chat.title} (${chat.id})`);
    }
  }
});

// ===== START =====
bot.catch((err) => { console.error('Bot error:', err); });
async function start() {
  console.log('Starting bot...');
  await prisma.$connect();
  try {
    await bot.init();
    console.log(`Bot @${bot.botInfo?.username} initialized`);
    await bot.start();
  } catch (err) {
    console.error('Bot failed to start:', err);
    process.exit(1);
  }
}
start().catch((err) => { console.error('Failed to start:', err); process.exit(1); });
process.on('SIGINT', async () => { await bot.stop(); await prisma.$disconnect(); process.exit(0); });
process.on('SIGTERM', async () => { await bot.stop(); await prisma.$disconnect(); process.exit(0); });

export { bot };