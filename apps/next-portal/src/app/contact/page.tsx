'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import ContactForm from '@/components/contact/ContactForm';

export default function ContactPage() {
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText('contact@veranex.app');
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      alert('이메일 주소: contact@veranex.app');
    }
  };

  return (
    <main className="flex-1 max-w-6xl mx-auto px-3 sm:px-4 py-12 w-full">
      <div className="bg-white rounded-3xl p-8 sm:p-12 shadow-sm border border-slate-200">
        <h1 className="text-3xl font-black text-slate-900 mb-2">문의하기 (Contact Us)</h1>
        <p className="text-slate-500 text-sm mb-8 border-b border-slate-100 pb-4">
          VERA 서비스 이용 중 궁금한 점이나 콘텐츠 오류 제보, 기능 개선 제안이 있으시면 공식 이메일로 연락해 주세요.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-6 md:col-span-1">
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80">
              <i className="fas fa-envelope text-blue-600 text-xl mb-2"></i>
              <h3 className="font-bold text-slate-800 text-sm">공식 문의 이메일</h3>
              <p className="text-xs text-slate-700 font-mono mt-1">contact@veranex.app</p>
              <button
                type="button"
                onClick={handleCopyEmail}
                className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <i className={`fas ${copied ? 'fa-check text-emerald-600' : 'fa-copy text-slate-500'}`}></i>
                <span>{copied ? '주소 복사 완료' : '이메일 주소 복사'}</span>
              </button>
            </div>

            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80">
              <i className="fas fa-clock text-blue-600 text-xl mb-2"></i>
              <h3 className="font-bold text-slate-800 text-sm">운영 및 회신 시간</h3>
              <p className="text-xs text-slate-600 mt-1">평일: 09:00 ~ 18:00 (영업일 기준 24시간 이내 검토)</p>
              <p className="text-xs text-slate-400">주말 및 공휴일 휴무 (이메일 상시 접수)</p>
            </div>

            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80">
              <i className="fas fa-handshake text-blue-600 text-xl mb-2"></i>
              <h3 className="font-bold text-slate-800 text-sm">콘텐츠 정정 · 기능 제안</h3>
              <p className="text-xs text-slate-600 mt-1">계산기 산식 검수, 가이드 오류 제보, 서비스 제휴 문의</p>
            </div>
          </div>

          <div className="md:col-span-2">
            <ContactForm locale="ko" />
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-slate-100 flex items-center justify-between">
          <Link
            href="/"
            className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs sm:text-sm hover:bg-slate-50 transition-colors"
          >
            홈으로 이동
          </Link>
          <Link
            href="/editorial-policy"
            className="px-5 py-2.5 rounded-xl bg-teal-600 text-white font-bold text-xs sm:text-sm hover:bg-teal-700 transition-colors shadow-sm"
          >
            편집 및 팩트체크 정책
          </Link>
        </div>
      </div>
    </main>
  );
}
