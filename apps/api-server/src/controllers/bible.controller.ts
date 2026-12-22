import type { Context } from 'hono';
import type { SessionUser } from '../middleware/auth.js';
import { BibleService, BibleServiceError } from '../services/bible.service.js';
import type {
  BibleBookmarkItem,
  BibleFontSize,
  BibleHighlightColor,
  BibleHighlightItem,
  BibleNoteItem,
  BiblePaperTheme,
  BiblePersistedState,
  BiblePlanProgressItem,
  BibleReadingMode,
  BibleTranslationMode,
} from '../types/bible.types.js';

const MAX_STATE_BYTES = 524_288; // 512KB
const MAX_BOOKMARKS = 1000;
const MAX_HIGHLIGHTS = 2000;
const MAX_NOTES = 1000;
const MAX_NOTE_LENGTH = 2000;
const MAX_PLAN_PROGRESS = 20;
const MAX_PLAN_DAYS = 366;
const MAX_READ_CHAPTERS = 1189;

const VALID_MODES = new Set<BibleReadingMode>(['feed', 'chapter']);
const VALID_TRANSLATIONS = new Set<BibleTranslationMode>(['kr', 'en', 'parallel']);
const VALID_THEMES = new Set<BiblePaperTheme>(['warm-beige', 'cream-paper', 'clean-white']);
const VALID_FONT_SIZES = new Set<BibleFontSize>(['sm', 'md', 'lg', 'xl']);
const VALID_HIGHLIGHT_COLORS = new Set<BibleHighlightColor>(['amber', 'emerald', 'sky', 'rose']);

const HTML_TAG_REGEX = /<[^>]*>/g;
const CONTROL_CHAR_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const READ_CHAPTER_KEY_REGEX = /^([1-9]|[1-5]\d|6[0-6]):([1-9]\d{0,2})$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isIntInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

function sanitizeNoteText(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .replace(HTML_TAG_REGEX, '')
    .replace(CONTROL_CHAR_REGEX, ' ')
    .trim();
  if (!cleaned || cleaned.length > MAX_NOTE_LENGTH) {
    return null;
  }
  return cleaned;
}

function sanitizeShortString(raw: unknown, maxLen: number): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(CONTROL_CHAR_REGEX, '').trim();
  if (!cleaned || cleaned.length > maxLen) {
    return null;
  }
  return cleaned;
}

function getClientIp(c: Context): string {
  const cfIp = c.req.header('cf-connecting-ip');
  if (cfIp && cfIp.trim()) return cfIp.trim();
  const forwarded = c.req.header('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = c.req.header('x-real-ip');
  if (realIp && realIp.trim()) return realIp.trim();
  return 'unknown';
}

function getAuthenticatedUserId(c: Context): number | null {
  const user = c.get('user') as SessionUser | null | undefined;
  if (!user || typeof user.id !== 'number' || !Number.isInteger(user.id) || user.id <= 0) {
    return null;
  }
  return user.id;
}

function validateAndSanitizeState(rawState: unknown): BiblePersistedState {
  if (!isRecord(rawState)) {
    throw new BibleServiceError(400, '유효한 성경 상태 객체(state)가 필요합니다.');
  }

  let rawSerialized: string;
  try {
    rawSerialized = JSON.stringify(rawState);
  } catch {
    throw new BibleServiceError(400, '성경 상태를 JSON으로 직렬화할 수 없습니다.');
  }
  if (Buffer.byteLength(rawSerialized, 'utf8') > MAX_STATE_BYTES) {
    throw new BibleServiceError(400, '동기화 상태 크기는 512KB를 초과할 수 없습니다.');
  }

  if (rawState.version !== 1) {
    throw new BibleServiceError(400, '지원하지 않는 상태 스키마 버전(version === 1)입니다.');
  }

  if (!isRecord(rawState.lastPosition)) {
    throw new BibleServiceError(400, '마지막 읽기 위치(lastPosition)가 올바르지 않습니다.');
  }
  const pos = rawState.lastPosition;
  if (
    !isIntInRange(pos.bookId, 1, 66) ||
    !isIntInRange(pos.chapter, 1, 150) ||
    !isIntInRange(pos.verse, 1, 176) ||
    typeof pos.mode !== 'string' ||
    !VALID_MODES.has(pos.mode as BibleReadingMode) ||
    typeof pos.translation !== 'string' ||
    !VALID_TRANSLATIONS.has(pos.translation as BibleTranslationMode)
  ) {
    throw new BibleServiceError(400, '마지막 읽기 위치(lastPosition) 필드 값이 유효하지 않습니다.');
  }

  if (
    typeof rawState.theme !== 'string' ||
    !VALID_THEMES.has(rawState.theme as BiblePaperTheme)
  ) {
    throw new BibleServiceError(400, '지원하지 않는 페이퍼 테마(theme)입니다.');
  }

  if (
    typeof rawState.fontSize !== 'string' ||
    !VALID_FONT_SIZES.has(rawState.fontSize as BibleFontSize)
  ) {
    throw new BibleServiceError(400, '지원하지 않는 글자 크기(fontSize)입니다.');
  }

  if (!Array.isArray(rawState.bookmarks) || rawState.bookmarks.length > MAX_BOOKMARKS) {
    throw new BibleServiceError(
      400,
      `북마크 목록 형식이 잘못되었거나 최대 개수(${MAX_BOOKMARKS}개)를 초과했습니다.`
    );
  }
  const bookmarks: BibleBookmarkItem[] = [];
  for (const item of rawState.bookmarks) {
    if (!isRecord(item)) {
      throw new BibleServiceError(400, '북마크 항목 형식이 올바르지 않습니다.');
    }
    const id = sanitizeShortString(item.id, 80);
    const createdAt = sanitizeShortString(item.createdAt, 64);
    if (
      !id ||
      !createdAt ||
      !isIntInRange(item.bookId, 1, 66) ||
      !isIntInRange(item.chapter, 1, 150) ||
      !isIntInRange(item.verse, 1, 176)
    ) {
      throw new BibleServiceError(400, '북마크 항목에 유효하지 않은 값이 포함되어 있습니다.');
    }
    bookmarks.push({
      id,
      bookId: item.bookId,
      chapter: item.chapter,
      verse: item.verse,
      createdAt,
    });
  }

  if (!Array.isArray(rawState.highlights) || rawState.highlights.length > MAX_HIGHLIGHTS) {
    throw new BibleServiceError(
      400,
      `하이라이트 목록 형식이 잘못되었거나 최대 개수(${MAX_HIGHLIGHTS}개)를 초과했습니다.`
    );
  }
  const highlights: BibleHighlightItem[] = [];
  for (const item of rawState.highlights) {
    if (!isRecord(item)) {
      throw new BibleServiceError(400, '하이라이트 항목 형식이 올바르지 않습니다.');
    }
    const id = sanitizeShortString(item.id, 80);
    const updatedAt = sanitizeShortString(item.updatedAt, 64);
    if (
      !id ||
      !updatedAt ||
      !isIntInRange(item.bookId, 1, 66) ||
      !isIntInRange(item.chapter, 1, 150) ||
      !isIntInRange(item.verse, 1, 176) ||
      typeof item.color !== 'string' ||
      !VALID_HIGHLIGHT_COLORS.has(item.color as BibleHighlightColor)
    ) {
      throw new BibleServiceError(400, '하이라이트 항목에 유효하지 않은 값이 포함되어 있습니다.');
    }
    highlights.push({
      id,
      bookId: item.bookId,
      chapter: item.chapter,
      verse: item.verse,
      color: item.color as BibleHighlightColor,
      updatedAt,
    });
  }

  if (!Array.isArray(rawState.notes) || rawState.notes.length > MAX_NOTES) {
    throw new BibleServiceError(
      400,
      `묵상 노트 목록 형식이 잘못되었거나 최대 개수(${MAX_NOTES}개)를 초과했습니다.`
    );
  }
  const notes: BibleNoteItem[] = [];
  for (const item of rawState.notes) {
    if (!isRecord(item)) {
      throw new BibleServiceError(400, '묵상 노트 항목 형식이 올바르지 않습니다.');
    }
    const id = sanitizeShortString(item.id, 80);
    const text = sanitizeNoteText(item.text);
    const updatedAt = sanitizeShortString(item.updatedAt, 64);
    if (
      !id ||
      !text ||
      !updatedAt ||
      !isIntInRange(item.bookId, 1, 66) ||
      !isIntInRange(item.chapter, 1, 150) ||
      !isIntInRange(item.verse, 1, 176)
    ) {
      throw new BibleServiceError(
        400,
        `묵상 노트는 비어 있을 수 없으며 최대 ${MAX_NOTE_LENGTH}자까지 허용됩니다.`
      );
    }
    notes.push({
      id,
      bookId: item.bookId,
      chapter: item.chapter,
      verse: item.verse,
      text,
      updatedAt,
    });
  }

  if (!Array.isArray(rawState.planProgress) || rawState.planProgress.length > MAX_PLAN_PROGRESS) {
    throw new BibleServiceError(
      400,
      `통독 플랜 목록 형식이 잘못되었거나 최대 개수(${MAX_PLAN_PROGRESS}개)를 초과했습니다.`
    );
  }
  const planProgress: BiblePlanProgressItem[] = [];
  for (const item of rawState.planProgress) {
    if (!isRecord(item)) {
      throw new BibleServiceError(400, '통독 플랜 항목 형식이 올바르지 않습니다.');
    }
    const planId = sanitizeShortString(item.planId, 40);
    const startedAt = sanitizeShortString(item.startedAt, 64);
    const updatedAt = sanitizeShortString(item.updatedAt, 64);
    if (
      !planId ||
      !startedAt ||
      !updatedAt ||
      !Array.isArray(item.completedDays) ||
      item.completedDays.length > MAX_PLAN_DAYS
    ) {
      throw new BibleServiceError(400, '통독 플랜 항목에 유효하지 않은 값이 포함되어 있습니다.');
    }
    const completedDaySet = new Set<number>();
    for (const day of item.completedDays) {
      if (!isIntInRange(day, 1, MAX_PLAN_DAYS)) {
        throw new BibleServiceError(400, '통독 플랜 완료 일수 값이 유효하지 않습니다.');
      }
      completedDaySet.add(day);
    }
    planProgress.push({
      planId,
      completedDays: [...completedDaySet].sort((a, b) => a - b),
      startedAt,
      updatedAt,
    });
  }

  if (!Array.isArray(rawState.readChapters) || rawState.readChapters.length > MAX_READ_CHAPTERS) {
    throw new BibleServiceError(
      400,
      `완독 장 목록 형식이 잘못되었거나 최대 개수(${MAX_READ_CHAPTERS}장)를 초과했습니다.`
    );
  }
  const readChapterSet = new Set<string>();
  for (const key of rawState.readChapters) {
    if (typeof key !== 'string') {
      throw new BibleServiceError(400, '완독 장 식별자 형식이 올바르지 않습니다.');
    }
    const match = READ_CHAPTER_KEY_REGEX.exec(key);
    if (!match) {
      throw new BibleServiceError(400, `완독 장 키('${key}')는 'bookId:chapter' 형식이어야 합니다.`);
    }
    const chNum = Number(match[2]);
    if (!Number.isInteger(chNum) || chNum < 1 || chNum > 150) {
      throw new BibleServiceError(400, `완독 장 번호('${key}')가 유효 범위를 벗어났습니다.`);
    }
    readChapterSet.add(key);
  }

  if (!isRecord(rawState.streak)) {
    throw new BibleServiceError(400, '읽기 스트릭(streak) 정보가 올바르지 않습니다.');
  }
  const streakObj = rawState.streak;
  if (
    !isIntInRange(streakObj.current, 0, 100_000) ||
    !isIntInRange(streakObj.longest, 0, 100_000)
  ) {
    throw new BibleServiceError(400, '읽기 스트릭 수치가 올바르지 않습니다.');
  }
  let lastReadDate: string | null = null;
  if (streakObj.lastReadDate !== null && streakObj.lastReadDate !== undefined) {
    const cleanedDate = sanitizeShortString(streakObj.lastReadDate, 40);
    if (!cleanedDate) {
      throw new BibleServiceError(400, '마지막 읽기 날짜(lastReadDate) 형식이 올바르지 않습니다.');
    }
    lastReadDate = cleanedDate;
  }

  const updatedAt = sanitizeShortString(rawState.updatedAt, 64);
  if (!updatedAt) {
    throw new BibleServiceError(400, '상태 갱신 시각(updatedAt)이 필요합니다.');
  }

  const validated: BiblePersistedState = {
    version: 1,
    lastPosition: {
      bookId: pos.bookId,
      chapter: pos.chapter,
      verse: pos.verse,
      mode: pos.mode as BibleReadingMode,
      translation: pos.translation as BibleTranslationMode,
    },
    theme: rawState.theme as BiblePaperTheme,
    fontSize: rawState.fontSize as BibleFontSize,
    bookmarks,
    highlights,
    notes,
    planProgress,
    readChapters: [...readChapterSet],
    streak: {
      current: streakObj.current,
      longest: streakObj.longest,
      lastReadDate,
    },
    updatedAt,
  };

  if (Buffer.byteLength(JSON.stringify(validated), 'utf8') > MAX_STATE_BYTES) {
    throw new BibleServiceError(400, '동기화 상태 크기는 512KB를 초과할 수 없습니다.');
  }

  return validated;
}

type ErrorHttpStatus = 400 | 401 | 403 | 404 | 429 | 500 | 502 | 503;

function toErrorHttpStatus(code: number): ErrorHttpStatus {
  if (
    code === 400 ||
    code === 401 ||
    code === 403 ||
    code === 404 ||
    code === 429 ||
    code === 502 ||
    code === 503
  ) {
    return code;
  }
  return 500;
}

function handleControllerError(c: Context, err: unknown) {
  if (err instanceof BibleServiceError) {
    const status = toErrorHttpStatus(err.statusCode);
    return c.json(
      {
        success: false,
        error: {
          code: status,
          message: err.message,
        },
      },
      status
    );
  }
  console.error('[BibleController] Unexpected error:', err);
  return c.json(
    {
      success: false,
      error: {
        code: 500,
        message: '서버 내부 오류가 발생했습니다.',
      },
    },
    500
  );
}

export class BibleController {
  static async postCommentary(c: Context) {
    try {
      const body = (await c.req.json().catch(() => null)) as unknown;
      if (!isRecord(body)) {
        return c.json(
          {
            success: false,
            error: { code: 400, message: '올바른 JSON 요청 본문이 필요합니다.' },
          },
          400
        );
      }

      const bookId = body.bookId;
      const chapter = body.chapter;
      const verse = body.verse;

      if (
        !isIntInRange(bookId, 1, 66) ||
        !isIntInRange(chapter, 1, 150) ||
        !isIntInRange(verse, 1, 176)
      ) {
        return c.json(
          {
            success: false,
            error: {
              code: 400,
              message: 'bookId(1~66), chapter(1~150), verse(1~176)는 모두 유효한 정수여야 합니다.',
            },
          },
          400
        );
      }

      const userId = getAuthenticatedUserId(c);
      const actorKey = userId !== null ? `user:${userId}` : `ip:${getClientIp(c)}`;

      const data = await BibleService.getOrCreateCommentary(bookId, chapter, verse, actorKey);
      return c.json({ success: true, data });
    } catch (err) {
      return handleControllerError(c, err);
    }
  }

  static async getState(c: Context) {
    try {
      const userId = getAuthenticatedUserId(c);
      if (userId === null) {
        return c.json(
          {
            success: false,
            error: { code: 401, message: '로그인이 필요합니다.' },
          },
          401
        );
      }
      const data = await BibleService.getUserState(userId);
      return c.json({ success: true, data });
    } catch (err) {
      return handleControllerError(c, err);
    }
  }

  static async putState(c: Context) {
    try {
      const userId = getAuthenticatedUserId(c);
      if (userId === null) {
        return c.json(
          {
            success: false,
            error: { code: 401, message: '로그인이 필요합니다.' },
          },
          401
        );
      }

      const body = (await c.req.json().catch(() => null)) as unknown;
      if (!isRecord(body) || body.state === undefined) {
        return c.json(
          {
            success: false,
            error: { code: 400, message: '동기화할 state 객체가 필요합니다.' },
          },
          400
        );
      }

      const validatedState = validateAndSanitizeState(body.state);
      const data = await BibleService.saveUserState(userId, validatedState);
      return c.json({ success: true, data });
    } catch (err) {
      return handleControllerError(c, err);
    }
  }

  static async resetState(c: Context) {
    try {
      const userId = getAuthenticatedUserId(c);
      if (userId === null) {
        return c.json(
          {
            success: false,
            error: { code: 401, message: '로그인이 필요합니다.' },
          },
          401
        );
      }
      const data = await BibleService.resetUserState(userId);
      return c.json({ success: true, data });
    } catch (err) {
      return handleControllerError(c, err);
    }
  }
}
