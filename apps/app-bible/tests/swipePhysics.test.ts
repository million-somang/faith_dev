import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import type { BibleBookData, BibleBookMeta } from '../src/types/bible.ts';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      path.extname(specifier) === '' &&
      context.parentURL
    ) {
      const candidatePath = fileURLToPath(new URL(`${specifier}.ts`, context.parentURL));
      if (existsSync(candidatePath)) {
        return nextResolve(pathToFileURL(candidatePath).href, context);
      }
    }
    return nextResolve(specifier, context);
  },
});

const {
  SWIPE_BOUNDARY_MAX_PX,
  SWIPE_BOUNDARY_RESISTANCE,
  SWIPE_COMMIT_MAX_PX,
  SWIPE_DEADZONE_PX,
  SWIPE_FLICK_MIN_DISTANCE_PX,
  SWIPE_FLICK_VELOCITY_PX_MS,
  SWIPE_VERTICAL_RATIO,
  applyBoundaryResistance,
  detectSwipeAxis,
  shouldCommitSwipe,
} = await import('../src/hooks/useVerticalSwipe.ts');

const { buildAdjacentVersePreview, resolveAdjacentVerseTarget } = await import(
  '../src/hooks/useBibleReader.ts'
);

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(TEST_DIR, '../public/data');

async function readJsonFixture<T>(relativePath: string): Promise<T> {
  const raw = await readFile(path.join(DATA_DIR, relativePath), 'utf8');
  return JSON.parse(raw) as T;
}

const booksMeta = await readJsonFixture<readonly BibleBookMeta[]>('books-meta.json');
const genesisData = await readJsonFixture<BibleBookData>('books/01.json');
const exodusData = await readJsonFixture<BibleBookData>('books/02.json');
const judeData = await readJsonFixture<BibleBookData>('books/65.json');
const revelationData = await readJsonFixture<BibleBookData>('books/66.json');

function getVerseFromBook(book: BibleBookData, chapter: number, verse: number) {
  const ch = book.chapters.find((c) => c.chapter === chapter);
  assert.ok(ch, `Expected chapter ${chapter} in book ${book.bookId}`);
  const entry = ch.verses.find((v) => v.v === verse);
  assert.ok(entry, `Expected verse ${book.bookId}:${chapter}:${verse}`);
  return entry;
}

describe('detectSwipeAxis', () => {
  it('returns undecided while both dx and dy stay inside the 8px deadzone', () => {
    const cases: readonly [number, number][] = [
      [0, 0],
      [7.9, 0],
      [0, -7.9],
      [-7.9, 7.9],
      [4, -6],
    ];
    for (const [dx, dy] of cases) {
      assert.equal(detectSwipeAxis(dx, dy), 'undecided', `dx=${dx}, dy=${dy}`);
    }
    assert.equal(SWIPE_DEADZONE_PX, 8);
    assert.equal(detectSwipeAxis(3, 4, 5), 'undecided');
  });

  it('locks vertical when |dy| >= |dx| * 1.15 outside the deadzone', () => {
    assert.equal(SWIPE_VERTICAL_RATIO, 1.15);
    const cases: readonly [number, number][] = [
      [0, 8],
      [0, -8],
      [10, 11.5],
      [-10, -11.5],
      [5, -24],
      [-7, 9],
    ];
    for (const [dx, dy] of cases) {
      assert.equal(detectSwipeAxis(dx, dy), 'vertical', `dx=${dx}, dy=${dy}`);
    }
  });

  it('locks horizontal when |dy| < |dx| * 1.15 outside the deadzone', () => {
    const cases: readonly [number, number][] = [
      [8, 0],
      [-8, 0],
      [8, 8],
      [10, 11.4],
      [-10, 11.4],
      [25, -12],
    ];
    for (const [dx, dy] of cases) {
      assert.equal(detectSwipeAxis(dx, dy), 'horizontal', `dx=${dx}, dy=${dy}`);
    }
    assert.equal(detectSwipeAxis(10, 14, 8, 1.5), 'horizontal');
  });
});

describe('applyBoundaryResistance', () => {
  it('passes dy through unmodified when moving inside available bounds', () => {
    assert.equal(applyBoundaryResistance(0, true, true), 0);
    assert.equal(applyBoundaryResistance(-120, true, true), -120);
    assert.equal(applyBoundaryResistance(120, true, true), 120);
    assert.equal(applyBoundaryResistance(-120, false, true), -120);
    assert.equal(applyBoundaryResistance(120, true, false), 120);
  });

  it('scales by 0.25x and clamps to ±52px at blocked start/end boundaries', () => {
    assert.equal(SWIPE_BOUNDARY_RESISTANCE, 0.25);
    assert.equal(SWIPE_BOUNDARY_MAX_PX, 52);

    assert.equal(applyBoundaryResistance(-40, true, false), -10);
    assert.equal(applyBoundaryResistance(-208, true, false), -52);
    assert.equal(applyBoundaryResistance(-400, true, false), -52);

    assert.equal(applyBoundaryResistance(40, false, true), 10);
    assert.equal(applyBoundaryResistance(208, false, true), 52);
    assert.equal(applyBoundaryResistance(400, false, true), 52);

    assert.equal(applyBoundaryResistance(-100, true, false, 0.5, 30), -30);
    assert.equal(applyBoundaryResistance(50, false, true, 0.5, 30), 25);
  });
});

describe('shouldCommitSwipe', () => {
  it('maps drag direction (dy < 0 -> +1 next, dy > 0 -> -1 prev) and respects boundaries', () => {
    assert.equal(shouldCommitSwipe(0, 0, 500, true, true), 0);
    assert.equal(shouldCommitSwipe(-100, 0, 500, true, true), 1);
    assert.equal(shouldCommitSwipe(100, 0, 500, true, true), -1);

    assert.equal(shouldCommitSwipe(-120, -1.0, 500, true, false), 0);
    assert.equal(shouldCommitSwipe(120, 1.0, 500, false, true), 0);
    assert.equal(shouldCommitSwipe(-120, 0, 500, false, true), 1);
    assert.equal(shouldCommitSwipe(120, 0, 500, true, false), -1);
  });

  it('commits based on Math.min(84, stageHeight * 0.2) distance threshold', () => {
    assert.equal(SWIPE_COMMIT_MAX_PX, 84);

    // stageHeight = 300 -> threshold = 60
    assert.equal(shouldCommitSwipe(-59, 0, 300, true, true), 0);
    assert.equal(shouldCommitSwipe(-60, 0, 300, true, true), 1);
    assert.equal(shouldCommitSwipe(59, 0, 300, true, true), 0);
    assert.equal(shouldCommitSwipe(60, 0, 300, true, true), -1);

    // stageHeight = 800 -> threshold capped at 84
    assert.equal(shouldCommitSwipe(-83, 0, 800, true, true), 0);
    assert.equal(shouldCommitSwipe(-84, 0, 800, true, true), 1);
    assert.equal(shouldCommitSwipe(83, 0, 800, true, true), 0);
    assert.equal(shouldCommitSwipe(84, 0, 800, true, true), -1);

    // stageHeight <= 0 -> fallback threshold 84
    assert.equal(shouldCommitSwipe(-83, 0, 0, true, true), 0);
    assert.equal(shouldCommitSwipe(-84, 0, 0, true, true), 1);
  });

  it('commits fast flicks only when |velocity| >= 0.35 and |dy| >= 24', () => {
    assert.equal(SWIPE_FLICK_VELOCITY_PX_MS, 0.35);
    assert.equal(SWIPE_FLICK_MIN_DISTANCE_PX, 24);

    assert.equal(shouldCommitSwipe(-24, -0.35, 800, true, true), 1);
    assert.equal(shouldCommitSwipe(24, 0.35, 800, true, true), -1);
    assert.equal(shouldCommitSwipe(-23.9, -0.9, 800, true, true), 0);
    assert.equal(shouldCommitSwipe(-40, -0.34, 800, true, true), 0);
  });
});

describe('resolveAdjacentVerseTarget & buildAdjacentVersePreview (real JSON fixtures)', () => {
  it('returns null when booksMeta is empty or bookId is unknown', () => {
    assert.equal(resolveAdjacentVerseTarget({ bookId: 1, chapter: 1, verse: 1 }, 1, []), null);
    assert.equal(
      resolveAdjacentVerseTarget({ bookId: 99, chapter: 1, verse: 1 }, 1, booksMeta),
      null
    );
  });

  it('resolves same-chapter verses and builds real KRV/KJV previews', () => {
    const nextTarget = resolveAdjacentVerseTarget(
      { bookId: 1, chapter: 1, verse: 1 },
      1,
      booksMeta
    );
    assert.deepEqual(nextTarget, {
      bookId: 1,
      chapter: 1,
      verse: 2,
      isBookBoundary: false,
      isChapterBoundary: false,
    });

    const prevTarget = resolveAdjacentVerseTarget(
      { bookId: 1, chapter: 1, verse: 2 },
      -1,
      booksMeta
    );
    assert.deepEqual(prevTarget, {
      bookId: 1,
      chapter: 1,
      verse: 1,
      isBookBoundary: false,
      isChapterBoundary: false,
    });

    const gen1v2 = getVerseFromBook(genesisData, 1, 2);
    const preview = buildAdjacentVersePreview(nextTarget, booksMeta, genesisData, null);
    assert.deepEqual(preview, {
      bookId: 1,
      krName: '창세기',
      enName: 'Genesis',
      chapter: 1,
      verse: 2,
      kr: gen1v2.kr,
      en: gen1v2.en,
      isBookBoundary: false,
      isChapterBoundary: false,
    });
  });

  it('resolves chapter boundaries (Gen 1:31 <-> Gen 2:1)', () => {
    const forwardTarget = resolveAdjacentVerseTarget(
      { bookId: 1, chapter: 1, verse: 31 },
      1,
      booksMeta
    );
    assert.deepEqual(forwardTarget, {
      bookId: 1,
      chapter: 2,
      verse: 1,
      isBookBoundary: false,
      isChapterBoundary: true,
    });

    const backwardTarget = resolveAdjacentVerseTarget(
      { bookId: 1, chapter: 2, verse: 1 },
      -1,
      booksMeta
    );
    assert.deepEqual(backwardTarget, {
      bookId: 1,
      chapter: 1,
      verse: 31,
      isBookBoundary: false,
      isChapterBoundary: true,
    });

    const gen2v1 = getVerseFromBook(genesisData, 2, 1);
    const gen1v31 = getVerseFromBook(genesisData, 1, 31);
    assert.equal(
      buildAdjacentVersePreview(forwardTarget, booksMeta, genesisData, null)?.kr,
      gen2v1.kr
    );
    assert.equal(
      buildAdjacentVersePreview(backwardTarget, booksMeta, genesisData, null)?.en,
      gen1v31.en
    );
  });

  it('resolves book boundaries (Gen 50:26 <-> Exod 1:1 and Jude 1:25 <-> Rev 1:1)', () => {
    const genToExod = resolveAdjacentVerseTarget(
      { bookId: 1, chapter: 50, verse: 26 },
      1,
      booksMeta
    );
    assert.deepEqual(genToExod, {
      bookId: 2,
      chapter: 1,
      verse: 1,
      isBookBoundary: true,
      isChapterBoundary: true,
    });

    const exodToGen = resolveAdjacentVerseTarget(
      { bookId: 2, chapter: 1, verse: 1 },
      -1,
      booksMeta
    );
    assert.deepEqual(exodToGen, {
      bookId: 1,
      chapter: 50,
      verse: 26,
      isBookBoundary: true,
      isChapterBoundary: true,
    });

    const judeToRev = resolveAdjacentVerseTarget(
      { bookId: 65, chapter: 1, verse: 25 },
      1,
      booksMeta
    );
    assert.deepEqual(judeToRev, {
      bookId: 66,
      chapter: 1,
      verse: 1,
      isBookBoundary: true,
      isChapterBoundary: true,
    });

    const revToJude = resolveAdjacentVerseTarget(
      { bookId: 66, chapter: 1, verse: 1 },
      -1,
      booksMeta
    );
    assert.deepEqual(revToJude, {
      bookId: 65,
      chapter: 1,
      verse: 25,
      isBookBoundary: true,
      isChapterBoundary: true,
    });

    const exod1v1 = getVerseFromBook(exodusData, 1, 1);
    const gen50v26 = getVerseFromBook(genesisData, 50, 26);
    const rev1v1 = getVerseFromBook(revelationData, 1, 1);
    const jude1v25 = getVerseFromBook(judeData, 1, 25);

    assert.deepEqual(
      buildAdjacentVersePreview(genToExod, booksMeta, genesisData, exodusData),
      {
        bookId: 2,
        krName: '출애굽기',
        enName: 'Exodus',
        chapter: 1,
        verse: 1,
        kr: exod1v1.kr,
        en: exod1v1.en,
        isBookBoundary: true,
        isChapterBoundary: true,
      }
    );
    assert.equal(
      buildAdjacentVersePreview(exodToGen, booksMeta, exodusData, genesisData)?.kr,
      gen50v26.kr
    );
    assert.equal(
      buildAdjacentVersePreview(judeToRev, booksMeta, judeData, revelationData)?.en,
      rev1v1.en
    );
    assert.equal(
      buildAdjacentVersePreview(revToJude, booksMeta, revelationData, judeData)?.kr,
      jude1v25.kr
    );
  });

  it('returns null at Bible extremities (Gen 1:1 prev, Rev 22:21 next) and when book data is missing/unloaded', () => {
    assert.equal(
      resolveAdjacentVerseTarget({ bookId: 1, chapter: 1, verse: 1 }, -1, booksMeta),
      null
    );
    assert.equal(
      resolveAdjacentVerseTarget({ bookId: 66, chapter: 22, verse: 21 }, 1, booksMeta),
      null
    );

    const genToExod = resolveAdjacentVerseTarget(
      { bookId: 1, chapter: 50, verse: 26 },
      1,
      booksMeta
    );
    assert.equal(buildAdjacentVersePreview(null, booksMeta, genesisData, exodusData), null);
    assert.equal(buildAdjacentVersePreview(genToExod, booksMeta, genesisData, null), null);
    assert.equal(
      buildAdjacentVersePreview(genToExod, booksMeta, genesisData, revelationData),
      null
    );
    assert.equal(buildAdjacentVersePreview(genToExod, [], genesisData, exodusData), null);

    const sameChapter = resolveAdjacentVerseTarget(
      { bookId: 1, chapter: 1, verse: 1 },
      1,
      booksMeta
    );
    assert.equal(buildAdjacentVersePreview(sameChapter, booksMeta, null, null), null);
  });
});
