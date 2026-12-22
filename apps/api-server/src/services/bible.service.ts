import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from '@faithportal/database';
import type {
  BibleAuthoritativeVerse,
  BibleBookData,
  BibleBookMeta,
  BibleCommentaryResponseData,
  BibleCommentaryRow,
  BibleCommentarySections,
  BiblePersistedState,
  BibleStateGetResponseData,
  BibleStatePutResponseData,
  BibleStateResetResponseData,
  BibleUserStateRow,
} from '../types/bible.types.js';

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_UNCACHED = 8;
const RATE_LIMIT_PRUNE_THRESHOLD = 2000;
const GEMINI_TIMEOUT_MS = 20_000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class BibleServiceError extends Error {
  public readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = 'BibleServiceError';
    this.statusCode = statusCode;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stripMarkdownCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  if (fenceMatch && typeof fenceMatch[1] === 'string') {
    return fenceMatch[1].trim();
  }
  return trimmed;
}

function extractGeminiCandidateText(payload: unknown): string | null {
  if (!isRecord(payload)) return null;
  const candidates = payload.candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) return null;
  const firstCandidate = candidates[0];
  if (!isRecord(firstCandidate)) return null;
  const content = firstCandidate.content;
  if (!isRecord(content)) return null;
  const parts = content.parts;
  if (!Array.isArray(parts) || parts.length === 0) return null;
  const chunks: string[] = [];
  for (const part of parts) {
    if (isRecord(part) && typeof part.text === 'string' && part.text.trim().length > 0) {
      chunks.push(part.text);
    }
  }
  if (chunks.length === 0) return null;
  return chunks.join('\n');
}

function parseCommentarySections(rawText: string): BibleCommentarySections | null {
  const cleaned = stripMarkdownCodeFences(rawText);
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return null;
  }
  if (!isRecord(parsed)) return null;

  const easyExplanation =
    typeof parsed.easyExplanation === 'string' ? parsed.easyExplanation.trim() : '';
  const historicalBackground =
    typeof parsed.historicalBackground === 'string' ? parsed.historicalBackground.trim() : '';
  const originalMeaning =
    typeof parsed.originalMeaning === 'string' ? parsed.originalMeaning.trim() : '';
  const application =
    typeof parsed.application === 'string' ? parsed.application.trim() : '';

  if (!easyExplanation || !historicalBackground || !originalMeaning || !application) {
    return null;
  }

  return {
    easyExplanation,
    historicalBackground,
    originalMeaning,
    application,
  };
}

function getCandidateDataDirs(): string[] {
  return [
    path.resolve(process.cwd(), 'apps/app-bible/public/data'),
    path.resolve(process.cwd(), '../app-bible/public/data'),
    path.resolve(process.cwd(), '../../apps/app-bible/public/data'),
    path.resolve(__dirname, '../../../app-bible/public/data'),
    path.resolve(__dirname, '../../../../../apps/app-bible/public/data'),
  ];
}

async function fileExists(targetPath: string): Promise<boolean> {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

export class BibleService {
  private static ensurePromise: Promise<void> | null = null;
  private static resolvedDataDir: string | null = null;
  private static booksMetaMap: Map<number, BibleBookMeta> | null = null;
  private static booksMetaLoadPromise: Promise<Map<number, BibleBookMeta>> | null = null;
  private static bookDataCache = new Map<number, BibleBookData>();
  private static uncachedRateMap = new Map<string, number[]>();

  static async ensureBibleTables(): Promise<void> {
    if (!this.ensurePromise) {
      this.ensurePromise = this.ensureBibleTablesInternal().catch((err: unknown) => {
        this.ensurePromise = null;
        throw err;
      });
    }
    return this.ensurePromise;
  }

  private static async ensureBibleTablesInternal(): Promise<void> {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS bible_ai_commentaries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        book_id INTEGER NOT NULL,
        chapter INTEGER NOT NULL,
        verse INTEGER NOT NULL,
        model TEXT NOT NULL,
        kr_text TEXT NOT NULL,
        en_text TEXT NOT NULL,
        easy_explanation TEXT NOT NULL,
        historical_background TEXT NOT NULL,
        original_meaning TEXT NOT NULL,
        application TEXT NOT NULL,
        is_deleted INTEGER NOT NULL DEFAULT 0,
        deleted_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(book_id, chapter, verse, model)
      )
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_bible_commentaries_lookup
        ON bible_ai_commentaries(book_id, chapter, verse, is_deleted)
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS bible_user_states (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL UNIQUE,
        state_json TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1,
        is_deleted INTEGER NOT NULL DEFAULT 0,
        deleted_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_bible_user_states_active
        ON bible_user_states(user_id, is_deleted)
    `);
  }

  private static async resolveDataDir(): Promise<string> {
    if (this.resolvedDataDir) {
      return this.resolvedDataDir;
    }
    for (const candidate of getCandidateDataDirs()) {
      const metaPath = path.join(candidate, 'books-meta.json');
      if (await fileExists(metaPath)) {
        this.resolvedDataDir = candidate;
        return candidate;
      }
    }
    throw new BibleServiceError(
      503,
      '성경 정본 데이터가 아직 서버에 준비되지 않았습니다. 잠시 후 다시 시도해 주세요.'
    );
  }

  private static async loadBooksMetaMap(): Promise<Map<number, BibleBookMeta>> {
    if (this.booksMetaMap) {
      return this.booksMetaMap;
    }
    if (!this.booksMetaLoadPromise) {
      this.booksMetaLoadPromise = (async () => {
        const dataDir = await this.resolveDataDir();
        const metaPath = path.join(dataDir, 'books-meta.json');
        let rawJson: string;
        try {
          rawJson = await fs.readFile(metaPath, 'utf-8');
        } catch {
          throw new BibleServiceError(
            503,
            '성경 목차 데이터를 읽을 수 없습니다. 잠시 후 다시 시도해 주세요.'
          );
        }

        let parsed: unknown;
        try {
          parsed = JSON.parse(rawJson);
        } catch {
          throw new BibleServiceError(503, '성경 목차 데이터 형식이 올바르지 않습니다.');
        }

        if (!Array.isArray(parsed) || parsed.length === 0) {
          throw new BibleServiceError(503, '성경 목차 데이터가 비어 있습니다.');
        }

        const map = new Map<number, BibleBookMeta>();
        for (const item of parsed) {
          if (
            isRecord(item) &&
            typeof item.id === 'number' &&
            Number.isInteger(item.id) &&
            typeof item.krName === 'string' &&
            typeof item.enName === 'string' &&
            typeof item.chapters === 'number' &&
            Array.isArray(item.chapterVerseCounts)
          ) {
            map.set(item.id, item as unknown as BibleBookMeta);
          }
        }

        if (map.size === 0) {
          throw new BibleServiceError(503, '성경 목차 데이터를 불러오지 못했습니다.');
        }

        this.booksMetaMap = map;
        return map;
      })().catch((err: unknown) => {
        this.booksMetaLoadPromise = null;
        throw err;
      });
    }
    return this.booksMetaLoadPromise;
  }

  private static async loadBookData(bookId: number): Promise<BibleBookData> {
    const cached = this.bookDataCache.get(bookId);
    if (cached) {
      return cached;
    }

    const dataDir = await this.resolveDataDir();
    const padded = String(bookId).padStart(2, '0');
    const bookPath = path.join(dataDir, 'books', `${padded}.json`);

    if (!(await fileExists(bookPath))) {
      throw new BibleServiceError(
        503,
        '해당 성경 권 원문 데이터가 아직 서버에 준비되지 않았습니다.'
      );
    }

    let rawJson: string;
    try {
      rawJson = await fs.readFile(bookPath, 'utf-8');
    } catch {
      throw new BibleServiceError(503, '성경 본문 데이터를 읽는 중 오류가 발생했습니다.');
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      throw new BibleServiceError(503, '성경 본문 데이터 형식이 올바르지 않습니다.');
    }

    if (!isRecord(parsed) || !Array.isArray(parsed.chapters)) {
      throw new BibleServiceError(503, '성경 본문 데이터 구조가 올바르지 않습니다.');
    }

    const bookData = parsed as unknown as BibleBookData;
    this.bookDataCache.set(bookId, bookData);
    return bookData;
  }

  static async resolveAuthoritativeVerse(
    bookId: number,
    chapter: number,
    verse: number
  ): Promise<BibleAuthoritativeVerse> {
    const metaMap = await this.loadBooksMetaMap();
    const bookMeta = metaMap.get(bookId);
    if (!bookMeta) {
      throw new BibleServiceError(400, '존재하지 않는 성경 권 번호(1~66)입니다.');
    }
    if (chapter < 1 || chapter > bookMeta.chapters) {
      throw new BibleServiceError(400, `${bookMeta.krName}에 존재하지 않는 장(${chapter}장)입니다.`);
    }
    const maxVerse = bookMeta.chapterVerseCounts[chapter - 1];
    if (typeof maxVerse !== 'number' || verse < 1 || verse > maxVerse) {
      throw new BibleServiceError(
        400,
        `${bookMeta.krName} ${chapter}장에 존재하지 않는 절(${verse}절)입니다.`
      );
    }

    const bookData = await this.loadBookData(bookId);
    const chapterEntry = bookData.chapters.find((ch) => ch.chapter === chapter);
    const verseEntry = chapterEntry?.verses.find((v) => v.v === verse);
    if (!verseEntry || !verseEntry.kr.trim() || !verseEntry.en.trim()) {
      throw new BibleServiceError(
        400,
        `${bookMeta.krName} ${chapter}:${verse} 구절 본문을 찾을 수 없습니다.`
      );
    }

    return {
      bookId,
      chapter,
      verse,
      krName: bookMeta.krName,
      enName: bookMeta.enName,
      kr: verseEntry.kr.trim(),
      en: verseEntry.en.trim(),
    };
  }

  private static pruneExpiredRateEntries(nowMs: number): void {
    if (this.uncachedRateMap.size <= RATE_LIMIT_PRUNE_THRESHOLD) {
      return;
    }
    const cutoff = nowMs - RATE_LIMIT_WINDOW_MS;
    for (const [key, timestamps] of this.uncachedRateMap.entries()) {
      const fresh = timestamps.filter((ts) => ts > cutoff);
      if (fresh.length === 0) {
        this.uncachedRateMap.delete(key);
      } else {
        this.uncachedRateMap.set(key, fresh);
      }
    }
  }

  private static assertWithinRateLimit(actorKey: string, nowMs: number): number[] {
    this.pruneExpiredRateEntries(nowMs);
    const cutoff = nowMs - RATE_LIMIT_WINDOW_MS;
    const recent = (this.uncachedRateMap.get(actorKey) ?? []).filter((ts) => ts > cutoff);
    if (recent.length >= RATE_LIMIT_MAX_UNCACHED) {
      this.uncachedRateMap.set(actorKey, recent);
      throw new BibleServiceError(
        429,
        'AI 성경 해설 요청이 일시적으로 많습니다. 1분 후 다시 시도해 주세요.'
      );
    }
    return recent;
  }

  private static recordRateLimitHit(actorKey: string, recent: number[], nowMs: number): void {
    recent.push(nowMs);
    this.uncachedRateMap.set(actorKey, recent);
  }

  private static resolveGeminiModel(): string {
    return (process.env.GEMINI_MODEL || '').trim() || 'gemini-2.5-flash';
  }

  private static async generateCommentaryFromGemini(
    authVerse: BibleAuthoritativeVerse,
    model: string,
    apiKey: string
  ): Promise<BibleCommentarySections> {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const prompt = [
      '당신은 개신교 정통 성경 주석과 원어(히브리어·헬라어) 연구에 정통한 목회적 성경 해설가입니다.',
      '아래에 제공된 공인 성경 구절(개역한글 및 KJV)에 대해서만 정확하고 절제된 묵상 해설을 한국어로 작성하세요.',
      '반드시 다음 4개 키를 모두 포함하는 순수 JSON 객체만 반환하세요(마크다운 코드 펜스 금지):',
      '1. "easyExplanation": 본문 흐름에 맞춘 쉽고 명확한 현대 한국어 풀이 (3~4문장)',
      '2. "historicalBackground": 당시 기록 배경, 저자 의도, 역사·문화적 맥락 설명 (3~4문장)',
      '3. "originalMeaning": 구약 히브리어 또는 신약 헬라어 핵심 단어의 원어적 뉘앙스와 신학적 의미 (2~4문장)',
      '4. "application": 오늘날 신앙인의 일상과 기도에 적용할 수 있는 구체적 묵상 포인트 (2~3문장)',
      '',
      `구절: ${authVerse.krName} (${authVerse.enName}) ${authVerse.chapter}:${authVerse.verse}`,
      `개역한글(KRV): ${authVerse.kr}`,
      `KJV(EN): ${authVerse.en}`,
    ].join('\n');

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: prompt }],
            },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.4,
          },
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new BibleServiceError(
          502,
          `AI 성경 해설 생성에 실패했습니다. (외부 응답 코드 ${response.status})`
        );
      }

      const rawPayload = (await response.json().catch(() => null)) as unknown;
      const candidateText = extractGeminiCandidateText(rawPayload);
      if (!candidateText) {
        throw new BibleServiceError(502, 'AI 성경 해설 응답 본문이 비어 있습니다.');
      }

      const sections = parseCommentarySections(candidateText);
      if (!sections) {
        throw new BibleServiceError(
          502,
          'AI 성경 해설 형식을 해석할 수 없습니다. 잠시 후 다시 시도해 주세요.'
        );
      }

      return sections;
    } catch (err: unknown) {
      if (err instanceof BibleServiceError) {
        throw err;
      }
      if (err instanceof Error && err.name === 'AbortError') {
        throw new BibleServiceError(
          502,
          'AI 성경 해설 응답 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요.'
        );
      }
      throw new BibleServiceError(
        502,
        'AI 성경 해설 서버와 통신하지 못했습니다. 잠시 후 다시 시도해 주세요.'
      );
    } finally {
      clearTimeout(timeoutId);
    }
  }

  static async getOrCreateCommentary(
    bookId: number,
    chapter: number,
    verse: number,
    actorKey: string
  ): Promise<BibleCommentaryResponseData> {
    await this.ensureBibleTables();
    const authVerse = await this.resolveAuthoritativeVerse(bookId, chapter, verse);
    const model = this.resolveGeminiModel();

    const cachedRes = await pool.query(
      `SELECT id, book_id, chapter, verse, model, kr_text, en_text,
              easy_explanation, historical_background, original_meaning, application,
              is_deleted, updated_at
       FROM bible_ai_commentaries
       WHERE book_id = $1 AND chapter = $2 AND verse = $3 AND model = $4 AND is_deleted = 0
       LIMIT 1`,
      [authVerse.bookId, authVerse.chapter, authVerse.verse, model]
    );

    const cachedRow = cachedRes.rows[0] as BibleCommentaryRow | undefined;
    if (
      cachedRow &&
      cachedRow.easy_explanation &&
      cachedRow.historical_background &&
      cachedRow.original_meaning &&
      cachedRow.application
    ) {
      return {
        bookId: authVerse.bookId,
        chapter: authVerse.chapter,
        verse: authVerse.verse,
        model,
        cached: true,
        easyExplanation: String(cachedRow.easy_explanation),
        historicalBackground: String(cachedRow.historical_background),
        originalMeaning: String(cachedRow.original_meaning),
        application: String(cachedRow.application),
        updatedAt: String(cachedRow.updated_at || new Date().toISOString()),
      };
    }

    const nowMs = Date.now();
    const recentHits = this.assertWithinRateLimit(actorKey, nowMs);

    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      throw new BibleServiceError(
        503,
        'AI 성경 해설 서비스가 아직 구성되지 않았습니다. (GEMINI_API_KEY 미설정)'
      );
    }

    this.recordRateLimitHit(actorKey, recentHits, nowMs);
    const sections = await this.generateCommentaryFromGemini(authVerse, model, apiKey);

    await pool.query(
      `INSERT INTO bible_ai_commentaries (
        book_id, chapter, verse, model, kr_text, en_text,
        easy_explanation, historical_background, original_meaning, application,
        is_deleted, deleted_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 0, NULL, CURRENT_TIMESTAMP)
      ON CONFLICT(book_id, chapter, verse, model) DO UPDATE SET
        kr_text = excluded.kr_text,
        en_text = excluded.en_text,
        easy_explanation = excluded.easy_explanation,
        historical_background = excluded.historical_background,
        original_meaning = excluded.original_meaning,
        application = excluded.application,
        is_deleted = 0,
        deleted_at = NULL,
        updated_at = CURRENT_TIMESTAMP`,
      [
        authVerse.bookId,
        authVerse.chapter,
        authVerse.verse,
        model,
        authVerse.kr,
        authVerse.en,
        sections.easyExplanation,
        sections.historicalBackground,
        sections.originalMeaning,
        sections.application,
      ]
    );

    const savedRes = await pool.query(
      `SELECT updated_at
       FROM bible_ai_commentaries
       WHERE book_id = $1 AND chapter = $2 AND verse = $3 AND model = $4 AND is_deleted = 0
       LIMIT 1`,
      [authVerse.bookId, authVerse.chapter, authVerse.verse, model]
    );
    const savedRow = savedRes.rows[0] as { updated_at?: string } | undefined;

    return {
      bookId: authVerse.bookId,
      chapter: authVerse.chapter,
      verse: authVerse.verse,
      model,
      cached: false,
      easyExplanation: sections.easyExplanation,
      historicalBackground: sections.historicalBackground,
      originalMeaning: sections.originalMeaning,
      application: sections.application,
      updatedAt: String(savedRow?.updated_at || new Date().toISOString()),
    };
  }

  static async getUserState(userId: number): Promise<BibleStateGetResponseData> {
    await this.ensureBibleTables();
    const res = await pool.query(
      `SELECT id, user_id, state_json, version, is_deleted, updated_at
       FROM bible_user_states
       WHERE user_id = $1 AND is_deleted = 0
       LIMIT 1`,
      [userId]
    );

    const row = res.rows[0] as BibleUserStateRow | undefined;
    if (!row) {
      return {
        state: null,
        version: 0,
        updatedAt: null,
      };
    }

    let parsedState: BiblePersistedState | null = null;
    try {
      const parsed = JSON.parse(row.state_json) as unknown;
      if (isRecord(parsed) && parsed.version === 1) {
        parsedState = parsed as unknown as BiblePersistedState;
      }
    } catch {
      parsedState = null;
    }

    if (!parsedState) {
      return {
        state: null,
        version: 0,
        updatedAt: null,
      };
    }

    return {
      state: parsedState,
      version: Number(row.version || 1),
      updatedAt: String(row.updated_at || parsedState.updatedAt || new Date().toISOString()),
    };
  }

  static async saveUserState(
    userId: number,
    state: BiblePersistedState
  ): Promise<BibleStatePutResponseData> {
    await this.ensureBibleTables();
    const stateJson = JSON.stringify(state);

    await pool.query(
      `INSERT INTO bible_user_states (
        user_id, state_json, version, is_deleted, deleted_at, updated_at
      )
      VALUES ($1, $2, 1, 0, NULL, CURRENT_TIMESTAMP)
      ON CONFLICT(user_id) DO UPDATE SET
        state_json = excluded.state_json,
        version = bible_user_states.version + 1,
        is_deleted = 0,
        deleted_at = NULL,
        updated_at = CURRENT_TIMESTAMP`,
      [userId, stateJson]
    );

    const rowRes = await pool.query(
      `SELECT version, updated_at
       FROM bible_user_states
       WHERE user_id = $1 AND is_deleted = 0
       LIMIT 1`,
      [userId]
    );
    const row = rowRes.rows[0] as { version?: number; updated_at?: string } | undefined;

    return {
      version: Number(row?.version || 1),
      updatedAt: String(row?.updated_at || new Date().toISOString()),
    };
  }

  static async resetUserState(userId: number): Promise<BibleStateResetResponseData> {
    await this.ensureBibleTables();
    await pool.query(
      `UPDATE bible_user_states
       SET is_deleted = 1,
           deleted_at = CURRENT_TIMESTAMP,
           updated_at = CURRENT_TIMESTAMP
       WHERE user_id = $1 AND is_deleted = 0`,
      [userId]
    );
    return { reset: true };
  }
}
