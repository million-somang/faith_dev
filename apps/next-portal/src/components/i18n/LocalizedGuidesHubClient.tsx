'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import type { GuideArticle } from '@/data/guidesData';
import { localizePath, type NonDefaultLocale } from '@/i18n/config';
import { DICTIONARIES } from '@/i18n/dictionaries';

interface LocalizedGuidesHubClientProps {
  readonly guides: readonly GuideArticle[];
  readonly locale: NonDefaultLocale;
}

const CAT_KEYS: readonly ('all' | 'finance' | 'lifestyle' | 'tech' | 'game')[] = [
  'all',
  'finance',
  'lifestyle',
  'tech',
  'game',
];

export const LocalizedGuidesHubClient: React.FC<LocalizedGuidesHubClientProps> = ({
  guides,
  locale,
}) => {
  const dict = DICTIONARIES[locale].guides;
  const [selectedCat, setSelectedCat] = useState<string>('all');
  const [query, setQuery] = useState<string>('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return guides.filter((g) => {
      const catOk = selectedCat === 'all' || g.category === selectedCat;
      if (!catOk) return false;
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q) ||
        g.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [guides, query, selectedCat]);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {CAT_KEYS.map((key) => {
            const active = selectedCat === key;
            const label =
              key === 'all'
                ? dict.allCategories
                : dict.categories[key] || key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedCat(key)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={dict.searchPlaceholder}
          aria-label={dict.searchPlaceholder}
          className="w-full md:w-64 px-3.5 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center text-sm font-semibold text-slate-500">
          {dict.emptySearch}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          {filtered.map((guide) => (
            <Link
              key={guide.slug}
              href={localizePath(`/guides/${guide.slug}`, locale)}
              className="group bg-white rounded-3xl border border-slate-200/90 shadow-sm hover:border-teal-300 hover:shadow-md transition-all p-5 sm:p-6 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className={`px-2.5 py-0.5 rounded-full font-bold border ${guide.categoryColor}`}>
                    {guide.categoryLabel}
                  </span>
                  <span className="text-slate-400 font-medium">{guide.readTime}</span>
                  <span className="text-slate-400 font-medium">· {guide.updatedAt || guide.publishedAt}</span>
                </div>
                <h2 className="text-base sm:text-lg font-black text-slate-900 group-hover:text-teal-700 leading-snug transition-colors">
                  {guide.title}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 line-clamp-3 leading-relaxed">
                  {guide.description}
                </p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs font-bold text-teal-700">
                <span>{guide.author}</span>
                <span className="inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                  <span>{dict.readArticle}</span>
                  <i className="fas fa-arrow-right text-[10px]"></i>
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};
