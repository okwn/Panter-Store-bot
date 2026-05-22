// Shared test fixtures for E2E tests

export const TEST_CUSTOMERS = [
  { telegramUserId: '111111111', firstName: 'Alice' },
  { telegramUserId: '222222222', firstName: 'Bob' },
  { telegramUserId: '333333333', firstName: 'Charlie' },
];

export function uniqueSlug(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function uniqueTelegramId(): string {
  return String(Math.floor(Math.random() * 900000000) + 100000000);
}