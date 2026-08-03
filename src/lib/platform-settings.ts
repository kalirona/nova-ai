import { db } from '@/lib/db';

// Simple in-memory cache with TTL
const cache = new Map<string, { value: string; expires: number }>();
const CACHE_TTL = 60_000;

function getCached(key: string): string | null {
  const entry = cache.get(key);
  if (entry && Date.now() < entry.expires) return entry.value;
  if (entry) cache.delete(key);
  return null;
}

function setCache(key: string, value: string) {
  cache.set(key, { value, expires: Date.now() + CACHE_TTL });
}

/** Get a single platform setting value */
export async function getPlatformSetting(key: string): Promise<string> {
  const cached = getCached(key);
  if (cached !== null) return cached;
  const row = await db.platformSetting.findUnique({ where: { key } });
  const val = row?.value || '';
  setCache(key, val);
  return val;
}

/** Get multiple platform settings at once */
export async function getPlatformSettings(keys: string[]): Promise<Record<string, string>> {
  const results = await db.platformSetting.findMany({
    where: { key: { in: keys } },
  });
  const map: Record<string, string> = {};
  for (const r of results) {
    map[r.key] = r.value;
    setCache(r.key, r.value);
  }
  for (const k of keys) {
    if (!(k in map)) map[k] = '';
  }
  return map;
}

/** Check if maintenance mode is active (cached 30s) */
export async function isMaintenanceMode(): Promise<boolean> {
  const val = await getPlatformSetting('maintenance_mode');
  return val === 'true';
}

/** Get the maintenance message */
export async function getMaintenanceMessage(): Promise<string> {
  return getPlatformSetting('maintenance_message');
}

/** Check if OpenRouter is configured as the AI provider */
export async function isOpenRouterEnabled(): Promise<{
  enabled: boolean;
  apiKey: string;
  siteUrl: string;
  siteName: string;
}> {
  const [provider, apiKey, siteUrl, siteName] = await Promise.all([
    getPlatformSetting('ai_provider'),
    getPlatformSetting('openrouter_api_key'),
    getPlatformSetting('openrouter_site_url'),
    getPlatformSetting('openrouter_site_name'),
  ]);
  return {
    enabled: provider === 'openrouter' && apiKey.length > 0,
    apiKey,
    siteUrl: siteUrl || '',
    siteName: siteName || 'BusinessHub AI',
  };
}
