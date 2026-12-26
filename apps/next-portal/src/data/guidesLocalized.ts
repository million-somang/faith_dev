import type { GuideArticle } from './guidesData';
import type { NonDefaultLocale } from '@/i18n/config';
import {
  GLOBAL_GUIDES_PART_A,
  type LocalizedGuideBundle,
  type RawLocalizedGuideArticle,
} from './guidesLocalizedPartA';
import { GLOBAL_GUIDES_PART_B } from './guidesLocalizedPartB';

export type { LocalizedGuideBundle };

export const GLOBAL_GUIDES_LOCALIZED: readonly LocalizedGuideBundle[] = [
  ...GLOBAL_GUIDES_PART_A,
  ...GLOBAL_GUIDES_PART_B,
];

const CATEGORY_COLOR_MAP: Record<GuideArticle['category'], string> = {
  finance: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  lifestyle: 'bg-sky-50 text-sky-700 border-sky-200',
  tech: 'bg-slate-100 text-slate-700 border-slate-200',
  game: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  saju: 'bg-amber-50 text-amber-700 border-amber-200',
  novel: 'bg-violet-50 text-violet-700 border-violet-200',
};

function extractTocFromMarkdown(content: string): { id: string; title: string }[] {
  const toc: { id: string; title: string }[] = [];
  const lines = content.split('\n');
  let idx = 0;
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('## ')) {
      const title = trimmed.slice(3).trim();
      toc.push({ id: `section-${idx}`, title });
      idx += 1;
    }
  }
  return toc;
}

function hydrateGuide(raw: RawLocalizedGuideArticle, locale: NonDefaultLocale): GuideArticle {
  return {
    ...raw,
    categoryColor: raw.categoryColor || CATEGORY_COLOR_MAP[raw.category],
    summary: raw.summary || raw.description,
    authorRole:
      raw.authorRole || (locale === 'ja' ? 'VERA 編集部' : 'VERA Editorial Team'),
    factCheckedBy:
      raw.factCheckedBy ||
      (locale === 'ja' ? 'VERA 編集・検証チーム' : 'VERA Verification Board'),
    tableOfContents: raw.tableOfContents || extractTocFromMarkdown(raw.content),
  };
}

export function getLocalizedGuides(locale: NonDefaultLocale): readonly GuideArticle[] {
  return GLOBAL_GUIDES_LOCALIZED.map((bundle) => hydrateGuide(bundle[locale], locale));
}

export function getLocalizedGuideBySlug(
  slug: string,
  locale: NonDefaultLocale
): GuideArticle | undefined {
  const bundle = GLOBAL_GUIDES_LOCALIZED.find((item) => item.slug === slug);
  return bundle ? hydrateGuide(bundle[locale], locale) : undefined;
}

export function getLocalizedRelatedGuides(
  slug: string,
  category: GuideArticle['category'],
  locale: NonDefaultLocale
): readonly GuideArticle[] {
  const all = getLocalizedGuides(locale);
  const sameCategory = all.filter((g) => g.slug !== slug && g.category === category);
  const others = all.filter((g) => g.slug !== slug && g.category !== category);
  return [...sameCategory, ...others].slice(0, 3);
}
