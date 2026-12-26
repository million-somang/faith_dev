'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import {
  LOCALE_COOKIE_NAME,
  SUPPORTED_LOCALES,
  getLocaleFromPathname,
  localizePath,
  stripLocalePrefix,
  type SupportedLocale,
} from '@/i18n/config';
import { isGlobalCleanPath } from '@/i18n/contentRegistry';

const LABELS: Record<SupportedLocale, string> = {
  ko: 'KO',
  en: 'EN',
  ja: 'JA',
};

const ARIA_LABELS: Record<SupportedLocale, string> = {
  ko: '한국어로 전환',
  en: 'Switch to English',
  ja: '日本語に切り替え',
};

export const LanguageSwitcher: React.FC<{ className?: string }> = ({ className = '' }) => {
  const pathname = usePathname() || '/';
  const currentLocale = getLocaleFromPathname(pathname);

  const handleSelect = (target: SupportedLocale) => {
    if (target === currentLocale) return;

    try {
      document.cookie = `${LOCALE_COOKIE_NAME}=${target}; path=/; max-age=31536000; SameSite=Lax`;
    } catch {
      // Ignore cookie write errors in restricted iframes
    }

    const cleanPath = stripLocalePrefix(pathname);
    let destination: string;
    if (target === 'ko') {
      destination = cleanPath;
    } else {
      destination = isGlobalCleanPath(cleanPath)
        ? localizePath(cleanPath, target)
        : localizePath('/', target);
    }

    window.location.href = destination;
  };

  return (
    <div
      className={`inline-flex items-center rounded-lg bg-slate-100 p-0.5 border border-slate-200/80 shrink-0 ${className}`}
      role="group"
      aria-label="Language switcher"
    >
      {SUPPORTED_LOCALES.map((loc) => {
        const active = loc === currentLocale;
        return (
          <button
            key={loc}
            type="button"
            onClick={() => handleSelect(loc)}
            aria-label={ARIA_LABELS[loc]}
            aria-pressed={active}
            className={`px-1.5 sm:px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-black tracking-tight transition-colors cursor-pointer ${
              active
                ? 'bg-white text-indigo-700 shadow-2xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {LABELS[loc]}
          </button>
        );
      })}
    </div>
  );
};
