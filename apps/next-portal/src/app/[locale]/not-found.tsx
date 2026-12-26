'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { getLocaleFromPathname, localizePath } from '@/i18n/config';
import { DICTIONARIES } from '@/i18n/dictionaries';

export default function LocaleNotFound() {
  const pathname = usePathname() || '/en';
  const locale = getLocaleFromPathname(pathname);
  const dict = DICTIONARIES[locale].notFound;

  return (
    <main className="flex-1 max-w-6xl mx-auto px-3 sm:px-4 py-16 w-full flex items-center justify-center">
      <div className="w-full max-w-2xl bg-white rounded-3xl p-8 sm:p-12 shadow-sm border border-slate-200 text-center">
        <div className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-slate-100 text-slate-700 text-xs font-extrabold tracking-wide mb-5">
          ERROR 404
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 mb-3">
          {dict.heading}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed mb-8">
          {dict.body}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            href={localizePath('/', locale)}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm transition-colors shadow-sm"
          >
            {dict.homeBtn}
          </Link>
          <Link
            href={localizePath('/guides', locale)}
            className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm transition-colors shadow-sm"
          >
            {dict.guidesBtn}
          </Link>
          <Link
            href={localizePath('/apps', locale)}
            className="px-5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-sm transition-colors"
          >
            {dict.appsBtn}
          </Link>
          <Link
            href={localizePath('/contact', locale)}
            className="px-5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-sm transition-colors"
          >
            {dict.contactBtn}
          </Link>
        </div>
      </div>
    </main>
  );
}
