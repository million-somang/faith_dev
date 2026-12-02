'use client';

import React, { useState } from 'react';
import Link from 'next/link';

export default function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) {
      alert('이름, 회신 이메일, 문의 내용을 모두 입력해 주세요.');
      return;
    }
    const mailSubject = encodeURIComponent(subject.trim() || `[VERA 문의] ${name.trim()}님의 문의`);
    const mailBody = encodeURIComponent(
      `보내는 분: ${name.trim()}\n회신 이메일: ${email.trim()}\n\n${message.trim()}`
    );
    window.location.href = `mailto:contact@veranex.app?subject=${mailSubject}&body=${mailBody}`;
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
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200/80 text-xs text-blue-900">
                아래 양식을 작성한 뒤 버튼을 누르면 기기의 기본 메일 앱이 실행되어 <strong>contact@veranex.app</strong>으로 즉시 발송할 수 있습니다.
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">성함 / 닉네임 *</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="홍길동"
                  required
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">회신받으실 이메일 *</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="example@domain.com"
                  required
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">문의 제목</label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="문의하실 내용의 제목을 입력해 주세요"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">문의 내용 *</label>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={5}
                  placeholder="상세한 문의 내용을 남겨주시면 더욱 정확한 안내가 가능합니다."
                  required
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                ></textarea>
              </div>
              <button
                type="submit"
                className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-sm transition-colors shadow-sm cursor-pointer"
              >
                이메일 앱으로 문의 작성하기 (contact@veranex.app)
              </button>
            </form>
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
