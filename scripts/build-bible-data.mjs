#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const OUTPUT_DATA_DIR = path.join(ROOT_DIR, 'apps', 'app-bible', 'public', 'data');
const OUTPUT_BOOKS_DIR = path.join(OUTPUT_DATA_DIR, 'books');

const KRV_URLS = [
  'https://raw.githubusercontent.com/thiagobodruk/bible/master/json/ko_krv.json',
  'https://cdn.jsdelivr.net/gh/thiagobodruk/bible@master/json/ko_krv.json',
];

const KJV_URLS = [
  'https://raw.githubusercontent.com/thiagobodruk/bible/master/json/en_kjv.json',
  'https://cdn.jsdelivr.net/gh/thiagobodruk/bible@master/json/en_kjv.json',
];

/**
 * Canonical 66-book metadata (Protestant canon, matching KRV 1961 & KJV order).
 * Categories follow SPEC.md §3.2:
 * '모세오경' | '역사서' | '시가서' | '대선지서' | '소선지서' |
 * '복음서' | '사도행전' | '바울서신' | '일반서신' | '요한계시록'
 */
const CANONICAL_BOOKS = [
  // Old Testament (1..39)
  { id: 1, slug: 'genesis', testament: 'OT', category: '모세오경', krName: '창세기', krAbbr: '창', enName: 'Genesis', enAbbr: 'Gen' },
  { id: 2, slug: 'exodus', testament: 'OT', category: '모세오경', krName: '출애굽기', krAbbr: '출', enName: 'Exodus', enAbbr: 'Exod' },
  { id: 3, slug: 'leviticus', testament: 'OT', category: '모세오경', krName: '레위기', krAbbr: '레', enName: 'Leviticus', enAbbr: 'Lev' },
  { id: 4, slug: 'numbers', testament: 'OT', category: '모세오경', krName: '민수기', krAbbr: '민', enName: 'Numbers', enAbbr: 'Num' },
  { id: 5, slug: 'deuteronomy', testament: 'OT', category: '모세오경', krName: '신명기', krAbbr: '신', enName: 'Deuteronomy', enAbbr: 'Deut' },

  { id: 6, slug: 'joshua', testament: 'OT', category: '역사서', krName: '여호수아', krAbbr: '수', enName: 'Joshua', enAbbr: 'Josh' },
  { id: 7, slug: 'judges', testament: 'OT', category: '역사서', krName: '사사기', krAbbr: '삿', enName: 'Judges', enAbbr: 'Judg' },
  { id: 8, slug: 'ruth', testament: 'OT', category: '역사서', krName: '룻기', krAbbr: '룻', enName: 'Ruth', enAbbr: 'Ruth' },
  { id: 9, slug: '1-samuel', testament: 'OT', category: '역사서', krName: '사무엘상', krAbbr: '삼상', enName: '1 Samuel', enAbbr: '1 Sam' },
  { id: 10, slug: '2-samuel', testament: 'OT', category: '역사서', krName: '사무엘하', krAbbr: '삼하', enName: '2 Samuel', enAbbr: '2 Sam' },
  { id: 11, slug: '1-kings', testament: 'OT', category: '역사서', krName: '열왕기상', krAbbr: '왕상', enName: '1 Kings', enAbbr: '1 Kgs' },
  { id: 12, slug: '2-kings', testament: 'OT', category: '역사서', krName: '열왕기하', krAbbr: '왕하', enName: '2 Kings', enAbbr: '2 Kgs' },
  { id: 13, slug: '1-chronicles', testament: 'OT', category: '역사서', krName: '역대상', krAbbr: '대상', enName: '1 Chronicles', enAbbr: '1 Chr' },
  { id: 14, slug: '2-chronicles', testament: 'OT', category: '역사서', krName: '역대하', krAbbr: '대하', enName: '2 Chronicles', enAbbr: '2 Chr' },
  { id: 15, slug: 'ezra', testament: 'OT', category: '역사서', krName: '에스라', krAbbr: '스', enName: 'Ezra', enAbbr: 'Ezra' },
  { id: 16, slug: 'nehemiah', testament: 'OT', category: '역사서', krName: '느헤미야', krAbbr: '느', enName: 'Nehemiah', enAbbr: 'Neh' },
  { id: 17, slug: 'esther', testament: 'OT', category: '역사서', krName: '에스더', krAbbr: '에', enName: 'Esther', enAbbr: 'Esth' },

  { id: 18, slug: 'job', testament: 'OT', category: '시가서', krName: '욥기', krAbbr: '욥', enName: 'Job', enAbbr: 'Job' },
  { id: 19, slug: 'psalms', testament: 'OT', category: '시가서', krName: '시편', krAbbr: '시', enName: 'Psalms', enAbbr: 'Ps' },
  { id: 20, slug: 'proverbs', testament: 'OT', category: '시가서', krName: '잠언', krAbbr: '잠', enName: 'Proverbs', enAbbr: 'Prov' },
  { id: 21, slug: 'ecclesiastes', testament: 'OT', category: '시가서', krName: '전도서', krAbbr: '전', enName: 'Ecclesiastes', enAbbr: 'Eccl' },
  { id: 22, slug: 'song-of-solomon', testament: 'OT', category: '시가서', krName: '아가', krAbbr: '아', enName: 'Song of Solomon', enAbbr: 'Song' },

  { id: 23, slug: 'isaiah', testament: 'OT', category: '대선지서', krName: '이사야', krAbbr: '사', enName: 'Isaiah', enAbbr: 'Isa' },
  { id: 24, slug: 'jeremiah', testament: 'OT', category: '대선지서', krName: '예레미야', krAbbr: '렘', enName: 'Jeremiah', enAbbr: 'Jer' },
  { id: 25, slug: 'lamentations', testament: 'OT', category: '대선지서', krName: '예레미야애가', krAbbr: '애', enName: 'Lamentations', enAbbr: 'Lam' },
  { id: 26, slug: 'ezekiel', testament: 'OT', category: '대선지서', krName: '에스겔', krAbbr: '겔', enName: 'Ezekiel', enAbbr: 'Ezek' },
  { id: 27, slug: 'daniel', testament: 'OT', category: '대선지서', krName: '다니엘', krAbbr: '단', enName: 'Daniel', enAbbr: 'Dan' },

  { id: 28, slug: 'hosea', testament: 'OT', category: '소선지서', krName: '호세아', krAbbr: '호', enName: 'Hosea', enAbbr: 'Hos' },
  { id: 29, slug: 'joel', testament: 'OT', category: '소선지서', krName: '요엘', krAbbr: '욜', enName: 'Joel', enAbbr: 'Joel' },
  { id: 30, slug: 'amos', testament: 'OT', category: '소선지서', krName: '아모스', krAbbr: '암', enName: 'Amos', enAbbr: 'Amos' },
  { id: 31, slug: 'obadiah', testament: 'OT', category: '소선지서', krName: '오바댜', krAbbr: '옵', enName: 'Obadiah', enAbbr: 'Obad' },
  { id: 32, slug: 'jonah', testament: 'OT', category: '소선지서', krName: '요나', krAbbr: '욘', enName: 'Jonah', enAbbr: 'Jonah' },
  { id: 33, slug: 'micah', testament: 'OT', category: '소선지서', krName: '미가', krAbbr: '미', enName: 'Micah', enAbbr: 'Mic' },
  { id: 34, slug: 'nahum', testament: 'OT', category: '소선지서', krName: '나훔', krAbbr: '나', enName: 'Nahum', enAbbr: 'Nah' },
  { id: 35, slug: 'habakkuk', testament: 'OT', category: '소선지서', krName: '하박국', krAbbr: '합', enName: 'Habakkuk', enAbbr: 'Hab' },
  { id: 36, slug: 'zephaniah', testament: 'OT', category: '소선지서', krName: '스바냐', krAbbr: '습', enName: 'Zephaniah', enAbbr: 'Zeph' },
  { id: 37, slug: 'haggai', testament: 'OT', category: '소선지서', krName: '학개', krAbbr: '학', enName: 'Haggai', enAbbr: 'Hag' },
  { id: 38, slug: 'zechariah', testament: 'OT', category: '소선지서', krName: '스가랴', krAbbr: '슥', enName: 'Zechariah', enAbbr: 'Zech' },
  { id: 39, slug: 'malachi', testament: 'OT', category: '소선지서', krName: '말라기', krAbbr: '말', enName: 'Malachi', enAbbr: 'Mal' },

  // New Testament (40..66)
  { id: 40, slug: 'matthew', testament: 'NT', category: '복음서', krName: '마태복음', krAbbr: '마', enName: 'Matthew', enAbbr: 'Matt' },
  { id: 41, slug: 'mark', testament: 'NT', category: '복음서', krName: '마가복음', krAbbr: '막', enName: 'Mark', enAbbr: 'Mark' },
  { id: 42, slug: 'luke', testament: 'NT', category: '복음서', krName: '누가복음', krAbbr: '눅', enName: 'Luke', enAbbr: 'Luke' },
  { id: 43, slug: 'john', testament: 'NT', category: '복음서', krName: '요한복음', krAbbr: '요', enName: 'John', enAbbr: 'John' },

  { id: 44, slug: 'acts', testament: 'NT', category: '사도행전', krName: '사도행전', krAbbr: '행', enName: 'Acts', enAbbr: 'Acts' },

  { id: 45, slug: 'romans', testament: 'NT', category: '바울서신', krName: '로마서', krAbbr: '롬', enName: 'Romans', enAbbr: 'Rom' },
  { id: 46, slug: '1-corinthians', testament: 'NT', category: '바울서신', krName: '고린도전서', krAbbr: '고전', enName: '1 Corinthians', enAbbr: '1 Cor' },
  { id: 47, slug: '2-corinthians', testament: 'NT', category: '바울서신', krName: '고린도후서', krAbbr: '고후', enName: '2 Corinthians', enAbbr: '2 Cor' },
  { id: 48, slug: 'galatians', testament: 'NT', category: '바울서신', krName: '갈라디아서', krAbbr: '갈', enName: 'Galatians', enAbbr: 'Gal' },
  { id: 49, slug: 'ephesians', testament: 'NT', category: '바울서신', krName: '에베소서', krAbbr: '엡', enName: 'Ephesians', enAbbr: 'Eph' },
  { id: 50, slug: 'philippians', testament: 'NT', category: '바울서신', krName: '빌립보서', krAbbr: '빌', enName: 'Philippians', enAbbr: 'Phil' },
  { id: 51, slug: 'colossians', testament: 'NT', category: '바울서신', krName: '골로새서', krAbbr: '골', enName: 'Colossians', enAbbr: 'Col' },
  { id: 52, slug: '1-thessalonians', testament: 'NT', category: '바울서신', krName: '데살로니가전서', krAbbr: '살전', enName: '1 Thessalonians', enAbbr: '1 Thess' },
  { id: 53, slug: '2-thessalonians', testament: 'NT', category: '바울서신', krName: '데살로니가후서', krAbbr: '살후', enName: '2 Thessalonians', enAbbr: '2 Thess' },
  { id: 54, slug: '1-timothy', testament: 'NT', category: '바울서신', krName: '디모데전서', krAbbr: '딤전', enName: '1 Timothy', enAbbr: '1 Tim' },
  { id: 55, slug: '2-timothy', testament: 'NT', category: '바울서신', krName: '디모데후서', krAbbr: '딤후', enName: '2 Timothy', enAbbr: '2 Tim' },
  { id: 56, slug: 'titus', testament: 'NT', category: '바울서신', krName: '디도서', krAbbr: '딛', enName: 'Titus', enAbbr: 'Titus' },
  { id: 57, slug: 'philemon', testament: 'NT', category: '바울서신', krName: '빌레몬서', krAbbr: '몬', enName: 'Philemon', enAbbr: 'Phlm' },

  { id: 58, slug: 'hebrews', testament: 'NT', category: '일반서신', krName: '히브리서', krAbbr: '히', enName: 'Hebrews', enAbbr: 'Heb' },
  { id: 59, slug: 'james', testament: 'NT', category: '일반서신', krName: '야고보서', krAbbr: '약', enName: 'James', enAbbr: 'Jas' },
  { id: 60, slug: '1-peter', testament: 'NT', category: '일반서신', krName: '베드로전서', krAbbr: '벧전', enName: '1 Peter', enAbbr: '1 Pet' },
  { id: 61, slug: '2-peter', testament: 'NT', category: '일반서신', krName: '베드로후서', krAbbr: '벧후', enName: '2 Peter', enAbbr: '2 Pet' },
  { id: 62, slug: '1-john', testament: 'NT', category: '일반서신', krName: '요한일서', krAbbr: '요일', enName: '1 John', enAbbr: '1 John' },
  { id: 63, slug: '2-john', testament: 'NT', category: '일반서신', krName: '요한이서', krAbbr: '요이', enName: '2 John', enAbbr: '2 John' },
  { id: 64, slug: '3-john', testament: 'NT', category: '일반서신', krName: '요한삼서', krAbbr: '요삼', enName: '3 John', enAbbr: '3 John' },
  { id: 65, slug: 'jude', testament: 'NT', category: '일반서신', krName: '유다서', krAbbr: '유', enName: 'Jude', enAbbr: 'Jude' },

  { id: 66, slug: 'revelation', testament: 'NT', category: '요한계시록', krName: '요한계시록', krAbbr: '계', enName: 'Revelation', enAbbr: 'Rev' },
];

async function fetchJsonWithMirrors(urls, label) {
  let lastError = null;
  for (const url of urls) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 30000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} from ${url}`);
      }
      const rawText = await res.text();
      const cleanedText = rawText.replace(/^\uFEFF/, '');
      const parsed = JSON.parse(cleanedText);
      if (!Array.isArray(parsed) || parsed.length !== 66) {
        throw new Error(`Invalid ${label} structure from ${url}: expected 66 books`);
      }
      console.log(`[fetch] ${label} loaded from ${url} (${parsed.length} books)`);
      return parsed;
    } catch (err) {
      lastError = err;
      console.warn(`[fetch] Failed ${label} mirror ${url}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  throw new Error(`All mirrors failed for ${label}: ${lastError instanceof Error ? lastError.message : String(lastError)}`);
}

/**
 * Normalize the 3 chapter-verse boundary differences between ko_krv.json and en_kjv.json
 * as specified in SPEC.md §3.1 so all 1,189 chapters and 31,102 verses align 1:1.
 */
function normalizeKrvChapterVerses(bookId, chapterNum, rawVerses) {
  const verses = rawVerses.map((v) => String(v).trim());

  // 1. Song of Solomon 6 (Book 22, Chapter 6): KRV 14 verses -> merge v13 + v14 into v13
  if (bookId === 22 && chapterNum === 6) {
    assert.equal(verses.length, 14, 'Expected Song of Solomon 6 in KRV to have 14 raw verses');
    const merged = `${verses[12]} ${verses[13]}`.trim();
    return [...verses.slice(0, 12), merged];
  }

  // 2. 2 Corinthians 13 (Book 47, Chapter 13): KRV 13 verses -> split v11 at "거룩하게 입맞춤으로 서로 문안하라"
  if (bookId === 47 && chapterNum === 13) {
    assert.equal(verses.length, 13, 'Expected 2 Corinthians 13 in KRV to have 13 raw verses');
    const targetPhrase = '거룩하게 입맞춤으로 서로 문안하라';
    const v11Raw = verses[10];
    assert.ok(v11Raw.endsWith(targetPhrase), `Expected 2 Corinthians 13:11 KRV to end with "${targetPhrase}"`);
    const v11 = v11Raw.slice(0, v11Raw.length - targetPhrase.length).trim();
    assert.ok(v11.length > 0, 'Expected non-empty prefix after splitting 2 Corinthians 13:11');
    return [
      ...verses.slice(0, 10),
      v11,
      targetPhrase,
      verses[11],
      verses[12],
    ];
  }

  // 3. 3 John 1 (Book 64, Chapter 1): KRV 15 verses -> merge v14 + v15 into v14
  if (bookId === 64 && chapterNum === 1) {
    assert.equal(verses.length, 15, 'Expected 3 John 1 in KRV to have 15 raw verses');
    const merged = `${verses[13]} ${verses[14]}`.trim();
    return [...verses.slice(0, 13), merged];
  }

  return verses;
}

function buildDiscoverCurated() {
  return [
    {
      id: 'anxiety',
      title: '불안과 두려움',
      subtitle: '흔들리는 마음 위에 흔들리지 않는 평안을 주시는 약속의 말씀',
      accentTone: 'sky',
      verses: [
        {
          bookId: 50,
          chapter: 4,
          verse: 6,
          note: '걱정이 마음을 잠식할 때 염려를 기도로 바꾸어 하나님께 아뢰는 첫걸음입니다.',
        },
        {
          bookId: 50,
          chapter: 4,
          verse: 7,
          note: '우리의 계산을 넘어서는 하나님의 평강이 마음과 생각을 든든히 지켜 줍니다.',
        },
        {
          bookId: 23,
          chapter: 41,
          verse: 10,
          note: '홀로 선 것 같은 순간에도 주님이 함께 계시며 오른손으로 붙들어 주신다는 확신입니다.',
        },
        {
          bookId: 60,
          chapter: 5,
          verse: 7,
          note: '무거운 염려를 스스로 지고 버티지 않고 돌보시는 주님께 온전히 내어 맡기는 말씀입니다.',
        },
        {
          bookId: 19,
          chapter: 23,
          verse: 4,
          note: '앞이 보이지 않는 어두운 골짜기에서도 목자 되신 주님의 동행이 두려움을 이기게 합니다.',
        },
        {
          bookId: 43,
          chapter: 14,
          verse: 27,
          note: '세상이 줄 수 없는 깊은 평안을 선물로 주시며 두려워하지 말라 말씀하십니다.',
        },
      ],
    },
    {
      id: 'comfort',
      title: '슬픔과 위로',
      subtitle: '지친 영혼과 눈물 곁에 가장 가까이 다가오시는 하나님의 손길',
      accentTone: 'rose',
      verses: [
        {
          bookId: 40,
          chapter: 11,
          verse: 28,
          note: '삶의 무게에 눌려 숨 고를 틈조차 없을 때, 주님 품에서 참된 쉼을 얻으라는 초청입니다.',
        },
        {
          bookId: 19,
          chapter: 34,
          verse: 18,
          note: '마음이 상하고 무너진 순간일수록 하나님은 멀리 계시지 않고 가장 가까이 머무르십니다.',
        },
        {
          bookId: 47,
          chapter: 1,
          verse: 3,
          note: '우리의 아픔을 외면하지 않으시는 자비의 아버지, 모든 위로의 근원 되신 하나님을 찬양합니다.',
        },
        {
          bookId: 19,
          chapter: 147,
          verse: 3,
          note: '드러내지 못한 내면의 상처까지 섬세하게 어루만지고 싸매어 주시는 회복의 말씀입니다.',
        },
        {
          bookId: 66,
          chapter: 21,
          verse: 4,
          note: '마침내 모든 눈물을 닦아 주시고 슬픔과 아픔이 끝나는 영원한 소망을 보여 줍니다.',
        },
        {
          bookId: 45,
          chapter: 8,
          verse: 26,
          note: '기도할 말조차 나오지 않을 만큼 지친 날에도 성령께서 말할 수 없는 탄식으로 함께 기도하십니다.',
        },
      ],
    },
    {
      id: 'gratitude',
      title: '감사와 기쁨',
      subtitle: '평범한 일상 속에 담긴 크고 작은 은혜를 기억하며 드리는 고백',
      accentTone: 'amber',
      verses: [
        {
          bookId: 52,
          chapter: 5,
          verse: 16,
          note: '기쁨은 조건에서 오지 않고 주님과의 관계에서 흘러나오는 믿음의 태도입니다.',
        },
        {
          bookId: 52,
          chapter: 5,
          verse: 18,
          note: '좋아 보이는 일뿐 아니라 이해되지 않는 하루까지도 감사의 눈으로 바라보게 합니다.',
        },
        {
          bookId: 19,
          chapter: 107,
          verse: 1,
          note: '변함없이 선하시고 인자하심이 영원한 하나님을 기억할 때 감사의 이유가 새롭게 보입니다.',
        },
        {
          bookId: 19,
          chapter: 118,
          verse: 24,
          note: '오늘이라는 하루가 주께서 친히 허락하신 선물임을 기억하며 기쁨으로 하루를 엽니다.',
        },
        {
          bookId: 50,
          chapter: 4,
          verse: 4,
          note: '환경이 흔들려도 주 안에서 누리는 기쁨은 빼앗기지 않는 견고한 힘입니다.',
        },
        {
          bookId: 19,
          chapter: 103,
          verse: 2,
          note: '이미 베풀어 주신 수많은 은혜를 하나씩 떠올리며 영혼이 다시 감사를 회복하게 합니다.',
        },
      ],
    },
    {
      id: 'wisdom',
      title: '지혜와 인도',
      subtitle: '결정의 기로에서 바른 분별과 빛을 비추어 주시는 말씀의 나침반',
      accentTone: 'indigo',
      verses: [
        {
          bookId: 20,
          chapter: 3,
          verse: 5,
          note: '내 경험과 판단을 앞세우기 전에 먼저 마음을 다해 하나님을 신뢰하는 지혜의 기초입니다.',
        },
        {
          bookId: 20,
          chapter: 3,
          verse: 6,
          note: '작은 선택에서 큰 결정까지 주님을 인정할 때 막힌 듯한 길도 선하게 인도해 가십니다.',
        },
        {
          bookId: 59,
          chapter: 1,
          verse: 5,
          note: '지혜가 모자랄 때 망설이지 말고 꾸짖지 아니하시고 후히 주시는 하나님께 구하라는 약속입니다.',
        },
        {
          bookId: 19,
          chapter: 119,
          verse: 105,
          note: '먼 미래가 다 보이지 않아도 한 걸음 내딛을 만큼의 빛을 오늘의 말씀이 비추어 줍니다.',
        },
        {
          bookId: 20,
          chapter: 16,
          verse: 9,
          note: '성실히 계획을 세우되 최종적인 발걸음의 주권은 하나님께 맡기는 겸손한 믿음입니다.',
        },
        {
          bookId: 24,
          chapter: 29,
          verse: 11,
          note: '우리를 향한 하나님의 계획은 재앙이 아니라 평안과 미래의 소망이라는 든든한 선언입니다.',
        },
      ],
    },
    {
      id: 'love',
      title: '사랑과 용서',
      subtitle: '먼저 우리를 사랑하신 십자가의 은혜로 이웃을 품고 화해하는 삶',
      accentTone: 'emerald',
      verses: [
        {
          bookId: 43,
          chapter: 3,
          verse: 16,
          note: '기독교 신앙의 심장부인 하나님의 아낌없는 사랑과 영원한 생명의 약속을 담고 있습니다.',
        },
        {
          bookId: 46,
          chapter: 13,
          verse: 4,
          note: '감정의 흔들림을 넘어 오래 참고 온유하게 상대를 대하는 참사랑의 모습을 보여 줍니다.',
        },
        {
          bookId: 46,
          chapter: 13,
          verse: 13,
          note: '모든 은사와 수고가 지나간 자리에도 영원히 남아 빛나는 가장 큰 가치는 사랑입니다.',
        },
        {
          bookId: 49,
          chapter: 4,
          verse: 32,
          note: '내가 먼저 받은 용서를 기억할 때, 서운함과 미움을 내려놓고 인자함으로 품을 수 있습니다.',
        },
        {
          bookId: 62,
          chapter: 4,
          verse: 19,
          note: '사랑할 힘이 부족해 보일 때마다 먼저 우리를 사랑하신 주님의 은혜가 출발점이 됩니다.',
        },
        {
          bookId: 45,
          chapter: 5,
          verse: 8,
          note: '자격이 갖추어지기 전, 연약한 모습 그대로일 때 이미 증명된 변함없는 사랑입니다.',
        },
      ],
    },
    {
      id: 'hope',
      title: '소망과 인내',
      subtitle: '길어지는 기다림의 터널 속에서도 꺼지지 않는 믿음의 등불',
      accentTone: 'violet',
      verses: [
        {
          bookId: 45,
          chapter: 8,
          verse: 28,
          note: '지금 당장 이해되지 않는 조각들까지도 하나님은 합력하여 선으로 빚어 가십니다.',
        },
        {
          bookId: 23,
          chapter: 40,
          verse: 31,
          note: '내 힘이 바닥난 자리에서 여호와를 앙망할 때 독수리 날개 치며 오르는 새 힘을 주십니다.',
        },
        {
          bookId: 45,
          chapter: 15,
          verse: 13,
          note: '소망의 하나님께서 믿음 안에서 기쁨과 평강을 넘치게 채워 주시기를 구하는 축복입니다.',
        },
        {
          bookId: 58,
          chapter: 11,
          verse: 1,
          note: '눈에 잡히지 않는 약속을 말씀에 근거해 오늘의 현실로 붙드는 믿음의 정의입니다.',
        },
        {
          bookId: 47,
          chapter: 4,
          verse: 16,
          note: '겉의 피로와 한계가 깊어져도 내면의 영혼은 주님 안에서 날마다 새롭게 빚어집니다.',
        },
        {
          bookId: 19,
          chapter: 42,
          verse: 11,
          note: '마음이 낙심될 때마다 스스로를 향해 다시 하나님을 바라보라 일깨우는 영혼의 노래입니다.',
        },
      ],
    },
    {
      id: 'prayer',
      title: '새벽 묵상과 기도',
      subtitle: '분주한 하루를 열기 전, 조용히 주님의 음성을 구하는 경건의 시간',
      accentTone: 'teal',
      verses: [
        {
          bookId: 19,
          chapter: 5,
          verse: 3,
          note: '아침의 첫 소리를 하나님께 올려 드리며 기대함으로 하루의 응답을 바라봅니다.',
        },
        {
          bookId: 40,
          chapter: 7,
          verse: 7,
          note: '구하며 찾고 두드리는 꾸준한 기도를 결코 외면하지 않으신다는 주님의 약속입니다.',
        },
        {
          bookId: 24,
          chapter: 33,
          verse: 3,
          note: '우리가 상상하지 못한 크고 비밀한 일을 보여 주시겠다며 부르짖어 기도하라 초청하십니다.',
        },
        {
          bookId: 41,
          chapter: 1,
          verse: 35,
          note: '바쁜 사역 속에서도 새벽 미명에 한적한 곳을 찾아 기도하신 예수님의 발자취를 따릅니다.',
        },
        {
          bookId: 62,
          chapter: 5,
          verse: 14,
          note: '기도는 내 고집을 관철하는 시간이 아니라 하나님의 선한 뜻에 마음을 맞추는 담대한 대화입니다.',
        },
        {
          bookId: 19,
          chapter: 143,
          verse: 8,
          note: '눈을 뜨는 아침마다 주의 인자하신 말씀을 먼저 듣고 나아갈 길을 묻는 기도입니다.',
        },
      ],
    },
    {
      id: 'work',
      title: '일터와 사명',
      subtitle: '맡겨진 자리에서 성실함과 사랑으로 하나님의 빛을 드러내는 부르심',
      accentTone: 'orange',
      verses: [
        {
          bookId: 51,
          chapter: 3,
          verse: 23,
          note: '사람의 평가나 시선보다 주님께 드리듯 마음을 다할 때 일터가 예배의 자리가 됩니다.',
        },
        {
          bookId: 19,
          chapter: 90,
          verse: 17,
          note: '우리 손의 작은 수고 위에 하나님의 은총이 머물러 열매가 견고해지기를 구합니다.',
        },
        {
          bookId: 40,
          chapter: 5,
          verse: 16,
          note: '말보다 정직하고 따뜻한 삶의 열매를 통해 자연스럽게 하나님께 영광을 돌리는 사명입니다.',
        },
        {
          bookId: 20,
          chapter: 16,
          verse: 3,
          note: '우리가 맡은 일과 계획을 주님께 올려 드릴 때 생각과 방향이 바르게 세워집니다.',
        },
        {
          bookId: 49,
          chapter: 2,
          verse: 10,
          note: '우연히 존재하는 사람은 없으며 각자의 자리에서 선한 일을 감당하도록 지으심을 받았습니다.',
        },
        {
          bookId: 33,
          chapter: 6,
          verse: 8,
          note: '공의를 행하고 인자를 사랑하며 겸손히 하나님과 동행하는 것이 삶의 변치 않는 기준입니다.',
        },
      ],
    },
  ];
}

function formatPassagesTitle(passages, booksMetaById) {
  if (passages.length === 0) return '';
  const first = passages[0];
  const last = passages[passages.length - 1];
  const firstBook = booksMetaById.get(first.bookId);
  const lastBook = booksMetaById.get(last.bookId);
  if (passages.length === 1) {
    return first.startChapter === first.endChapter
      ? `${firstBook.krName} ${first.startChapter}장`
      : `${firstBook.krName} ${first.startChapter}–${first.endChapter}장`;
  }
  const startLabel = `${firstBook.krAbbr} ${first.startChapter}장`;
  const endLabel = `${lastBook.krAbbr} ${last.endChapter}장`;
  return `${startLabel} ~ ${endLabel}`;
}

function groupSequentialChapters(chapterItems) {
  const passages = [];
  for (const item of chapterItems) {
    const prev = passages[passages.length - 1];
    if (prev && prev.bookId === item.bookId && prev.endChapter + 1 === item.chapter) {
      prev.endChapter = item.chapter;
    } else {
      passages.push({
        bookId: item.bookId,
        startChapter: item.chapter,
        endChapter: item.chapter,
      });
    }
  }
  return passages;
}

function buildReadingPlans(booksMeta) {
  const booksMetaById = new Map(booksMeta.map((b) => [b.id, b]));

  // 1. 7-day plan: 핵심 복음·시편·잠언 7일 입문 통독
  const sevenDayRaw = [
    {
      day: 1,
      title: '창조와 복 있는 사람 (창 1–3 · 시 1–2)',
      passages: [
        { bookId: 1, startChapter: 1, endChapter: 3 },
        { bookId: 19, startChapter: 1, endChapter: 2 },
      ],
    },
    {
      day: 2,
      title: '선한 목자와 지혜의 길 (시 23, 91 · 잠 3)',
      passages: [
        { bookId: 19, startChapter: 23, endChapter: 23 },
        { bookId: 19, startChapter: 91, endChapter: 91 },
        { bookId: 20, startChapter: 3, endChapter: 3 },
      ],
    },
    {
      day: 3,
      title: '산상수훈과 하나님 나라 (마 5–7)',
      passages: [{ bookId: 40, startChapter: 5, endChapter: 7 }],
    },
    {
      day: 4,
      title: '말씀이 되신 예수 그리스도 (요 1, 3, 14–15)',
      passages: [
        { bookId: 43, startChapter: 1, endChapter: 1 },
        { bookId: 43, startChapter: 3, endChapter: 3 },
        { bookId: 43, startChapter: 14, endChapter: 15 },
      ],
    },
    {
      day: 5,
      title: '성령 안에서의 새 생명과 사랑 (롬 8 · 고전 13 · 갈 5)',
      passages: [
        { bookId: 45, startChapter: 8, endChapter: 8 },
        { bookId: 46, startChapter: 13, endChapter: 13 },
        { bookId: 48, startChapter: 5, endChapter: 5 },
      ],
    },
    {
      day: 6,
      title: '기쁨과 믿음의 여정 (빌 4 · 약 1 · 히 11)',
      passages: [
        { bookId: 50, startChapter: 4, endChapter: 4 },
        { bookId: 59, startChapter: 1, endChapter: 1 },
        { bookId: 58, startChapter: 11, endChapter: 11 },
      ],
    },
    {
      day: 7,
      title: '위로의 약속과 새 하늘·새 땅 (시 121 · 사 40 · 계 21–22)',
      passages: [
        { bookId: 19, startChapter: 121, endChapter: 121 },
        { bookId: 23, startChapter: 40, endChapter: 40 },
        { bookId: 66, startChapter: 21, endChapter: 22 },
      ],
    },
  ];
  const sevenDayTotalChapters = sevenDayRaw.reduce(
    (sum, d) => sum + d.passages.reduce((s, p) => s + (p.endChapter - p.startChapter + 1), 0),
    0
  );

  // 2. 30-day plan: 신약 전체(260장) + 시편 1–30편 집중 30일 통독 (총 290장)
  const ntChapters = [];
  for (const book of booksMeta) {
    if (book.testament === 'NT') {
      for (let ch = 1; ch <= book.chapters; ch += 1) {
        ntChapters.push({ bookId: book.id, chapter: ch });
      }
    }
  }
  assert.equal(ntChapters.length, 260, 'New Testament must contain 260 chapters');
  const ntBase = Math.floor(ntChapters.length / 30); // 8
  const ntRem = ntChapters.length % 30; // 20
  let ntCursor = 0;
  const thirtyDayDays = [];
  for (let day = 1; day <= 30; day += 1) {
    const count = ntBase + (day <= ntRem ? 1 : 0);
    const slice = ntChapters.slice(ntCursor, ntCursor + count);
    ntCursor += count;
    const ntPassages = groupSequentialChapters(slice);
    const psalmPassage = { bookId: 19, startChapter: day, endChapter: day };
    const passages = [...ntPassages, psalmPassage];
    const ntTitle = formatPassagesTitle(ntPassages, booksMetaById);
    thirtyDayDays.push({
      day,
      title: `${ntTitle} · 시편 ${day}편`,
      passages,
    });
  }
  assert.equal(ntCursor, 260, '30-day plan must distribute all 260 NT chapters');
  const thirtyDayTotalChapters = thirtyDayDays.reduce(
    (sum, d) => sum + d.passages.reduce((s, p) => s + (p.endChapter - p.startChapter + 1), 0),
    0
  );

  // 3. 90-day plan: 성경 66권 전체(1,189장) 90일 완독 플랜
  const allChapters = [];
  for (const book of booksMeta) {
    for (let ch = 1; ch <= book.chapters; ch += 1) {
      allChapters.push({ bookId: book.id, chapter: ch });
    }
  }
  assert.equal(allChapters.length, 1189, 'Total chapters across 66 books must be 1189');
  const fullBase = Math.floor(allChapters.length / 90); // 13
  const fullRem = allChapters.length % 90; // 19
  let fullCursor = 0;
  const ninetyDayDays = [];
  for (let day = 1; day <= 90; day += 1) {
    const count = fullBase + (day <= fullRem ? 1 : 0);
    const slice = allChapters.slice(fullCursor, fullCursor + count);
    fullCursor += count;
    const passages = groupSequentialChapters(slice);
    ninetyDayDays.push({
      day,
      title: formatPassagesTitle(passages, booksMetaById),
      passages,
    });
  }
  assert.equal(fullCursor, 1189, '90-day plan must distribute all 1189 chapters');

  return [
    {
      id: '7-day',
      title: '핵심 복음·시편·잠언 7일 입문 통독',
      subtitle: '성경의 핵심 메시지와 복음의 정수를 일주일 동안 부담 없이 묵상하는 입문 플랜',
      totalDays: 7,
      totalChapters: sevenDayTotalChapters,
      days: sevenDayRaw,
    },
    {
      id: '30-day',
      title: '신약·시편 집중 30일 통독',
      subtitle: '한 달 동안 신약 27권 전체와 시편 1–30편을 매일 균형 있게 완독하는 플랜',
      totalDays: 30,
      totalChapters: thirtyDayTotalChapters,
      days: thirtyDayDays,
    },
    {
      id: '90-day',
      title: '성경 66권 전체 90일 완독',
      subtitle: '창세기부터 요한계시록까지 1,189장을 하루 약 13–14장씩 90일 만에 완독하는 플랜',
      totalDays: 90,
      totalChapters: 1189,
      days: ninetyDayDays,
    },
  ];
}

async function runIntegrityAssertions() {
  const booksMetaRaw = await fs.readFile(path.join(OUTPUT_DATA_DIR, 'books-meta.json'), 'utf8');
  const booksMeta = JSON.parse(booksMetaRaw);
  assert.equal(booksMeta.length, 66, 'books-meta.json must contain exactly 66 books');

  const bookMap = new Map();
  let totalChapters = 0;
  let totalVerses = 0;
  let emptyKrCount = 0;
  let emptyEnCount = 0;

  for (let i = 0; i < 66; i += 1) {
    const meta = booksMeta[i];
    const bookId = i + 1;
    assert.equal(meta.id, bookId, `Book meta id mismatch at index ${i}`);
    assert.equal(meta.chapterVerseCounts.length, meta.chapters, `chapterVerseCounts length mismatch for book ${bookId}`);

    const paddedId = String(bookId).padStart(2, '0');
    const bookRaw = await fs.readFile(path.join(OUTPUT_BOOKS_DIR, `${paddedId}.json`), 'utf8');
    const bookData = JSON.parse(bookRaw);

    assert.equal(bookData.bookId, bookId, `bookId mismatch in ${paddedId}.json`);
    assert.equal(bookData.krName, meta.krName, `krName mismatch in ${paddedId}.json`);
    assert.equal(bookData.enName, meta.enName, `enName mismatch in ${paddedId}.json`);
    assert.equal(bookData.chapters.length, meta.chapters, `chapters length mismatch in ${paddedId}.json`);

    let bookVerseSum = 0;
    for (let c = 0; c < bookData.chapters.length; c += 1) {
      const chObj = bookData.chapters[c];
      const expectedCh = c + 1;
      assert.equal(chObj.chapter, expectedCh, `Chapter number mismatch in book ${bookId}`);
      assert.equal(
        chObj.verses.length,
        meta.chapterVerseCounts[c],
        `Verse count mismatch at book ${bookId} chapter ${expectedCh}`
      );

      for (let vIdx = 0; vIdx < chObj.verses.length; vIdx += 1) {
        const entry = chObj.verses[vIdx];
        assert.equal(entry.v, vIdx + 1, `Non-sequential verse number at ${bookId}:${expectedCh}`);
        if (typeof entry.kr !== 'string' || entry.kr.trim().length === 0) emptyKrCount += 1;
        if (typeof entry.en !== 'string' || entry.en.trim().length === 0) emptyEnCount += 1;
      }

      totalChapters += 1;
      bookVerseSum += chObj.verses.length;
    }

    assert.equal(bookVerseSum, meta.verses, `Book verse sum mismatch for book ${bookId}`);
    totalVerses += bookVerseSum;
    bookMap.set(bookId, bookData);
  }

  assert.equal(totalChapters, 1189, 'Total chapters must equal 1189');
  assert.equal(totalVerses, 31102, 'Total verses must equal 31102');
  assert.equal(emptyKrCount, 0, 'Empty kr verses must equal 0');
  assert.equal(emptyEnCount, 0, 'Empty en verses must equal 0');

  // Verify discover-curated.json
  const discoverRaw = await fs.readFile(path.join(OUTPUT_DATA_DIR, 'discover-curated.json'), 'utf8');
  assert.ok(!/faithlink/i.test(discoverRaw), 'discover-curated.json must not contain FaithLink');
  const discover = JSON.parse(discoverRaw);
  assert.equal(discover.length, 8, 'discover-curated.json must contain exactly 8 themes');
  const expectedThemeIds = ['anxiety', 'comfort', 'gratitude', 'wisdom', 'love', 'hope', 'prayer', 'work'];
  assert.deepEqual(
    discover.map((t) => t.id),
    expectedThemeIds,
    'discover-curated.json theme IDs must match specification'
  );

  let discoverVerseCount = 0;
  for (const theme of discover) {
    assert.ok(theme.title.trim().length > 0 && theme.subtitle.trim().length > 0, `Empty title/subtitle in theme ${theme.id}`);
    assert.ok(Array.isArray(theme.verses) && theme.verses.length > 0, `Empty verses in theme ${theme.id}`);
    for (const ref of theme.verses) {
      const book = bookMap.get(ref.bookId);
      assert.ok(book, `Invalid bookId ${ref.bookId} in discover theme ${theme.id}`);
      const ch = book.chapters[ref.chapter - 1];
      assert.ok(ch, `Invalid chapter ${ref.bookId}:${ref.chapter} in discover theme ${theme.id}`);
      const verseEntry = ch.verses[ref.verse - 1];
      assert.ok(verseEntry && verseEntry.v === ref.verse, `Invalid verse ${ref.bookId}:${ref.chapter}:${ref.verse} in theme ${theme.id}`);
      assert.ok(typeof ref.note === 'string' && ref.note.trim().length > 0, `Empty note in theme ${theme.id}`);
      discoverVerseCount += 1;
    }
  }

  // Verify reading-plans.json
  const plansRaw = await fs.readFile(path.join(OUTPUT_DATA_DIR, 'reading-plans.json'), 'utf8');
  assert.ok(!/faithlink/i.test(plansRaw), 'reading-plans.json must not contain FaithLink');
  const plans = JSON.parse(plansRaw);
  assert.equal(plans.length, 3, 'reading-plans.json must contain exactly 3 plans');
  assert.deepEqual(
    plans.map((p) => p.id),
    ['7-day', '30-day', '90-day'],
    'reading-plans.json plan IDs must be 7-day, 30-day, 90-day'
  );

  const metaById = new Map(booksMeta.map((b) => [b.id, b]));
  for (const plan of plans) {
    assert.equal(plan.days.length, plan.totalDays, `totalDays mismatch in plan ${plan.id}`);
    let chapterSum = 0;
    for (let idx = 0; idx < plan.days.length; idx += 1) {
      const dayItem = plan.days[idx];
      assert.equal(dayItem.day, idx + 1, `Sequential day mismatch in plan ${plan.id}`);
      assert.ok(dayItem.passages.length > 0, `Empty passages in plan ${plan.id} day ${dayItem.day}`);
      for (const p of dayItem.passages) {
        const meta = metaById.get(p.bookId);
        assert.ok(meta, `Invalid bookId ${p.bookId} in plan ${plan.id}`);
        assert.ok(
          Number.isInteger(p.startChapter) &&
            Number.isInteger(p.endChapter) &&
            p.startChapter >= 1 &&
            p.startChapter <= p.endChapter &&
            p.endChapter <= meta.chapters,
          `Invalid chapter range ${p.bookId}:${p.startChapter}-${p.endChapter} in plan ${plan.id}`
        );
        chapterSum += p.endChapter - p.startChapter + 1;
      }
    }
    assert.equal(chapterSum, plan.totalChapters, `totalChapters mismatch in plan ${plan.id}`);
  }

  // Strict 100% sequential 1,189-chapter coverage check for 90-day plan
  const ninetyDayPlan = plans.find((p) => p.id === '90-day');
  assert.ok(ninetyDayPlan, '90-day plan missing');
  const seenChapters = new Set();
  const sequentialOrder = [];
  for (const dayItem of ninetyDayPlan.days) {
    for (const p of dayItem.passages) {
      for (let ch = p.startChapter; ch <= p.endChapter; ch += 1) {
        const key = `${p.bookId}:${ch}`;
        assert.ok(!seenChapters.has(key), `Duplicate chapter ${key} in 90-day plan`);
        seenChapters.add(key);
        sequentialOrder.push(key);
      }
    }
  }
  const canonicalOrder = [];
  for (const meta of booksMeta) {
    for (let ch = 1; ch <= meta.chapters; ch += 1) {
      canonicalOrder.push(`${meta.id}:${ch}`);
    }
  }
  assert.equal(seenChapters.size, 1189, '90-day plan must cover exactly 1189 unique chapters');
  assert.deepEqual(sequentialOrder, canonicalOrder, '90-day plan must cover all 1189 chapters sequentially without gaps');

  console.log('=== Integrity Assertions PASSED ===');
  console.log(`Books: ${booksMeta.length}`);
  console.log(`Chapters: ${totalChapters}`);
  console.log(`Verses: ${totalVerses}`);
  console.log(`Empty kr/en: ${emptyKrCount}/${emptyEnCount}`);
  console.log(`Discover themes: ${discover.length} (${discoverVerseCount} curated verses)`);
  console.log(`Reading plans: ${plans.map((p) => `${p.id}(${p.totalDays}d/${p.totalChapters}ch)`).join(', ')}`);
}

async function main() {
  await fs.mkdir(OUTPUT_BOOKS_DIR, { recursive: true });

  const [krvRaw, kjvRaw] = await Promise.all([
    fetchJsonWithMirrors(KRV_URLS, 'ko_krv.json'),
    fetchJsonWithMirrors(KJV_URLS, 'en_kjv.json'),
  ]);

  const booksMeta = [];

  for (let i = 0; i < 66; i += 1) {
    const canonical = CANONICAL_BOOKS[i];
    const krvBook = krvRaw[i];
    const kjvBook = kjvRaw[i];

    assert.equal(
      krvBook.chapters.length,
      kjvBook.chapters.length,
      `Chapter count mismatch for book ${canonical.id} (${canonical.krName})`
    );

    const chapterVerseCounts = [];
    const chapters = [];
    let bookVerseTotal = 0;

    for (let c = 0; c < krvBook.chapters.length; c += 1) {
      const chapterNum = c + 1;
      const krVerses = normalizeKrvChapterVerses(canonical.id, chapterNum, krvBook.chapters[c]);
      const enVerses = kjvBook.chapters[c].map((v) => String(v).trim());

      assert.equal(
        krVerses.length,
        enVerses.length,
        `Verse alignment mismatch at ${canonical.krName} (${canonical.id}) chapter ${chapterNum}: kr=${krVerses.length}, en=${enVerses.length}`
      );

      const verseEntries = krVerses.map((krText, idx) => {
        const enText = enVerses[idx];
        assert.ok(krText.length > 0, `Empty kr verse at ${canonical.id}:${chapterNum}:${idx + 1}`);
        assert.ok(enText.length > 0, `Empty en verse at ${canonical.id}:${chapterNum}:${idx + 1}`);
        return {
          v: idx + 1,
          kr: krText,
          en: enText,
        };
      });

      chapterVerseCounts.push(verseEntries.length);
      bookVerseTotal += verseEntries.length;
      chapters.push({
        chapter: chapterNum,
        verses: verseEntries,
      });
    }

    booksMeta.push({
      id: canonical.id,
      slug: canonical.slug,
      testament: canonical.testament,
      category: canonical.category,
      krName: canonical.krName,
      krAbbr: canonical.krAbbr,
      enName: canonical.enName,
      enAbbr: canonical.enAbbr,
      chapters: chapters.length,
      verses: bookVerseTotal,
      chapterVerseCounts,
    });

    const bookData = {
      bookId: canonical.id,
      krName: canonical.krName,
      enName: canonical.enName,
      chapters,
    };

    const paddedId = String(canonical.id).padStart(2, '0');
    await fs.writeFile(path.join(OUTPUT_BOOKS_DIR, `${paddedId}.json`), JSON.stringify(bookData), 'utf8');
  }

  await fs.writeFile(path.join(OUTPUT_DATA_DIR, 'books-meta.json'), JSON.stringify(booksMeta, null, 2), 'utf8');

  const discoverCurated = buildDiscoverCurated();
  await fs.writeFile(path.join(OUTPUT_DATA_DIR, 'discover-curated.json'), JSON.stringify(discoverCurated, null, 2), 'utf8');

  const readingPlans = buildReadingPlans(booksMeta);
  await fs.writeFile(path.join(OUTPUT_DATA_DIR, 'reading-plans.json'), JSON.stringify(readingPlans, null, 2), 'utf8');

  await runIntegrityAssertions();
}

main().catch((err) => {
  console.error('build-bible-data.mjs failed:', err);
  process.exit(1);
});
