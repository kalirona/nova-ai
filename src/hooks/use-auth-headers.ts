'use client';

export function authHeaders(): Record<string, string> {
  if (typeof window === 'undefined') {
    return { 'Content-Type': 'application/json' };
  }
  const token = localStorage.getItem('bh_token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(token ? { authorization: `Bearer ${token}` } : {}),
  };
  // Attach workspace context so the server can resolve the correct membership.
  const raw = localStorage.getItem('bh-app-store');
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      const wid = parsed?.state?.workspace?.id;
      if (wid) headers['x-workspace-id'] = wid;
    } catch { /* ignore */ }
  }
  return headers;
}
