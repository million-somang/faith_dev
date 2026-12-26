'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { GuideArticle } from '@/data/guidesData';
import { AdSlot } from '@/components/adsense/AdSlot';
import { localizePath, type SupportedLocale } from '@/i18n/config';
import { DICTIONARIES } from '@/i18n/dictionaries';

interface GuideDetailViewProps {
  article: GuideArticle;
  relatedArticles: GuideArticle[];
  locale?: SupportedLocale;
}

const ADSENSE_SLOT_TOP = process.env.NEXT_PUBLIC_ADSENSE_SLOT_TOP?.trim() || '';
const ADSENSE_SLOT_BOTTOM = process.env.NEXT_PUBLIC_ADSENSE_SLOT_BOTTOM?.trim() || '';

const CATEGORY_VISUAL_THEME: Record<
  GuideArticle['category'],
  { bg: string; border: string; primary: string; secondary: string; badge: string }
> = {
  finance: {
    bg: 'from-emerald-50 via-teal-50/70 to-white',
    border: 'border-emerald-200/80',
    primary: '#059669',
    secondary: '#0d9488',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  saju: {
    bg: 'from-amber-50 via-orange-50/60 to-white',
    border: 'border-amber-200/80',
    primary: '#d97706',
    secondary: '#b45309',
    badge: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  novel: {
    bg: 'from-violet-50 via-fuchsia-50/60 to-white',
    border: 'border-violet-200/80',
    primary: '#7c3aed',
    secondary: '#a855f7',
    badge: 'bg-violet-100 text-violet-800 border-violet-200',
  },
  lifestyle: {
    bg: 'from-sky-50 via-blue-50/60 to-white',
    border: 'border-sky-200/80',
    primary: '#0284c7',
    secondary: '#2563eb',
    badge: 'bg-sky-100 text-sky-800 border-sky-200',
  },
  game: {
    bg: 'from-indigo-50 via-blue-50/60 to-white',
    border: 'border-indigo-200/80',
    primary: '#4f46e5',
    secondary: '#6366f1',
    badge: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  },
  tech: {
    bg: 'from-slate-100 via-cyan-50/60 to-white',
    border: 'border-slate-200',
    primary: '#0f172a',
    secondary: '#0891b2',
    badge: 'bg-slate-200 text-slate-800 border-slate-300',
  },
};

export function GuideDetailView({
  article,
  relatedArticles,
  locale = 'ko',
}: GuideDetailViewProps) {
  const dict = DICTIONARIES[locale];
  const isKo = locale === 'ko';
  const [copied, setCopied] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('');
  const officialSourceCount = new Set(
    article.content.match(/https?:\/\/[^\s)]+/g) || []
  ).size;
  const visualTheme = CATEGORY_VISUAL_THEME[article.category] || CATEGORY_VISUAL_THEME.tech;

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        });
      },
      { rootMargin: '-20% 0% -60% 0%' }
    );

    article.tableOfContents.forEach((item) => {
      const el = document.getElementById(item.id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [article]);

  const handleCopyLink = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleShare = () => {
    if (typeof window !== 'undefined' && navigator.share) {
      navigator
        .share({
          title: article.title,
          text: article.description,
          url: window.location.href,
        })
        .catch(() => {});
    } else {
      handleCopyLink();
    }
  };

  const getAuthorBio = (category: string): string => {
    switch (category) {
      case 'finance':
        return '글로벌 거시경제 지표와 금융시장 통계(한국은행, 미 연준, 금융감독원 등)를 분석하여 초보자부터 숙련된 투자자까지 실천할 수 있는 객관적이고 체계적인 자산배분 및 배당 투자 가이드를 연구·제공합니다.';
      case 'saju':
        return '동양학 고전 문헌과 사주명리학의 천문역법 원리를 현대 인문학 및 라이프사이클 관점에서 재해석하여, 맹신을 지양하고 합리적인 성향 분석과 자기이해를 돕는 깊이 있는 해석을 전달합니다.';
      case 'novel':
        return '디지털 스토리텔링 플랫폼의 독자 반응과 서사 구조를 정밀 분석하여, 기승전결 플롯 설계, 입체적 인물 갈등, 웹소설 장르 문법 등 창작자가 현업에서 즉시 활용 가능한 실전 작법 솔루션을 집필합니다.';
      case 'lifestyle':
        return '정부 공공데이터, 법령 개정안, 금융소비자 가이드라인을 기반으로 실생활에서 직면하는 복잡한 수치와 제도(평수 환산, 만나이 계산, 대출 상환 등)를 가장 쉽고 정확하게 풀이합니다.';
      case 'game':
        return '조합론, 확률론, 게임 이론 및 최적화 휴리스틱을 접목하여 스도쿠, 프리셀, 2048 등 클래식 두뇌 게임의 수학적 승리 전략과 알고리즘적 사고 훈련법을 심층 분석합니다.';
      case 'tech':
        return 'W3C 국제 웹 표준, IETF RFC 프로토콜 규격 및 최신 시스템 아키텍처 설계를 기반으로, 웹 개발자와 데이터 엔지니어가 신뢰할 수 있는 정확한 기술 명세와 성능 최적화 가이드를 제공합니다.';
      default:
        return '정확한 1차 자료와 체계적인 데이터 분석을 바탕으로 독자에게 실질적인 통찰을 제공하는 전문 지식 콘텐츠를 연구하고 집필합니다.';
    }
  };

  const stripMarkdownTokens = (value: string): string =>
    value
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/\*([^*]+)\*/g, '$1')
      .replace(/[`*]/g, '')
      .trim();

  const findClosingBold = (text: string, start: number): number => {
    let i = start;
    while (i < text.length) {
      if (text[i] === '`') {
        const closeTick = text.indexOf('`', i + 1);
        if (closeTick !== -1) {
          i = closeTick + 1;
          continue;
        }
      }
      if (text.startsWith('**', i) && i > start) {
        return i;
      }
      i++;
    }
    return -1;
  };

  const findClosingItalic = (text: string, start: number): number => {
    let i = start;
    while (i < text.length) {
      if (text[i] === '`') {
        const closeTick = text.indexOf('`', i + 1);
        if (closeTick !== -1) {
          i = closeTick + 1;
          continue;
        }
      }
      if (text.startsWith('**', i)) {
        const closeBold = findClosingBold(text, i + 2);
        if (closeBold !== -1) {
          i = closeBold + 2;
          continue;
        }
        i += 2;
        continue;
      }
      if (text[i] === '*' && i > start && !/\s/.test(text[i - 1])) {
        return i;
      }
      i++;
    }
    return -1;
  };

  const findMarkdownLink = (
    text: string,
    start: number
  ): { closeParen: number; label: string; url: string } | null => {
    let i = start + 1;
    while (i < text.length) {
      if (text[i] === '`') {
        const closeTick = text.indexOf('`', i + 1);
        if (closeTick !== -1) {
          i = closeTick + 1;
          continue;
        }
      }
      if (text[i] === '[') {
        return null;
      }
      if (text[i] === ']') {
        if (text[i + 1] !== '(') return null;
        const closeParen = text.indexOf(')', i + 2);
        if (closeParen === -1) return null;
        const label = text.slice(start + 1, i);
        const url = text.slice(i + 2, closeParen).trim();
        if (!label || !url) return null;
        return { closeParen, label, url };
      }
      i++;
    }
    return null;
  };

  const renderInlineMarkdown = (
    text: string,
    keyPrefix: string,
    options: { allowBold?: boolean; allowItalic?: boolean; allowLink?: boolean } = {}
  ): React.ReactNode => {
    const allowBold = options.allowBold ?? true;
    const allowItalic = options.allowItalic ?? true;
    const allowLink = options.allowLink ?? true;

    const nodes: React.ReactNode[] = [];
    let plain = '';
    let pos = 0;
    let tokenIdx = 0;

    const flushPlain = () => {
      if (plain.length > 0) {
        nodes.push(plain);
        plain = '';
      }
    };

    while (pos < text.length) {
      if (text[pos] === '`') {
        const closeTick = text.indexOf('`', pos + 1);
        if (closeTick > pos + 1) {
          flushPlain();
          const codeText = text.slice(pos + 1, closeTick);
          nodes.push(
            <code
              key={`${keyPrefix}-code-${tokenIdx++}`}
              className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 font-mono text-[0.85em]"
            >
              {codeText}
            </code>
          );
          pos = closeTick + 1;
          continue;
        }
      }

      if (allowBold && text.startsWith('**', pos)) {
        const closeBold = findClosingBold(text, pos + 2);
        if (closeBold > pos + 2) {
          flushPlain();
          const inner = text.slice(pos + 2, closeBold);
          nodes.push(
            <strong key={`${keyPrefix}-bold-${tokenIdx++}`} className="font-bold">
              {renderInlineMarkdown(inner, `${keyPrefix}-b-${tokenIdx}`, {
                allowBold: false,
                allowItalic,
                allowLink,
              })}
            </strong>
          );
          pos = closeBold + 2;
          continue;
        }
        plain += '**';
        pos += 2;
        continue;
      }

      if (allowLink && text[pos] === '[') {
        const linkMatch = findMarkdownLink(text, pos);
        if (linkMatch) {
          flushPlain();
          const { closeParen, label, url } = linkMatch;
          const key = `${keyPrefix}-link-${tokenIdx++}`;
          const linkChildren = renderInlineMarkdown(label, `${keyPrefix}-l-${tokenIdx}`, {
            allowBold,
            allowItalic,
            allowLink: false,
          });
          if (url.startsWith('/')) {
            nodes.push(
              <Link
                key={key}
                href={url}
                className="text-blue-600 font-semibold underline decoration-blue-300 underline-offset-2 hover:text-blue-800 transition-colors"
              >
                {linkChildren}
              </Link>
            );
          } else if (url.startsWith('http://') || url.startsWith('https://')) {
            nodes.push(
              <a
                key={key}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 font-semibold underline decoration-blue-300 underline-offset-2 hover:text-blue-800 transition-colors"
              >
                {linkChildren}
              </a>
            );
          } else {
            nodes.push(
              <a
                key={key}
                href={url}
                className="text-blue-600 font-semibold underline decoration-blue-300 underline-offset-2 hover:text-blue-800 transition-colors"
              >
                {linkChildren}
              </a>
            );
          }
          pos = closeParen + 1;
          continue;
        }
      }

      if (
        allowItalic &&
        text[pos] === '*' &&
        !text.startsWith('**', pos) &&
        pos + 1 < text.length &&
        !/\s/.test(text[pos + 1])
      ) {
        const closeItalic = findClosingItalic(text, pos + 1);
        if (closeItalic > pos + 1) {
          flushPlain();
          const inner = text.slice(pos + 1, closeItalic);
          nodes.push(
            <em key={`${keyPrefix}-em-${tokenIdx++}`} className="italic">
              {renderInlineMarkdown(inner, `${keyPrefix}-i-${tokenIdx}`, {
                allowBold,
                allowItalic: false,
                allowLink,
              })}
            </em>
          );
          pos = closeItalic + 1;
          continue;
        }
      }

      plain += text[pos];
      pos++;
    }

    flushPlain();
    if (nodes.length === 0) return '';
    if (nodes.length === 1 && typeof nodes[0] === 'string') return nodes[0];
    return nodes;
  };

  const renderFormattedContent = (content: string) => {
    const lines = content.trim().split('\n');
    const elements: React.ReactNode[] = [];
    let tableRows: string[][] = [];
    let isTable = false;
    let inCodeBlock = false;
    let codeContent: string[] = [];
    let sectionCount = 0;

    type ListItemNode = { text: string; subItems: string[] };
    let listType: 'ul' | 'ol' | null = null;
    let listItems: ListItemNode[] = [];
    let olStart = 1;

    const flushTable = (keyIdx: number) => {
      if (!isTable) return;
      if (tableRows.length > 0) {
        const header = tableRows[0];
        const rows = tableRows.slice(1);
        elements.push(
          <div
            key={`table-${keyIdx}`}
            className="overflow-x-auto my-6 rounded-2xl border border-slate-200 shadow-sm"
          >
            <table className="min-w-full divide-y divide-slate-200 text-sm text-left">
              <thead className="bg-slate-50">
                <tr>
                  {header.map((th, thIdx) => (
                    <th
                      key={thIdx}
                      className="px-4 py-3 font-bold text-slate-800 text-xs sm:text-sm whitespace-nowrap"
                    >
                      {renderInlineMarkdown(th, `th-${keyIdx}-${thIdx}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {rows.map((r, rIdx) => (
                  <tr key={rIdx} className="hover:bg-slate-50/80 transition-colors">
                    {r.map((td, tdIdx) => (
                      <td key={tdIdx} className="px-4 py-3 text-slate-600 text-xs sm:text-sm">
                        {renderInlineMarkdown(td, `td-${keyIdx}-${rIdx}-${tdIdx}`)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        tableRows = [];
      }
      isTable = false;
    };

    const flushList = (keyIdx: number) => {
      if (!listType || listItems.length === 0) {
        listType = null;
        listItems = [];
        return;
      }
      const renderedItems = listItems.map((item, itemIdx) => {
        const itemKey = `li-${keyIdx}-${itemIdx}`;
        return (
          <li key={itemKey} className="text-slate-600 text-sm sm:text-base leading-relaxed">
            {renderInlineMarkdown(item.text, itemKey)}
            {item.subItems.length > 0 && (
              <ul className="list-disc ml-5 mt-1.5 space-y-1">
                {item.subItems.map((sub, subIdx) => (
                  <li
                    key={`${itemKey}-sub-${subIdx}`}
                    className="text-slate-600 text-sm sm:text-base leading-relaxed"
                  >
                    {renderInlineMarkdown(sub, `${itemKey}-sub-${subIdx}`)}
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      });

      if (listType === 'ul') {
        elements.push(
          <ul key={`ul-${keyIdx}`} className="list-disc ml-5 space-y-1.5 mb-4">
            {renderedItems}
          </ul>
        );
      } else {
        elements.push(
          <ol
            key={`ol-${keyIdx}`}
            start={olStart !== 1 ? olStart : undefined}
            className="list-decimal ml-5 space-y-1.5 mb-4"
          >
            {renderedItems}
          </ol>
        );
      }

      listType = null;
      listItems = [];
      olStart = 1;
    };

    lines.forEach((line, idx) => {
      const trimmed = line.trim();

      if (trimmed.startsWith('```')) {
        if (inCodeBlock) {
          elements.push(
            <pre
              key={`code-${idx}`}
              className="bg-slate-900 text-slate-100 p-4 rounded-xl overflow-x-auto text-xs sm:text-sm font-mono my-4 border border-slate-800"
            >
              <code>{codeContent.join('\n')}</code>
            </pre>
          );
          codeContent = [];
          inCodeBlock = false;
        } else {
          flushTable(idx);
          flushList(idx);
          inCodeBlock = true;
        }
        return;
      }

      if (inCodeBlock) {
        codeContent.push(line);
        return;
      }

      if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
        flushList(idx);
        isTable = true;
        const cols = trimmed
          .split('|')
          .slice(1, -1)
          .map((c) => c.trim());
        if (!cols.every((c) => /^:?-+:?$/.test(c))) {
          tableRows.push(cols);
        }
        return;
      } else if (isTable) {
        flushTable(idx);
      }

      if (/^\s{2,}-\s+/.test(line) && listType !== null && listItems.length > 0) {
        listItems[listItems.length - 1].subItems.push(trimmed.slice(2));
        return;
      }

      if (trimmed.startsWith('- ')) {
        if (listType === 'ol') {
          flushList(idx);
        }
        if (listType === null) {
          listType = 'ul';
        }
        listItems.push({ text: trimmed.slice(2), subItems: [] });
        return;
      }

      const olMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
      if (olMatch) {
        if (listType === 'ul') {
          flushList(idx);
        }
        if (listType === null) {
          listType = 'ol';
          olStart = parseInt(olMatch[1], 10);
        }
        listItems.push({ text: olMatch[2], subItems: [] });
        return;
      }

      flushList(idx);

      if (trimmed.startsWith('## ')) {
        sectionCount++;

        if (sectionCount === 3 && ADSENSE_SLOT_TOP) {
          elements.push(
            <AdSlot key="guide-in-article-ad" slotId={ADSENSE_SLOT_TOP} format="horizontal" />
          );
        }

        const headerText = trimmed.slice(3);
        const normalizedHeader = stripMarkdownTokens(headerText);
        const matchingToc =
          article.tableOfContents.find((t) => stripMarkdownTokens(t.title) === normalizedHeader) ??
          article.tableOfContents.find((t) => {
            const normalizedTitle = stripMarkdownTokens(t.title);
            return (
              normalizedHeader.includes(normalizedTitle) ||
              normalizedTitle.includes(normalizedHeader) ||
              normalizedHeader.startsWith(normalizedTitle.slice(0, 5))
            );
          });
        const id = matchingToc ? matchingToc.id : `section-${idx}`;
        elements.push(
          <h2
            key={`h2-${idx}`}
            id={id}
            className="text-xl sm:text-2xl font-black text-slate-900 mt-10 mb-4 pt-4 border-t border-slate-100 flex items-center gap-2 scroll-mt-24"
          >
            <span className="w-1.5 h-6 bg-blue-600 rounded-full inline-block"></span>
            <span>{renderInlineMarkdown(headerText, `h2-${idx}`)}</span>
          </h2>
        );
      } else if (trimmed.startsWith('### ')) {
        elements.push(
          <h3 key={`h3-${idx}`} className="text-lg sm:text-xl font-bold text-slate-800 mt-6 mb-3">
            {renderInlineMarkdown(trimmed.slice(4), `h3-${idx}`)}
          </h3>
        );
      } else if (trimmed.startsWith('> ')) {
        elements.push(
          <blockquote
            key={`quote-${idx}`}
            className="p-4 my-4 bg-blue-50/60 border-l-4 border-blue-500 rounded-r-xl text-slate-700 italic text-sm sm:text-base"
          >
            {renderInlineMarkdown(trimmed.slice(2), `quote-${idx}`)}
          </blockquote>
        );
      } else if (trimmed.length > 0 && !trimmed.startsWith('---')) {
        elements.push(
          <p
            key={`p-${idx}`}
            className="text-slate-700 text-sm sm:text-base leading-relaxed mb-4 font-normal"
          >
            {renderInlineMarkdown(trimmed, `p-${idx}`)}
          </p>
        );
      }
    });

    flushTable(lines.length);
    flushList(lines.length);
    if (inCodeBlock && codeContent.length > 0) {
      elements.push(
        <pre
          key={`code-eof-${lines.length}`}
          className="bg-slate-900 text-slate-100 p-4 rounded-xl overflow-x-auto text-xs sm:text-sm font-mono my-4 border border-slate-800"
        >
          <code>{codeContent.join('\n')}</code>
        </pre>
      );
    }

    return elements;
  };

  return (
    <main className="flex-1 max-w-6xl mx-auto px-3 sm:px-4 py-8 w-full">
      {/* Breadcrumbs */}
      <nav className="flex items-center gap-2 text-xs font-semibold text-slate-400 mb-6 overflow-x-auto whitespace-nowrap">
        <Link href={localizePath('/', locale)} className="hover:text-slate-700 transition-colors">
          {dict.guides.homeLabel}
        </Link>
        <i className="fas fa-chevron-right text-[10px]"></i>
        <Link href={localizePath('/guides', locale)} className="hover:text-slate-700 transition-colors">
          {dict.guides.hubTitle}
        </Link>
        <i className="fas fa-chevron-right text-[10px]"></i>
        <span className="text-slate-600">{article.categoryLabel}</span>
      </nav>

      <div className="flex flex-col lg:flex-row gap-10">
        {/* Main Content Body */}
        <article className="flex-1 bg-white rounded-3xl p-6 sm:p-10 border border-slate-200/80 shadow-sm">
          {/* Header metadata */}
          <div className="mb-6">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${article.categoryColor}`}>
                {article.categoryLabel}
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-xs font-bold border border-emerald-200 shadow-2xs">
                <i className="fas fa-shield-check text-emerald-600"></i>
                <span>
                  {dict.guides.factChecked} · {article.factCheckedBy || dict.guides.editorialTeam}
                </span>
              </span>
              <span className="text-slate-400 text-xs font-medium">
                <i className="far fa-calendar-alt mr-1"></i>{dict.guides.publishedLabel} {article.publishedAt}
              </span>
              {article.updatedAt && (
                <span className="text-slate-600 text-xs font-medium bg-slate-100 px-2 py-0.5 rounded-md">
                  <i className="fas fa-history mr-1 text-slate-400"></i>{dict.guides.updatedLabel} {article.updatedAt}
                </span>
              )}
              <span className="text-slate-400 text-xs font-medium">
                <i className="far fa-clock mr-1"></i>{article.readTime}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-900 tracking-tight leading-tight mb-4">
              {article.title}
            </h1>
            <p className="text-slate-600 text-sm sm:text-base leading-relaxed bg-slate-50 p-4 rounded-2xl border border-slate-100 font-medium">
              {article.description}
            </p>
          </div>

          {/* Author & Actions Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-4 mb-8 border-y border-slate-100 text-xs text-slate-500">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 text-white flex items-center justify-center font-black text-sm shadow-sm ring-2 ring-white">
                {article.author.slice(0, 1)}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-bold text-slate-900 text-sm">{article.author}</p>
                  {article.authorRole && (
                    <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                      {article.authorRole}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {isKo ? '최종 감수' : dict.guides.updatedLabel}: {article.updatedAt || article.publishedAt} ·{' '}
                  <Link href={localizePath('/editorial-policy', locale)} className="text-teal-700 font-bold hover:underline">
                    {dict.footer.editorialPolicy}
                  </Link>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                onClick={handleCopyLink}
                className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold transition-colors flex items-center gap-1.5"
                title={dict.guides.shareLabel}
              >
                <i className={`fas ${copied ? 'fa-check text-green-600' : 'fa-link'}`}></i>
                <span>{copied ? dict.guides.copiedLabel : dict.guides.shareLabel}</span>
              </button>
              <button
                onClick={handleShare}
                className="p-1.5 w-8 h-8 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 transition-colors flex items-center justify-center"
                title="소셜 공유"
              >
                <i className="fas fa-share-alt"></i>
              </button>
            </div>
          </div>

          {/* Visual Summary Card (Category-tailored SVG) */}
          <div className={`mb-8 rounded-2xl bg-gradient-to-br ${visualTheme.bg} border ${visualTheme.border} p-4 sm:p-5`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-2.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${visualTheme.badge}`}>
                    {article.categoryLabel}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-white/90 text-slate-700 text-[11px] font-semibold border border-slate-200">
                    {dict.guides.readTimeLabel}: {article.readTime}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-white/90 text-slate-700 text-[11px] font-semibold border border-slate-200">
                    {dict.guides.verifiedSources(officialSourceCount)}
                  </span>
                </div>
                <p className="text-xs sm:text-sm font-bold text-slate-800 line-clamp-2 leading-snug">
                  {article.summary || article.description}
                </p>
                <div className="flex items-center gap-2 text-[11px] text-slate-600">
                  <Link
                    href={localizePath('/editorial-policy', locale)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-teal-200 text-teal-800 font-bold hover:bg-teal-50 transition-colors"
                  >
                    <i className="fas fa-shield-halved text-teal-600"></i>
                    <span>{dict.footer.editorialPolicy}</span>
                  </Link>
                </div>
              </div>

              <div className="shrink-0 self-end sm:self-center">
                <svg
                  width="120"
                  height="72"
                  viewBox="0 0 120 72"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  role="img"
                  aria-label={`${article.categoryLabel} 가이드 요약 그래픽`}
                  className="rounded-xl bg-white/80 border border-white shadow-sm"
                >
                  <rect x="0" y="0" width="120" height="72" rx="12" fill="white" fillOpacity="0.85" />
                  <circle cx="96" cy="18" r="18" fill={visualTheme.primary} fillOpacity="0.10" />
                  <circle cx="22" cy="58" r="14" fill={visualTheme.secondary} fillOpacity="0.10" />
                  {article.category === 'finance' && (
                    <>
                      <polyline points="14,52 34,42 52,46 74,26 104,18" stroke={visualTheme.primary} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                      <circle cx="74" cy="26" r="3" fill={visualTheme.primary} />
                      <circle cx="104" cy="18" r="3.5" fill={visualTheme.secondary} />
                    </>
                  )}
                  {article.category === 'saju' && (
                    <>
                      <circle cx="60" cy="36" r="18" stroke={visualTheme.primary} strokeWidth="2" />
                      <path d="M60 18 A9 9 0 0 1 60 36 A9 9 0 0 0 60 54 A18 18 0 0 1 60 18Z" fill={visualTheme.primary} fillOpacity="0.22" />
                      <circle cx="60" cy="27" r="2.5" fill={visualTheme.secondary} />
                      <circle cx="60" cy="45" r="2.5" fill={visualTheme.primary} />
                    </>
                  )}
                  {article.category === 'novel' && (
                    <>
                      <rect x="26" y="16" width="32" height="40" rx="4" stroke={visualTheme.primary} strokeWidth="2" fill="white" />
                      <rect x="62" y="16" width="32" height="40" rx="4" stroke={visualTheme.secondary} strokeWidth="2" fill="white" />
                      <line x1="33" y1="26" x2="51" y2="26" stroke={visualTheme.primary} strokeWidth="2" strokeLinecap="round" />
                      <line x1="33" y1="34" x2="49" y2="34" stroke={visualTheme.primary} strokeWidth="2" strokeLinecap="round" />
                      <line x1="69" y1="26" x2="87" y2="26" stroke={visualTheme.secondary} strokeWidth="2" strokeLinecap="round" />
                    </>
                  )}
                  {article.category === 'lifestyle' && (
                    <>
                      <rect x="34" y="14" width="52" height="44" rx="6" stroke={visualTheme.primary} strokeWidth="2" fill="white" />
                      <rect x="41" y="21" width="38" height="10" rx="2" fill={visualTheme.primary} fillOpacity="0.16" />
                      <circle cx="46" cy="41" r="3" fill={visualTheme.primary} />
                      <circle cx="60" cy="41" r="3" fill={visualTheme.secondary} />
                      <circle cx="74" cy="41" r="3" fill={visualTheme.primary} />
                      <circle cx="46" cy="50" r="3" fill={visualTheme.secondary} />
                      <circle cx="60" cy="50" r="3" fill={visualTheme.primary} />
                      <circle cx="74" cy="50" r="3" fill={visualTheme.secondary} />
                    </>
                  )}
                  {article.category === 'game' && (
                    <>
                      <rect x="28" y="16" width="18" height="18" rx="3" stroke={visualTheme.primary} strokeWidth="2" fill="white" />
                      <rect x="51" y="16" width="18" height="18" rx="3" fill={visualTheme.primary} fillOpacity="0.18" stroke={visualTheme.primary} strokeWidth="2" />
                      <rect x="74" y="16" width="18" height="18" rx="3" stroke={visualTheme.secondary} strokeWidth="2" fill="white" />
                      <rect x="28" y="39" width="18" height="18" rx="3" fill={visualTheme.secondary} fillOpacity="0.18" stroke={visualTheme.secondary} strokeWidth="2" />
                      <rect x="51" y="39" width="18" height="18" rx="3" stroke={visualTheme.primary} strokeWidth="2" fill="white" />
                      <rect x="74" y="39" width="18" height="18" rx="3" stroke={visualTheme.secondary} strokeWidth="2" fill="white" />
                    </>
                  )}
                  {article.category === 'tech' && (
                    <>
                      <polyline points="38,24 24,36 38,48" stroke={visualTheme.primary} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                      <polyline points="82,24 96,36 82,48" stroke={visualTheme.secondary} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                      <line x1="66" y1="20" x2="54" y2="52" stroke={visualTheme.primary} strokeWidth="2.5" strokeLinecap="round" />
                    </>
                  )}
                </svg>
              </div>
            </div>
          </div>

          {/* Article Content */}
          <div className="prose max-w-none text-slate-800">
            {renderFormattedContent(article.content)}
          </div>

          {/* Tags */}
          <div className="mt-8 pt-6 border-t border-slate-100">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
              {isKo ? '관련 태그' : locale === 'ja' ? 'タグ' : 'Tags'}
            </h4>
            <div className="flex flex-wrap gap-2">
              {article.tags.map((tag) => (
                <span
                  key={tag}
                  className="px-3 py-1 rounded-lg bg-slate-100 text-slate-600 text-xs font-medium hover:bg-slate-200 transition-colors"
                >
                  #{tag}
                </span>
              ))}
            </div>
          </div>

          {/* E-E-A-T Author Profile Card Box */}
          <div className="mt-10 rounded-3xl bg-gradient-to-br from-slate-50 via-blue-50/20 to-slate-50 border border-slate-200/90 p-6 sm:p-8 shadow-xs">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-slate-200/70">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-slate-900 via-indigo-900 to-blue-700 text-white flex items-center justify-center font-black text-xl shadow-md ring-4 ring-white">
                  {article.author.slice(0, 1)}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
                      {isKo ? '작성 및 검수 · Editorial Team' : dict.guides.editorialTeam}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100/70 text-emerald-800 border border-emerald-300">
                      <i className="fas fa-check-circle text-emerald-600"></i> {dict.guides.factChecked}
                    </span>
                  </div>
                  <h3 className="text-lg font-black text-slate-900 mt-0.5">{article.author}</h3>
                  <p className="text-xs font-bold text-slate-600">
                    {article.authorRole || dict.guides.editorialTeam}
                  </p>
                </div>
              </div>
              <div className="text-left sm:text-right w-full sm:w-auto">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-600 text-xs font-medium shadow-2xs">
                  <i className="fas fa-shield-check text-emerald-600"></i>
                  <span>
                    <strong>{article.factCheckedBy || dict.guides.editorialTeam}</strong>
                  </span>
                </span>
              </div>
            </div>

            {isKo ? (
              <div className="pt-5 space-y-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
                <div>
                  <h4 className="font-bold text-slate-900 mb-1 flex items-center gap-1.5 text-xs uppercase tracking-wide">
                    <i className="fas fa-user-check text-blue-600"></i> 전문 분야 및 연구 기여
                  </h4>
                  <p className="text-slate-600 text-xs sm:text-sm leading-relaxed">
                    {getAuthorBio(article.category)}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-2xs space-y-2">
                  <div className="flex items-center gap-2 font-bold text-slate-900 text-xs">
                    <i className="fas fa-certificate text-amber-500"></i>
                    <span>편집국 신뢰성 서약 (Editorial Commitment)</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    본 아티클은 정확하고 검증된 공공 및 학술 데이터를 기반으로 작성되었으며, 상업적 이해관계나 외부 스폰서십의 왜곡 없이 독립적으로 검수되었습니다. 사실관계 오류 제보 및 정정 요청은{' '}
                    <Link href="/editorial-policy" className="text-blue-600 font-bold underline">
                      편집국 팩트체크 정책
                    </Link>
                    에 따라 신속히 반영됩니다.
                  </p>
                </div>

                <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-200/60 leading-normal flex items-start gap-1.5">
                  <i className="fas fa-info-circle text-slate-400 mt-0.5 shrink-0"></i>
                  <span>
                    <strong>면책 공지:</strong> 본 콘텐츠는 일반적인 지식 제공을 목적으로 하며, 개별 재정·법률·의료 자문을 대체할 수 없습니다. 중요한 의사결정은 반드시 공인 전문가의 개별 상담을 거치시기 바랍니다.
                  </span>
                </div>
              </div>
            ) : (
              <div className="pt-5 space-y-3 text-xs sm:text-sm text-slate-600 leading-relaxed">
                <p>
                  {locale === 'ja'
                    ? '本記事は一次資料・公式仕様をもとに独立して執筆・検証されています。誤りの指摘や修正依頼は '
                    : 'This guide is independently researched and reviewed against primary references. Corrections may be submitted via our '}
                  <Link href={localizePath('/editorial-policy', locale)} className="text-blue-600 font-bold underline">
                    {dict.footer.editorialPolicy}
                  </Link>
                  {locale === 'ja' ? ' に基づき迅速に対応いたします。' : '.'}
                </p>
                <p className="text-[11px] text-slate-500 pt-2 border-t border-slate-200/60">
                  {locale === 'ja'
                    ? '免責事項：本記事は一般的な情報提供を目的としており、個別の金融・法律・税務助言に代わるものではありません。'
                    : 'Disclaimer: Content is provided for general educational purposes and does not constitute personalized financial, legal, or tax advice.'}
                </p>
              </div>
            )}
          </div>

          {/* 기사 하단 배너 */}
          {ADSENSE_SLOT_BOTTOM && (
            <AdSlot slotId={ADSENSE_SLOT_BOTTOM} format="rectangle" />
          )}

          {/* Bottom Navigation */}
          <div className="mt-10 pt-6 border-t border-slate-100 flex items-center justify-between">
            <Link
              href={localizePath('/guides', locale)}
              className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs sm:text-sm hover:bg-slate-50 transition-colors flex items-center gap-2"
            >
              <i className="fas fa-arrow-left"></i>
              <span>{dict.guides.backToList}</span>
            </Link>
            <button
              onClick={() => {
                if (typeof window !== 'undefined') {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
              className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-600 font-bold text-xs sm:text-sm hover:bg-slate-200 transition-colors flex items-center gap-1.5"
            >
              <i className="fas fa-arrow-up"></i>
              <span>{isKo ? '맨 위로' : locale === 'ja' ? 'トップへ' : 'Top'}</span>
            </button>
          </div>
        </article>

        {/* Right Sticky Sidebar (TOC & Related) */}
        <aside className="w-full lg:w-72 shrink-0 space-y-6">
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm sticky top-20">
            <h3 className="font-black text-slate-900 text-sm mb-4 flex items-center gap-2">
              <i className="fas fa-list-ol text-blue-600"></i>
              <span>{dict.guides.tocTitle}</span>
            </h3>
            <ul className="space-y-2 text-xs">
              {article.tableOfContents.map((item) => {
                const isActive = activeSection === item.id;
                return (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      className={`block leading-snug transition-colors py-1 pl-2 border-l-2 ${
                        isActive
                          ? 'border-blue-600 text-blue-600 font-bold bg-blue-50/50 rounded-r'
                          : 'border-transparent text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      {item.title}
                    </a>
                  </li>
                );
              })}
            </ul>

            {/* Related Guides Widget */}
            {relatedArticles.length > 0 && (
              <div className="mt-8 pt-6 border-t border-slate-100">
                <h4 className="font-bold text-slate-900 text-xs mb-3 flex items-center gap-1.5">
                  <i className="fas fa-sparkles text-amber-500"></i>
                  <span>{dict.guides.relatedTitle}</span>
                </h4>
                <div className="space-y-3">
                  {relatedArticles.map((rel) => (
                    <Link
                      key={rel.slug}
                      href={localizePath(`/guides/${rel.slug}`, locale)}
                      className="block p-2.5 rounded-xl hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-100 group"
                    >
                      <p className="text-xs font-bold text-slate-800 group-hover:text-blue-600 line-clamp-2 leading-snug">
                        {rel.title}
                      </p>
                      <span className="text-[10px] text-slate-400 mt-1 block">
                        {rel.categoryLabel} · {rel.readTime}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}
