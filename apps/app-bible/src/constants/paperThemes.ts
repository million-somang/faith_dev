import type {
  BibleFontSize,
  BibleHighlightColor,
  BiblePaperTheme,
  BiblePersistedState,
} from '../types/bible';

export interface PaperThemeConfig {
  readonly id: BiblePaperTheme;
  readonly label: string;
  readonly bgClass: string;
  readonly cardBgClass: string;
  readonly subtleBgClass: string;
  readonly hex: string;
}

export const PAPER_THEMES: Record<BiblePaperTheme, PaperThemeConfig> = {
  'warm-beige': {
    id: 'warm-beige',
    label: '웜 베이지',
    bgClass: 'bg-[#FAF8F5]',
    cardBgClass: 'bg-white',
    subtleBgClass: 'bg-[#F7F4EE]/65',
    hex: '#FAF8F5',
  },
  'cream-paper': {
    id: 'cream-paper',
    label: '크림 한지',
    bgClass: 'bg-[#F7F4EE]',
    cardBgClass: 'bg-[#FFFDF9]',
    subtleBgClass: 'bg-[#EFEAE0]/60',
    hex: '#F7F4EE',
  },
  'clean-white': {
    id: 'clean-white',
    label: '클린 화이트',
    bgClass: 'bg-[#FFFFFF]',
    cardBgClass: 'bg-white',
    subtleBgClass: 'bg-[#FAF8F5]/75',
    hex: '#FFFFFF',
  },
};

export const PAPER_THEME_ORDER: readonly BiblePaperTheme[] = [
  'warm-beige',
  'cream-paper',
  'clean-white',
];

export interface FontSizeConfig {
  readonly id: BibleFontSize;
  readonly label: string;
  readonly krClass: string;
  readonly enClass: string;
  readonly chapterKrClass: string;
  readonly chapterEnClass: string;
}

export const FONT_SIZES: Record<BibleFontSize, FontSizeConfig> = {
  sm: {
    id: 'sm',
    label: '작게',
    krClass: 'text-[17px] leading-[1.68]',
    enClass: 'text-[13px] leading-[1.62]',
    chapterKrClass: 'text-[14.5px] leading-[1.7]',
    chapterEnClass: 'text-[12.5px] leading-[1.6]',
  },
  md: {
    id: 'md',
    label: '보통',
    krClass: 'text-[19px] leading-[1.68]',
    enClass: 'text-[14px] leading-[1.65]',
    chapterKrClass: 'text-[15.5px] leading-[1.72]',
    chapterEnClass: 'text-[13px] leading-[1.62]',
  },
  lg: {
    id: 'lg',
    label: '크게',
    krClass: 'text-[21px] leading-[1.7]',
    enClass: 'text-[15px] leading-[1.65]',
    chapterKrClass: 'text-[17px] leading-[1.75]',
    chapterEnClass: 'text-[14px] leading-[1.65]',
  },
  xl: {
    id: 'xl',
    label: '아주 크게',
    krClass: 'text-[23px] leading-[1.72]',
    enClass: 'text-[16px] leading-[1.68]',
    chapterKrClass: 'text-[18.5px] leading-[1.78]',
    chapterEnClass: 'text-[15px] leading-[1.68]',
  },
};

export const FONT_SIZE_ORDER: readonly BibleFontSize[] = ['sm', 'md', 'lg', 'xl'];

export const HIGHLIGHT_STYLES: Record<
  BibleHighlightColor,
  {
    readonly label: string;
    readonly swatchClass: string;
    readonly bgClass: string;
    readonly borderClass: string;
    readonly badgeClass: string;
  }
> = {
  amber: {
    label: '앰버',
    swatchClass: 'bg-amber-300 border-amber-400',
    bgClass: 'bg-amber-50/90',
    borderClass: 'border-amber-200',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  emerald: {
    label: '에메랄드',
    swatchClass: 'bg-emerald-300 border-emerald-400',
    bgClass: 'bg-emerald-50/85',
    borderClass: 'border-emerald-200',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  sky: {
    label: '스카이',
    swatchClass: 'bg-sky-300 border-sky-400',
    bgClass: 'bg-sky-50/85',
    borderClass: 'border-sky-200',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  rose: {
    label: '로즈',
    swatchClass: 'bg-rose-300 border-rose-400',
    bgClass: 'bg-rose-50/85',
    borderClass: 'border-rose-200',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
  },
};

export function createDefaultBibleState(): BiblePersistedState {
  const nowIso = new Date().toISOString();
  return {
    version: 1,
    lastPosition: {
      bookId: 43,
      chapter: 3,
      verse: 16,
      mode: 'feed',
      translation: 'parallel',
    },
    theme: 'warm-beige',
    fontSize: 'md',
    bookmarks: [],
    highlights: [],
    notes: [],
    planProgress: [],
    readChapters: [],
    streak: {
      current: 0,
      longest: 0,
      lastReadDate: null,
    },
    updatedAt: nowIso,
  };
}
