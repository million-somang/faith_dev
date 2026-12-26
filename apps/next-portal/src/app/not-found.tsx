import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: '페이지를 찾을 수 없습니다 (404)',
  description: '요청하신 페이지를 찾을 수 없습니다. VERA 홈, 지식 가이드 또는 유용한 앱으로 이동해 보세요.',
  robots: {
    index: false,
    follow: true,
  },
};

export default function NotFound() {
  return (
    <main className="flex-1 max-w-6xl mx-auto px-3 sm:px-4 py-16 w-full flex items-center justify-center">
      <div className="w-full max-w-2xl bg-white rounded-3xl p-8 sm:p-12 shadow-sm border border-slate-200 text-center">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-100 text-slate-700 text-xs font-extrabold tracking-wide mb-5">
          <span>ERROR 404</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 mb-3">
          요청하신 페이지를 찾을 수 없습니다
        </h1>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed mb-8">
          페이지 주소가 변경되었거나 삭제되었을 수 있습니다. 아래 바로가기를 통해 VERA의 주요 서비스와 지식 가이드로 이동해 주세요.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm transition-colors shadow-sm"
          >
            홈으로 이동
          </Link>
          <Link
            href="/guides"
            className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm transition-colors shadow-sm"
          >
            지식 가이드 보기
          </Link>
          <Link
            href="/apps"
            className="px-5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-sm transition-colors"
          >
            유용한 앱
          </Link>
          <Link
            href="/contact"
            className="px-5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-sm transition-colors"
          >
            문의하기
          </Link>
        </div>
      </div>
    </main>
  );
}
