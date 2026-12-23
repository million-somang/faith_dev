import { parseSteelFrontMetadata } from '../types/steelFront';

export { parseSteelFrontMetadata };

/**
 * XSS 살균, 안전한 URL 검증, 정수 점수 정규화, 제어문자 정제 및 로컬 스토리지 래퍼
 */
export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function sanitizeText(raw: string, maxLength = 120): string {
  // eslint-disable-next-line no-control-regex
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  return cleaned.slice(0, maxLength);
}

/**
 * https://, http://, 단일 슬래시('/') 상대 경로만 허용하고
 * javascript:, data:, vbscript:, // 프로토콜 상대 우회 경로를 차단합니다.
 */
export function sanitizeHref(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function sanitizeIntegerScore(rawScore: unknown): number {
  if (typeof rawScore !== 'number' || !Number.isFinite(rawScore)) return 0;
  return Math.max(0, Math.round(rawScore));
}

export function maskEmail(email: string | null | undefined): string {
  if (!email) return '지휘관';
  const safe = sanitizeText(email, 80);
  const atIndex = safe.indexOf('@');
  if (atIndex <= 1) return safe || '지휘관';
  const local = safe.slice(0, atIndex);
  const domain = safe.slice(atIndex);
  const visible = local.slice(0, Math.min(3, local.length));
  return `${visible}***${domain}`;
}

export const safeStorage = {
  get<T>(key: string, fallback: T): T {
    if (typeof window === 'undefined') return fallback;
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed: unknown = JSON.parse(raw);
      return parsed as T;
    } catch {
      return fallback;
    }
  },

  set<T>(key: string, value: T): boolean {
    if (typeof window === 'undefined') return false;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  },
};
