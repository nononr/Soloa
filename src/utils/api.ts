/// <reference types="vite/client" />
// API base URL helper so the same bundle works on web (same-origin) and Capacitor/Android (remote HTTPS API)
const rawBase = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

export const API_BASE_URL = rawBase;

export function apiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return rawBase ? `${rawBase}${normalizedPath}` : normalizedPath;
}

export const SUPPORT_EMAIL = (import.meta.env.VITE_SUPPORT_EMAIL || '').trim();

export interface AiQuotaStatus {
  dailyUsed: number;
  dailyLimit: number;
  dailyRemaining: number;
  monthlyUsed: number;
  monthlyLimit: number;
  monthlyRemaining: number;
  dayKey: string;
  monthKey: string;
  blockedReason: 'daily' | 'monthly' | null;
}

const CLIENT_ID_STORAGE_KEY = 'kakutei_client_id_v1';

export function getKakuteiClientId(): string {
  try {
    const existing = localStorage.getItem(CLIENT_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,80}$/.test(existing)) {
      return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `kkt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem(CLIENT_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return 'kakutei_anon_fallback';
  }
}

export function aiRequestHeaders(): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'X-Kakutei-Client-Id': getKakuteiClientId(),
  };
}

export async function fetchAiQuota(): Promise<AiQuotaStatus | null> {
  try {
    const res = await fetch(apiUrl('/api/ai-quota'), {
      method: 'GET',
      headers: {
        'X-Kakutei-Client-Id': getKakuteiClientId(),
      },
    });
    const data = await res.json();
    if (res.ok && data?.success && data.quota) {
      return data.quota as AiQuotaStatus;
    }
    return null;
  } catch {
    return null;
  }
}
