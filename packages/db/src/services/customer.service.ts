import { PrismaClient, Customer } from '@prisma/client';

const prisma = new PrismaClient();

export async function upsertCustomer(data: {
  telegramUserId: string;
  username?: string | null;
  firstName: string;
  lastName?: string | null;
  languageCode?: string | null;
}): Promise<Customer> {
  return prisma.customer.upsert({
    where: { telegramUserId: data.telegramUserId },
    update: {
      username: data.username ?? null,
      firstName: data.firstName,
      lastName: data.lastName ?? null,
      languageCode: data.languageCode ?? null,
    },
    create: {
      telegramUserId: data.telegramUserId,
      username: data.username ?? null,
      firstName: data.firstName,
      lastName: data.lastName ?? null,
      languageCode: data.languageCode ?? null,
    },
  });
}

export async function getCustomerByTelegramId(telegramUserId: string): Promise<Customer | null> {
  return prisma.customer.findUnique({ where: { telegramUserId } });
}