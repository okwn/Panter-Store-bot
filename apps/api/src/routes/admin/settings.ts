import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { env } from '@parapanteri/config';

const SettingsSchema = z.object({
  storeName: z.string().optional(),
  supportUrl: z.string().url().optional().nullable(),
  defaultCurrency: z.enum(['USD', 'EUR', 'TRY', 'USDT']).optional(),
  cryptoWalletAddress: z.string().optional().nullable(),
});

export async function adminSettingsRoutes(app: FastifyInstance) {
  // GET /admin/settings - Get settings
  app.get('/admin/settings', async (request: FastifyRequest, reply: FastifyReply) => {
    return reply.send({
      data: {
        storeName: process.env['STORE_DISPLAY_NAME'] || 'Para Panteri Mağaza',
        supportUrl: process.env['SUPPORT_CONTACT_URL'] || '',
        defaultCurrency: 'USD',
        cryptoWalletAddress: process.env['CRYPTO_WALLET_ADDRESS'] || '',
        stripeEnabled: !!process.env['STRIPE_SECRET_KEY'],
        cryptoEnabled: !!process.env['CRYPTO_WALLET_ADDRESS'],
      },
    });
  });

  // PUT /admin/settings - Update settings
  app.put('/admin/settings', async (request: FastifyRequest, reply: FastifyReply) => {
    const data = SettingsSchema.parse(request.body);

    // In production, settings would be stored in DB
    // For MVP, we just update env variables (which won't persist across restarts)
    if (data.storeName) process.env['STORE_DISPLAY_NAME'] = data.storeName;
    if (data.supportUrl) process.env['SUPPORT_CONTACT_URL'] = data.supportUrl;
    if (data.defaultCurrency) process.env['DEFAULT_CURRENCY'] = data.defaultCurrency;
    if (data.cryptoWalletAddress) process.env['CRYPTO_WALLET_ADDRESS'] = data.cryptoWalletAddress;

    return reply.send({
      data: {
        storeName: process.env['STORE_DISPLAY_NAME'],
        supportUrl: process.env['SUPPORT_CONTACT_URL'],
        defaultCurrency: process.env['DEFAULT_CURRENCY'] || 'USD',
        cryptoWalletAddress: process.env['CRYPTO_WALLET_ADDRESS'],
      },
    });
  });
}