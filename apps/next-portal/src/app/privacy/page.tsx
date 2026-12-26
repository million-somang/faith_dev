import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getHreflangAlternates } from '@/i18n/config';

export const metadata: Metadata = {
  title: '개인정보처리방침',
  description: 'VERA (베라) 포털의 개인정보처리방침, 쿠키 및 Google AdSense 광고 식별자 수집 안내입니다.',
  alternates: {
    canonical: 'https://veranex.app/privacy',
    ...getHreflangAlternates('/privacy'),
  },
};

export default function PrivacyPolicyPage() {
  return (
    <main className="flex-1 max-w-6xl mx-auto px-3 sm:px-4 py-12 w-full">
      <div className="bg-white rounded-3xl p-8 sm:p-12 shadow-sm border border-slate-200">
        <h1 className="text-3xl font-black text-slate-900 mb-2">개인정보처리방침</h1>
        <p className="text-sm text-slate-500 mb-8 border-b border-slate-100 pb-4">
          최종 수정일: 2026년 12월 26일
        </p>

        <div className="prose prose-slate max-w-none text-slate-700 space-y-8 leading-relaxed">
          <section>
            <h2 className="text-xl font-bold text-slate-800 mb-3">1. 개인정보의 수집 및 이용 목적</h2>
            <p>
              VERA (베라)(이하 &quot;포털&quot;)는 이용자의 개인정보를 중요시하며, 「개인정보 보호법」 및 관련 법령을 준수하고 있습니다. 본 방침은 포털이 수집하는 개인정보 항목과 수집 목적, 수집된 개인정보의 보유 및 이용 기간을 이용자에게 안내하기 위해 작성되었습니다.
            </p>
          </section>

          <section className="bg-blue-50/70 border border-blue-100 rounded-2xl p-6">
            <h2 className="text-xl font-bold text-blue-900 mb-3 flex items-center gap-2">
              <i className="fas fa-shield-alt text-blue-600"></i>
              2. 쿠키(Cookie) 및 맞춤형 광고(Google AdSense) 관련 안내 [필수]
            </h2>
            <p className="text-slate-700 mb-4">
              본 웹사이트는 이용자에게 개별적인 맞춤 서비스를 제공하고, 타겟팅 광고를 게재하기 위해 <strong>쿠키(Cookie)</strong> 및 기타 인터넷 기술을 사용합니다.
            </p>
            <ul className="list-disc pl-5 space-y-2 text-slate-700">
              <li>
                <strong>제3자 광고 제공업체 서비스 이용</strong>: 구글(Google LLC)을 포함한 제3자 제공업체는 웹사이트 방문자의 이전 방문 기록을 바탕으로 광고를 게재합니다.
              </li>
              <li>
                <strong>Google 광고 쿠키(DART 쿠키) 사용</strong>: 구글 및 그 파트너는 쿠키를 통해 본 사이트 및 인터넷상의 다른 사이트 방문을 기반으로 맞춤형 광고를 제공합니다.
              </li>
              <li>
                <strong>맞춤형 광고 수집 거부(Opt-Out) 방법</strong>: 이용자는 구글 광고 설정 페이지(
                <a
                  href="https://www.google.com/settings/ads"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 underline font-semibold"
                >
                  https://www.google.com/settings/ads
                </a>
                )에 방문하여 맞춤형 광고 설정을 해제할 수 있습니다. 또한,{' '}
                <a
                  href="https://www.aboutads.info"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 underline font-semibold"
                >
                  www.aboutads.info
                </a>
                를 방문하여 제3자 제공업체의 맞춤형 광고 쿠키 사용을 차단할 수 있습니다.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-slate-800 mb-3">3. 웹 분석(Google Analytics 4) 및 브라우저 로컬 저장소 안내</h2>
            <p className="mb-3">
              포털은 서비스 품질 개선 및 이용 통계 분석을 위해 <strong>Google Analytics 4 (GA4)</strong>를 사용합니다. 수집된 정보는 개인을 직접 식별하지 않는 통계 형태로 처리됩니다.
            </p>
            <ul className="list-disc pl-5 space-y-2 text-slate-700">
              <li>
                <strong>GA4 분석 수집 거부(Opt-Out)</strong>: 이용자는 Google Analytics 차단 브라우저 부가기능(
                <a
                  href="https://tools.google.com/dlpage/gaoptout"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 underline font-semibold"
                >
                  https://tools.google.com/dlpage/gaoptout
                </a>
                )을 설치하거나 브라우저 쿠키 설정을 통해 통계 수집을 거부할 수 있습니다.
              </li>
              <li>
                <strong>브라우저 로컬 저장소(LocalStorage · IndexedDB)</strong>: 베라 알람 설정, 베라 바이블 통독 진도·묵상 노트, 미니게임 최고 기록 및 사용자 화면 설정 등은 서버 회원가입 없이도 편리하게 이용할 수 있도록 이용자의 브라우저 로컬 저장소에 저장·처리됩니다.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-slate-800 mb-3">4. 수집하는 개인정보 항목 및 수집 방법</h2>
            <ul className="list-disc pl-5 space-y-2">
              <li><strong>회원 가입 및 문의 시</strong>: 이메일 주소, 이름/닉네임</li>
              <li><strong>서비스 이용 과정에서 자동 수집되는 정보</strong>: IP 주소, 쿠키, 방문 일시, 기기 정보, 브라우저 유형, 서비스 이용 기록</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-slate-800 mb-3">5. 개인정보의 보유 및 이용 기간</h2>
            <p>
              원칙적으로 개인정보의 수집 및 이용 목적이 달성되면 지체 없이 파기합니다. 단, 관련 법령의 규정에 의하여 보존할 필요가 있는 경우 지정된 기간 동안 보관합니다.
            </p>
            <ul className="list-disc pl-5 space-y-1 mt-2 text-sm text-slate-600">
              <li>계약 또는 청약철회 등에 관한 기록: 5년 (전자상거래등에서의 소비자보호에 관한 법률)</li>
              <li>웹사이트 방문 기록: 3개월 (통신비밀보호법)</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-slate-800 mb-3">6. 이용자의 권리와 그 행사 방법</h2>
            <p>
              이용자는 언제든지 본인의 개인정보 열람, 정정, 삭제, 처리정지 요구 등의 권리를 행사할 수 있으며, 고객센터 이메일을 통해 요청하실 수 있습니다.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-slate-800 mb-3">7. 개인정보 보호책임자 및 문의처</h2>
            <p>
              이용자의 개인정보 관련 문의 및 불만 처리를 위해 아래와 같이 담당 부서를 운영하고 있습니다.
            </p>
            <div className="bg-slate-100 rounded-xl p-4 mt-3 text-sm">
              <p><strong>개인정보 보호 담당자</strong>: VERA (베라) 개인정보 관리팀</p>
              <p><strong>이메일 문의</strong>: contact@veranex.app</p>
            </div>
          </section>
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
            편집 정책 확인
          </Link>
        </div>
      </div>
    </main>
  );
}
