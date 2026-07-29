'use client';

export function authHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('bh_token') : null;
  return {
    'Content-Type': 'application/json',
    authorization: token ? `Bearer ${token}` : '',
  };
}
