import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AdSlot } from '@/components/adsense/AdSlot';
import { BannerSlot } from '@/components/BannerSlot';
import AlarmGuideSection from '@/components/apps/alarm/AlarmGuideSection';
import AlarmJsonLd from '@/components/apps/alarm/AlarmJsonLd';
import AlarmLauncherCard from '@/components/apps/alarm/AlarmLauncherCard';

const ADSENSE_SLOT_BOTTOM = process.env.NEXT_PUBLIC_ADSENSE_SLOT_BOTTOM?.trim() || '';

export const metadata: Metadata = {
  title: '베라 알람 (Vera Alarm) - 무설치 1초 웹 알람·타이머·뽀모도로·탁상시계',
  description:
    '로그인·설치 없이 1초 만에 켜는 업무·집중·기상 올인원 웹 알람. 암산/타자 해제 미션, 점진 볼륨, 한국어 TTS, 원클릭 타이머, 뽀모도로 백색소음, 웜 라이트 탁상시계를 450×850 새 창 팝업으로 무료 이용하세요.',
  keywords: [
    '베라 알람',
    '웹 알람',
    'PC 알람',
    '온라인 타이머',
    '뽀모도로 타이머',
    '파워냅 20분',
    '수면 사이클 계산기',
    '탁상시계',
    'VERA',
  ],
  alternates: {
    canonical: 'https://veranex.app/apps/alarm',
  },
  openGraph: {
    title: '베라 알람 (Vera Alarm) - 올인원 무설치 웹 알람 & 뽀모도로 | VERA',
    description:
      'PC 업무 화면 옆에 띄워두는 450×850 미니 팝업, 강제 해제 미션 알람, 원클릭 프리셋 타이머, 백색소음 뽀모도로, 웜 라이트 탁상시계.',
    url: 'https://veranex.app/apps/alarm',
    type: 'website',
    images: [{ url: '/logo-512.png', width: 512, height: 512, alt: '베라 알람' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: '베라 알람 (Vera Alarm) | VERA',
    description: '로그인·설치 없이 1초 만에 켜는 업무·집중·기상 올인원 웹 알람.',
  },
};

export default function VeraAlarmPage() {
  return (
    <main className="max-w-6xl mx-auto px-3 sm:px-4 w-full py-4 sm:py-6 space-y-6">
      <AlarmJsonLd />

      <div className="space-y-2">
        <nav aria-label="브레드크럼" className="flex items-center gap-1.5 text-xs text-slate-500 font-semibold">
          <Link href="/" className="hover:text-indigo-600 transition-colors">
            홈
          </Link>
          <span>/</span>
          <Link href="/apps" className="hover:text-indigo-600 transition-colors">
            유용한 앱
          </Link>
          <span>/</span>
          <span className="text-slate-900 font-bold">베라 알람</span>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              베라 알람 (Vera Alarm)
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              로그인·설치 없이 1초 만에 켜는 업무·집중·기상 올인원 웹 알람 · 멀티 타이머 · 뽀모도로 · 탁상시계
            </p>
          </div>
          <Link
            href="/apps"
            className="text-xs font-bold text-indigo-700 hover:underline self-start sm:self-auto shrink-0"
          >
            ← 유용한 앱 전체보기
          </Link>
        </div>
      </div>

      <Suspense
        fallback={
          <div className="bg-[#FAF8F5] rounded-3xl border border-[#EBE6DD] p-8 text-center text-sm font-bold text-[#6C655B]">
            베라 알람 실행 화면을 불러오는 중입니다...
          </div>
        }
      >
        <AlarmLauncherCard />
      </Suspense>

      <div className="mt-6 space-y-4">
        <AdSlot slotId={ADSENSE_SLOT_BOTTOM} format="horizontal" />
        <BannerSlot slotKey="apps_alarm_bottom" fallbackSlotKey="main_center" label="SPONSORED AD" />
      </div>

      <AlarmGuideSection />

      {/* 관련 유용한 앱 내부 링크 */}
      <section
        aria-label="함께 쓰면 좋은 유용한 앱"
        className="bg-white rounded-3xl border border-[#EBE6DD] p-5 sm:p-6 shadow-sm space-y-3"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-black text-[#2D2A26]">
            함께 쓰면 좋은 무설치 유용한 앱
          </h2>
          <Link href="/apps" className="text-xs font-bold text-indigo-700 hover:underline">
            유용한 앱 허브 →
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            {
              href: '/tools/todo-list',
              name: '스마트 투두(TO-DO)',
              desc: '반복 루틴·집중 타이머 연동 할 일 관리',
            },
            {
              href: '/tools/calculator',
              name: '스마트 다기능 계산기',
              desc: '일반·공학·수식 히스토리 450px 팝업',
            },
            {
              href: '/tools/text-checker',
              name: '글자수 · 바이트 세기',
              desc: '원고·자기소개서 공백 포함/제외 검증',
            },
            {
              href: '/tools/qr-generator',
              name: 'QR 코드 생성기',
              desc: 'URL·와이파이·명함 고해상도 PNG/SVG 제작',
            },
          ].map((rel) => (
            <Link
              key={rel.href}
              href={rel.href}
              className="p-3.5 rounded-2xl bg-[#FAF8F5] hover:bg-indigo-50 border border-[#EBE6DD] hover:border-indigo-300 transition-colors"
            >
              <div className="text-xs sm:text-sm font-black text-[#2D2A26]">{rel.name}</div>
              <p className="text-[11px] text-[#6C655B] mt-1">{rel.desc}</p>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
