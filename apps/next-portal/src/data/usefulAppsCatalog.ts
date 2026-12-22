export type UsefulAppCategory = 'all' | 'time' | 'reading' | 'calc' | 'media';

export interface UsefulAppCategoryOption {
  readonly key: UsefulAppCategory;
  readonly label: string;
}

export const USEFUL_APP_CATEGORIES: readonly UsefulAppCategoryOption[] = [
  { key: 'all', label: '전체' },
  { key: 'time', label: '시간 · 집중' },
  { key: 'reading', label: '독서 · 묵상' },
  { key: 'calc', label: '계산 · 유틸' },
  { key: 'media', label: '문서 · 이미지' },
];

export interface UsefulAppItem {
  readonly slug: string;
  readonly name: string;
  readonly summary: string;
  readonly category: Exclude<UsefulAppCategory, 'all'>;
  readonly popupUrl: string;
  readonly fullscreenUrl?: string;
  readonly guideHref: string;
  readonly iconClass: string;
  readonly isNew?: boolean;
  readonly keywords: readonly string[];
}

export const USEFUL_APPS_CATALOG: readonly UsefulAppItem[] = [
  {
    slug: 'bible',
    name: '베라 바이블',
    summary: '개역한글·KJV 66권 1절 스와이프 묵상 · 한·영 병렬 대조 · AI 원어 해설 · 7·30·90일 통독 플랜',
    category: 'reading',
    popupUrl: '/app/bible/?v=20261222',
    fullscreenUrl: '/app/bible/?view=fullscreen&quick=1&v=20261222',
    guideHref: '/apps/bible',
    iconClass: 'fas fa-book-bible',
    isNew: true,
    keywords: ['성경', '바이블', '베라 바이블', '개역한글', 'KJV', '킹제임스', '묵상', '통독', '한영성경', 'bible'],
  },
  {
    slug: 'alarm',
    name: '베라 알람',
    summary: '업무·집중·낮잠·기상 올인원 웹 알람 · 타이머 · 뽀모도로 · 탁상시계',
    category: 'time',
    popupUrl: '/app/alarm/?v=20261219',
    fullscreenUrl: '/app/alarm/?view=fullscreen&quick=1&v=20261219',
    guideHref: '/apps/alarm',
    iconClass: 'fas fa-bell',
    isNew: true,
    keywords: ['알람', '타이머', '뽀모도로', '탁상시계', '파워냅', '수면', '백색소음', 'alarm'],
  },
];
