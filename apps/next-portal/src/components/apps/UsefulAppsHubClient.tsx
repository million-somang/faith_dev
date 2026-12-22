'use client';

import { useMemo, useState, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { Maximize2, Play, Search, X } from 'lucide-react';
import {
  USEFUL_APPS_CATALOG,
  USEFUL_APP_CATEGORIES,
  type UsefulAppCategory,
  type UsefulAppItem,
} from '@/data/usefulAppsCatalog';
import { useAppLauncher } from '@/hooks/useAppLauncher';

function openFullscreenUrl(url: string, targetName: string): void {
  if (typeof window === 'undefined') return;
  const opened = window.open(url, targetName);
  if (!opened) {
    window.location.href = url;
    return;
  }
  opened.focus();
}

function getAppWindowName(slug: string): string {
  return slug === 'alarm' ? 'app-alarm' : slug === 'bible' ? 'app-bible' : slug;
}

export default function UsefulAppsHubClient() {
  const { launchApp } = useAppLauncher();
  const [selectedCategory, setSelectedCategory] = useState<UsefulAppCategory>('all');
  const [query, setQuery] = useState<string>('');

  const categoryCounts = useMemo<Record<UsefulAppCategory, number>>(() => {
    const counts: Record<UsefulAppCategory, number> = {
      all: USEFUL_APPS_CATALOG.length,
      time: 0,
      reading: 0,
      calc: 0,
      media: 0,
    };
    for (const item of USEFUL_APPS_CATALOG) {
      counts[item.category] += 1;
    }
    return counts;
  }, []);

  const showToolbar = USEFUL_APPS_CATALOG.length > 1;

  const visibleCategories = useMemo(
    () =>
      USEFUL_APP_CATEGORIES.filter(
        (cat) => cat.key === 'all' || categoryCounts[cat.key] > 0
      ),
    [categoryCounts]
  );

  const filteredApps = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return USEFUL_APPS_CATALOG.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }
      if (!normalized) return true;
      return (
        item.name.toLowerCase().includes(normalized) ||
        item.summary.toLowerCase().includes(normalized) ||
        item.keywords.some((kw) => kw.toLowerCase().includes(normalized))
      );
    });
  }, [query, selectedCategory]);

  const handleLaunchPopup = (item: UsefulAppItem) => {
    launchApp(item.popupUrl, getAppWindowName(item.slug), { resizable: true });
  };

  const handleRowKeyDown = (e: KeyboardEvent<HTMLDivElement>, item: UsefulAppItem) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleLaunchPopup(item);
    }
  };

  const handleResetFilters = () => {
    setSelectedCategory('all');
    setQuery('');
  };

  return (
    <section
      aria-label="유용한 앱 디렉토리"
      className="bg-white rounded-2xl border border-[#E5DDD0] shadow-[0_1px_2px_rgba(36,33,29,0.04),0_6px_18px_rgba(36,33,29,0.04)] overflow-hidden"
    >
      {/* 상단 Astryx 컨트롤 바 (앱이 2개 이상일 때만 카테고리 필터·검색 노출) */}
      {showToolbar ? (
        <div className="px-4 sm:px-6 py-3.5 border-b border-[#F1ECE3] bg-[#FCFBF9] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="유용한 앱 카테고리 필터"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EFEAE1] border border-[#E4DCCE] overflow-x-auto hide-scrollbar max-w-full"
          >
            {visibleCategories.map((cat) => {
              const active = selectedCategory === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(cat.key)}
                  className={`h-8 px-3 rounded-lg text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 transition-all cursor-pointer shrink-0 ${
                    active
                      ? 'bg-white text-[#24211D] shadow-xs border border-[#E5DDD0]'
                      : 'text-[#6C655B] hover:text-[#24211D] border border-transparent'
                  }`}
                >
                  <span>{cat.label}</span>
                  <span
                    className={`text-[11px] font-semibold tabular-nums ${
                      active ? 'text-[#4338CA]' : 'text-[#8E8579]'
                    }`}
                  >
                    {categoryCounts[cat.key]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-64 shrink-0">
            <Search
              className="w-3.5 h-3.5 text-[#8E8579] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="앱 이름 · 기능 검색"
              aria-label="유용한 앱 검색"
              className="w-full h-9 pl-8 pr-8 rounded-xl bg-white border border-[#E5DDD0] text-xs font-medium text-[#24211D] placeholder:text-[#8E8579] focus:outline-none focus:border-[#4338CA] focus:ring-2 focus:ring-[#4338CA]/15 transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="검색어 지우기"
                className="w-6 h-6 rounded-md text-[#8E8579] hover:text-[#24211D] hover:bg-[#F2EDE4] flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="px-4 sm:px-6 py-3 border-b border-[#F1ECE3] bg-[#FCFBF9] flex items-center justify-between gap-2 text-xs text-[#6C655B]">
          <span>
            등록된 유용한 앱 <strong className="font-bold text-[#24211D] tabular-nums">{USEFUL_APPS_CATALOG.length}</strong>개
          </span>
          <span className="font-medium">클릭 시 450×850 팝업 실행</span>
        </div>
      )}

      {/* 단일 화이트 시트 행 목록 */}
      {filteredApps.length > 0 ? (
        <div className="divide-y divide-[#F1ECE3]">
          {filteredApps.map((item) => (
            <div
              key={item.slug}
              role="button"
              tabIndex={0}
              onClick={() => handleLaunchPopup(item)}
              onKeyDown={(e) => handleRowKeyDown(e, item)}
              aria-label={`${item.name} 팝업으로 실행`}
              className="px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between gap-3 hover:bg-[#FAF8F5] transition-colors cursor-pointer group"
            >
              <div className="flex items-center gap-3 sm:gap-3.5 min-w-0 flex-1">
                <div className="w-10 h-10 rounded-xl bg-[#FAF8F5] border border-[#E5DDD0] text-[#4338CA] flex items-center justify-center text-sm shrink-0 group-hover:bg-[#EEF2FF] group-hover:border-[#C7D2FE] transition-colors">
                  <i className={item.iconClass} aria-hidden="true"></i>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-sm sm:text-[15px] font-bold text-[#24211D] group-hover:text-[#4338CA] truncate transition-colors">
                      {item.name}
                    </h2>
                    {item.isNew && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-[#EEF2FF] text-[#4338CA] leading-none shrink-0">
                        NEW
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#6C655B] truncate mt-0.5">
                    {item.summary}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleLaunchPopup(item);
                  }}
                  className="h-8 px-3 sm:px-3.5 rounded-lg bg-[#4338CA] hover:bg-[#3730A3] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>실행</span>
                </button>

                {item.fullscreenUrl && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openFullscreenUrl(item.fullscreenUrl as string, `${getAppWindowName(item.slug)}-full`);
                    }}
                    title="전체화면으로 바로 보기"
                    aria-label={`${item.name} 전체화면으로 바로 보기`}
                    className="h-8 w-8 rounded-lg bg-[#FAF8F5] hover:bg-[#EEF2FF] border border-[#E5DDD0] hover:border-[#C7D2FE] text-[#6C655B] hover:text-[#4338CA] flex items-center justify-center cursor-pointer transition-colors shrink-0"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                )}

                <Link
                  href={item.guideHref}
                  onClick={(e) => e.stopPropagation()}
                  className="px-2 py-1.5 rounded-lg text-xs font-semibold text-[#6C655B] hover:text-[#24211D] hover:bg-[#F2EDE4] transition-colors whitespace-nowrap"
                >
                  가이드
                </Link>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="py-12 px-4 text-center space-y-3">
          <p className="text-sm font-bold text-[#24211D]">일치하는 앱이 없습니다.</p>
          <p className="text-xs text-[#6C655B]">
            다른 검색어를 입력하거나 전체 카테고리에서 다시 확인해 보세요.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="h-8 px-3.5 rounded-lg bg-[#FAF8F5] hover:bg-[#F2EDE4] border border-[#E5DDD0] text-xs font-bold text-[#24211D] cursor-pointer transition-colors"
          >
            전체 앱 보기
          </button>
        </div>
      )}

      {/* 시트 하단 상태 바 */}
      <div className="px-4 sm:px-6 py-2.5 border-t border-[#F1ECE3] bg-[#FCFBF9] flex items-center justify-between gap-2 text-[11px] text-[#6C655B]">
        <span className="truncate">
          표시 중 <strong className="font-bold text-[#24211D] tabular-nums">{filteredApps.length}</strong>개 · 항목을 누르면 450×850 팝업으로 즉시 실행됩니다
        </span>
      </div>
    </section>
  );
}
