/**
 * AI Infrastructure — Encryption utilities for API key storage
 * Uses AES-256-GCM for symmetric encryption with a per-installation key.
 */

import crypto from 'crypto';

// Derive a consistent encryption key from the app secret or generate one
const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

function getEncryptionKey(): Buffer {
  // Use a deterministic key derived from a fixed secret + env salt
  const secret = process.env.ENCRYPTION_SECRET || 'nova-ai-workspace-default-key-change-in-prod';
  return crypto.createHash('sha256').update(secret).digest();
}

/** Encrypt a plaintext string, returns base64-encoded ciphertext */
export function encrypt(plaintext: string): string {
  if (!plaintext) return '';
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_LENGTH });
  let encrypted = cipher.update(plaintext, 'utf8', 'base64');
  encrypted += cipher.final('base64');
  const authTag = cipher.getAuthTag();
  // Format: iv:authTag:ciphertext (all base64)
  return `${iv.toString('base64')}:${authTag.toString('base64')}:${encrypted}`;
}

/** Decrypt a base64-encoded ciphertext back to plaintext */
export function decrypt(ciphertext: string): string {
  if (!ciphertext) return '';
  try {
    const key = getEncryptionKey();
    const parts = ciphertext.split(':');
    if (parts.length !== 3) return ciphertext; // Not encrypted, return as-is
    const iv = Buffer.from(parts[0], 'base64');
    const authTag = Buffer.from(parts[1], 'base64');
    const encrypted = parts[2];
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_LENGTH });
    decipher.setAuthTag(authTag);
    let decrypted = decipher.update(encrypted, 'base64', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch {
    // If decryption fails, return as-is (legacy unencrypted key)
    return ciphertext;
  }
}

/** Mask an API key for display — show only first 4 and last 4 chars */
export function maskApiKey(key: string): string {
  if (!key || key.length <= 8) return '****';
  return `${key.slice(0, 4)}${'•'.repeat(Math.min(key.length - 8, 24))}${key.slice(-4)}`;
}
