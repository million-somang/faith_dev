import type {
  BibleBookData,
  BibleBookMeta,
  BibleSearchHit,
  DiscoverTheme,
  ReadingPlan,
  VerseReferenceTarget,
} from '../types/bible';

let booksMetaCache: readonly BibleBookMeta[] | null = null;
let booksMetaPromise: Promise<readonly BibleBookMeta[]> | null = null;

let discoverThemesCache: readonly DiscoverTheme[] | null = null;
let discoverThemesPromise: Promise<readonly DiscoverTheme[]> | null = null;

let readingPlansCache: readonly ReadingPlan[] | null = null;
let readingPlansPromise: Promise<readonly ReadingPlan[]> | null = null;

const bookDataCache = new Map<number, BibleBookData>();
const bookDataInflight = new Map<number, Promise<BibleBookData>>();

export function resolveDataUrl(relPath: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const cleanRel = relPath.replace(/^\/+/, '');
  return `${normalizedBase}data/${cleanRel}`;
}

async function fetchJsonStrict<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!res.ok) {
    throw new Error(`데이터를 불러오지 못했습니다 (HTTP ${res.status})`);
  }
  return (await res.json()) as T;
}

export async function loadBooksMeta(): Promise<readonly BibleBookMeta[]> {
  if (booksMetaCache) return booksMetaCache;
  if (booksMetaPromise) return booksMetaPromise;

  booksMetaPromise = fetchJsonStrict<readonly BibleBookMeta[]>(resolveDataUrl('books-meta.json'))
    .then((data) => {
      booksMetaCache = data;
      return data;
    })
    .finally(() => {
      booksMetaPromise = null;
    });

  return booksMetaPromise;
}

export async function loadBookData(
  bookId: number,
  signal?: AbortSignal
): Promise<BibleBookData> {
  if (!Number.isInteger(bookId) || bookId < 1 || bookId > 66) {
    throw new Error(`유효하지 않은 성경 권 번호입니다: ${bookId}`);
  }
  const cached = bookDataCache.get(bookId);
  if (cached) return cached;

  const existingPromise = bookDataInflight.get(bookId);
  if (existingPromise && !signal) return existingPromise;

  const fileNum = String(bookId).padStart(2, '0');
  const promise = fetchJsonStrict<BibleBookData>(
    resolveDataUrl(`books/${fileNum}.json`),
    signal
  )
    .then((data) => {
      bookDataCache.set(bookId, data);
      return data;
    })
    .finally(() => {
      bookDataInflight.delete(bookId);
    });

  if (!signal) {
    bookDataInflight.set(bookId, promise);
  }
  return promise;
}

export async function loadDiscoverThemes(): Promise<readonly DiscoverTheme[]> {
  if (discoverThemesCache) return discoverThemesCache;
  if (discoverThemesPromise) return discoverThemesPromise;

  discoverThemesPromise = fetchJsonStrict<readonly DiscoverTheme[]>(
    resolveDataUrl('discover-curated.json')
  )
    .then((data) => {
      discoverThemesCache = data;
      return data;
    })
    .finally(() => {
      discoverThemesPromise = null;
    });

  return discoverThemesPromise;
}

export async function loadReadingPlans(): Promise<readonly ReadingPlan[]> {
  if (readingPlansCache) return readingPlansCache;
  if (readingPlansPromise) return readingPlansPromise;

  readingPlansPromise = fetchJsonStrict<readonly ReadingPlan[]>(
    resolveDataUrl('reading-plans.json')
  )
    .then((data) => {
      readingPlansCache = data;
      return data;
    })
    .finally(() => {
      readingPlansPromise = null;
    });

  return readingPlansPromise;
}

export function clampVerseTarget(
  target: VerseReferenceTarget,
  booksMeta: readonly BibleBookMeta[]
): VerseReferenceTarget {
  const safeBookId = Math.max(1, Math.min(66, Math.trunc(target.bookId) || 1));
  const meta = booksMeta.find((b) => b.id === safeBookId);
  if (!meta) {
    return { bookId: 1, chapter: 1, verse: 1 };
  }
  const safeChapter = Math.max(1, Math.min(meta.chapters, Math.trunc(target.chapter) || 1));
  const maxVerse = meta.chapterVerseCounts[safeChapter - 1] ?? 1;
  const safeVerse = Math.max(1, Math.min(maxVerse, Math.trunc(target.verse) || 1));
  return {
    bookId: safeBookId,
    chapter: safeChapter,
    verse: safeVerse,
  };
}

export function parseVerseReference(
  rawQuery: string,
  booksMeta: readonly BibleBookMeta[]
): VerseReferenceTarget | null {
  const trimmed = rawQuery.trim();
  if (!trimmed || booksMeta.length === 0) return null;

  // 예: "요한복음 3:16", "요한복음 3장 16절", "창 1 1", "John 3:16", "창세기 1장"
  const normalized = trimmed
    .replace(/장/g, ':')
    .replace(/절/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const match = /^(.+?)\s+(\d+)(?:[:\s](\d+))?$/.exec(normalized);
  if (!match) return null;

  const bookToken = match[1].trim().toLowerCase();
  const chapterNum = Number(match[2]);
  const verseNum = match[3] ? Number(match[3]) : 1;

  if (!Number.isInteger(chapterNum) || !Number.isInteger(verseNum)) return null;

  const exactBook = booksMeta.find(
    (b) =>
      b.krName.toLowerCase() === bookToken ||
      b.krAbbr.toLowerCase() === bookToken ||
      b.enName.toLowerCase() === bookToken ||
      b.enAbbr.toLowerCase() === bookToken ||
      b.slug.toLowerCase() === bookToken
  );

  const partialBook =
    exactBook ??
    booksMeta.find(
      (b) =>
        b.krName.toLowerCase().startsWith(bookToken) ||
        b.enName.toLowerCase().startsWith(bookToken)
    );

  if (!partialBook) return null;

  return clampVerseTarget(
    {
      bookId: partialBook.id,
      chapter: chapterNum,
      verse: verseNum,
    },
    booksMeta
  );
}

export interface SearchBibleOptions {
  readonly signal?: AbortSignal;
  readonly maxConcurrency?: number;
  readonly maxHits?: number;
  readonly onProgress?: (
    scannedBooks: number,
    totalBooks: number,
    hits: readonly BibleSearchHit[]
  ) => void;
}

export async function searchAllBibleBooks(
  rawQuery: string,
  booksMeta: readonly BibleBookMeta[],
  options: SearchBibleOptions = {}
): Promise<readonly BibleSearchHit[]> {
  const query = rawQuery.trim().toLowerCase();
  if (!query || booksMeta.length === 0) return [];

  const concurrency = Math.max(1, Math.min(6, options.maxConcurrency ?? 6));
  const maxHits = options.maxHits ?? 500;
  const signal = options.signal;

  const perBookHits = new Map<number, BibleSearchHit[]>();
  let nextIndex = 0;
  let scannedCount = 0;
  let totalHitCount = 0;

  const collectOrderedHits = (): BibleSearchHit[] => {
    const merged: BibleSearchHit[] = [];
    for (const meta of booksMeta) {
      const list = perBookHits.get(meta.id);
      if (!list) continue;
      for (const hit of list) {
        merged.push(hit);
        if (merged.length >= maxHits) return merged;
      }
    }
    return merged;
  };

  const worker = async () => {
    while (nextIndex < booksMeta.length) {
      if (signal?.aborted) return;
      if (totalHitCount >= maxHits) return;

      const idx = nextIndex;
      nextIndex += 1;
      const meta = booksMeta[idx];
      if (!meta) return;

      const bookData = await loadBookData(meta.id, signal);
      if (signal?.aborted) return;

      const matches: BibleSearchHit[] = [];
      for (const ch of bookData.chapters) {
        for (const v of ch.verses) {
          if (
            v.kr.toLowerCase().includes(query) ||
            v.en.toLowerCase().includes(query)
          ) {
            matches.push({
              bookId: meta.id,
              krName: meta.krName,
              enName: meta.enName,
              chapter: ch.chapter,
              verse: v.v,
              kr: v.kr,
              en: v.en,
            });
          }
        }
      }

      if (matches.length > 0) {
        perBookHits.set(meta.id, matches);
        totalHitCount += matches.length;
      }
      scannedCount += 1;
      options.onProgress?.(scannedCount, booksMeta.length, collectOrderedHits());
    }
  };

  const workers = Array.from({ length: Math.min(concurrency, booksMeta.length) }, () =>
    worker()
  );
  await Promise.all(workers);

  if (signal?.aborted) {
    return [];
  }

  return collectOrderedHits();
}
