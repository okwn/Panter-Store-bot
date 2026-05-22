import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;

export function encryptSecret(plaintext: string, secret?: string): string {
  const key: Buffer = deriveKey(secret);
  const iv: Buffer = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted: Buffer = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag: Buffer = cipher.getAuthTag();
  return iv.toString('base64') + ':' + tag.toString('base64') + ':' + encrypted.toString('base64');
}

export function decryptSecret(ciphertext: string, secret?: string): string {
  const parts = ciphertext.split(':');
  if (parts.length !== 3) throw new Error('Invalid ciphertext format');
  const ivB64: string = String(parts[0]);
  const tagB64: string = String(parts[1]);
  const encryptedB64: string = String(parts[2]);
  const key: Buffer = deriveKey(secret);
  const iv: Buffer = Buffer.from(ivB64, 'base64');
  const tag: Buffer = Buffer.from(tagB64, 'base64');
  const encrypted: Buffer = Buffer.from(encryptedB64, 'base64');
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);
  return decipher.update(encrypted).toString('utf8') + decipher.final('utf8');
}

function deriveKey(secret?: string): Buffer {
  const s: string = secret || 'default-dev-key-do-not-use-in-prod-32ch';
  const salt: Buffer = crypto.createHash('sha256').update('parapanteri-stock').digest();
  return crypto.pbkdf2Sync(s, salt, 100000, 32, 'sha512');
}

export function redactSecret(content: string, visibleChars = 4): string {
  if (content.length <= visibleChars * 2) return '*'.repeat(content.length);
  return content.slice(0, visibleChars) + '*'.repeat(Math.min(content.length - visibleChars * 2, 20)) + content.slice(-visibleChars);
}

export function isEncryptedContent(content: string): boolean {
  return content.includes(':') && content.split(':').length === 3;
}
