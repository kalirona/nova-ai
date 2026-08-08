/**
 * AES-256-GCM encryption utility for credential storage.
 * Uses NODE_CRYPTO_SECRET env var (32 bytes hex = 64 hex chars) as the encryption key.
 * If no key is set, generates a random key at startup (non-persistent — credentials
 * will be unreadable across restarts, which is intentional for dev environments).
 */

import { createCipheriv, createDecipheriv, randomBytes, createHash, timingSafeEqual } from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const TAG_LENGTH = 16;
const KEY_LENGTH = 32;

let _encryptionKey: Buffer | null = null;

function getEncryptionKey(): Buffer {
  if (_encryptionKey) return _encryptionKey;

  const envKey = process.env.NODE_CRYPTO_SECRET;
  if (envKey) {
    // Accept 64-char hex string (32 bytes) or raw base64
    const hexClean = envKey.replace(/[^0-9a-fA-F]/g, '');
    if (hexClean.length === 64) {
      _encryptionKey = Buffer.from(hexClean, 'hex');
      return _encryptionKey;
    }
    // Try base64
    const b64Clean = envKey.trim();
    const decoded = Buffer.from(b64Clean, 'base64');
    if (decoded.length === KEY_LENGTH) {
      _encryptionKey = decoded;
      return _encryptionKey;
    }
    throw new Error('NODE_CRYPTO_SECRET must be 64 hex chars or base64-encoded 32 bytes');
  }

  // Dev mode: generate ephemeral key (warn once)
  if (process.env.NODE_ENV === 'production') {
    throw new Error('NODE_CRYPTO_SECRET is required in production');
  }

  console.warn(
    '[crypto] NODE_CRYPTO_SECRET not set — using ephemeral key. Credentials will NOT persist across restarts. '
    + 'Set NODE_CRYPTO_SECRET (64 hex chars) for production.'
  );
  _encryptionKey = randomBytes(KEY_LENGTH);
  return _encryptionKey;
}

/**
 * Encrypt a plaintext string. Returns base64-encoded string:
 *   iv (12 bytes) + authTag (16 bytes) + ciphertext
 */
export function encrypt(plaintext: string): string {
  if (!plaintext) return '';

  const key = getEncryptionKey();
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv, { authTagLength: TAG_LENGTH });

  let encrypted = cipher.update(plaintext, 'utf8', 'base64');
  encrypted += cipher.final('base64');
  const tag = cipher.getAuthTag();

  // Pack: iv + tag + ciphertext (all base64)
  return Buffer.concat([iv, tag, Buffer.from(encrypted, 'base64')]).toString('base64');
}

/**
 * Decrypt a base64-encoded string from encrypt().
 */
export function decrypt(encoded: string): string {
  if (!encoded) return '';

  const key = getEncryptionKey();
  const raw = Buffer.from(encoded, 'base64');

  if (raw.length < IV_LENGTH + TAG_LENGTH) {
    throw new Error('Encrypted data too short — possibly corrupted');
  }

  const iv = raw.subarray(0, IV_LENGTH);
  const tag = raw.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH);
  const ciphertext = raw.subarray(IV_LENGTH + TAG_LENGTH);

  const decipher = createDecipheriv(ALGORITHM, key, iv, { authTagLength: TAG_LENGTH });
  decipher.setAuthTag(tag);

  let decrypted = decipher.update(ciphertext, undefined, 'utf8');
  decrypted += decipher.final('utf8');

  return decrypted;
}

/**
 * Hash a value (for webhook secret comparison, etc.).
 * NOT for password hashing — use bcrypt for that.
 */
export function hashSha256(input: string): string {
  return createHash('sha256').update(input).digest('hex');
}

/**
 * Constant-time string comparison (prevents timing attacks).
 */
export function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  const len = Math.max(bufA.length, bufB.length);
  const padA = Buffer.alloc(len);
  const padB = Buffer.alloc(len);
  bufA.copy(padA);
  bufB.copy(padB);
  if (bufA.length !== bufB.length) return false;
  try {
    return timingSafeEqual(padA, padB);
  } catch {
    let result = 0;
    for (let i = 0; i < len; i++) {
      result |= padA[i] ^ padB[i];
    }
    return result === 0;
  }
}

/**
 * Mask a secret for display (e.g. "sk_live_••••abcd").
 */
export function maskSecret(value: string, visibleChars = 4): string {
  if (!value || value.length <= visibleChars) return '••••';
  return '••••' + value.slice(-visibleChars);
}
