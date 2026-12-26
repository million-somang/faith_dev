'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { getLocaleFromPathname } from '@/i18n/config';

export function LocaleHtmlLangSync() {
  const pathname = usePathname() || '/';

  useEffect(() => {
    const locale = getLocaleFromPathname(pathname);
    if (typeof document !== 'undefined' && document.documentElement.lang !== locale) {
      document.documentElement.lang = locale;
    }
  }, [pathname]);

  return null;
}
