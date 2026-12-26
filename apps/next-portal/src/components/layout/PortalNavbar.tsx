'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { getLocaleFromPathname, localizePath } from '@/i18n/config';
import { DICTIONARIES } from '@/i18n/dictionaries';

export const FULL_MENU_ITEMS = [
  { label: '홈', icon: 'fa-home', bg: 'bg-blue-50', color: 'text-blue-600', path: '/' },
  { label: '마이페이지', icon: 'fa-user', bg: 'bg-indigo-50', color: 'text-indigo-600', path: '/mypage' },
  { label: '유용한 앱', icon: 'fa-bell', bg: 'bg-indigo-50', color: 'text-indigo-600', path: '/apps' },
  { label: '생활도구', icon: 'fa-screwdriver-wrench', bg: 'bg-green-50', color: 'text-green-600', path: '/lifestyle' },
  { label: '금융도구', icon: 'fa-won-sign', bg: 'bg-orange-50', color: 'text-orange-600', path: '/finance/util' },
  { label: '게임', icon: 'fa-gamepad', bg: 'bg-purple-50', color: 'text-purple-600', path: '/game' },
  { label: '사주', icon: 'fa-yin-yang', bg: 'bg-rose-50', color: 'text-rose-600', path: '/entertainment/saju' },
  { label: '지식 가이드', icon: 'fa-book-open-reader', bg: 'bg-teal-50', color: 'text-teal-600', path: '/guides' },
];

export const PortalNavbar: React.FC = () => {
  const { user, logout } = useAuth();
  const pathname = usePathname() || '/';
  const locale = getLocaleFromPathname(pathname);
  const isGlobalLocale = locale === 'en' || locale === 'ja';
  const dict = DICTIONARIES[locale];

  const isRouteActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  const homeHref = localizePath('/', locale);
  const appsHref = localizePath('/apps', locale);
  const toolsHref = localizePath('/lifestyle', locale);
  const gameHref = localizePath('/game', locale);
  const guidesHref = localizePath('/guides', locale);

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-gray-100 shadow-[0_1px_8px_rgba(15,30,80,0.06)]">
      <div className="max-w-6xl mx-auto px-3 sm:px-4 flex justify-between items-center gap-2 h-14">
        {/* 좌측: 로고 및 데스크탑 네비게이션 */}
        <div className="flex items-center gap-2 md:gap-3 lg:gap-6 min-w-0 flex-1">
          <Link
            href={homeHref}
            className="flex items-center gap-2 hover:opacity-90 transition-opacity flex-shrink-0"
            aria-label={isGlobalLocale ? 'VERA Home' : 'VERA 홈으로 이동'}
          >
            <img
              src="/logo-192.png"
              alt="VERA Logo"
              className="w-8 h-8 rounded-lg object-contain drop-shadow-xs"
            />
            <span className="font-black text-xl tracking-wider text-gray-900 select-none">
              V<span className="text-violet-600">ERA</span>
            </span>
          </Link>

          {/* 데스크탑 네비게이션 메뉴 (MobileTabBar와 1:1 통일, en/ja에서는 KR 전용 메뉴 자동 숨김) */}
          <nav className="hidden md:flex items-center gap-1 lg:gap-2 min-w-0 overflow-x-auto hide-scrollbar text-[13px] lg:text-sm font-bold text-gray-600">
            <Link
              href={appsHref}
              className={`px-2.5 lg:px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors flex items-center gap-1 ${
                isRouteActive(appsHref)
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'hover:bg-indigo-50 hover:text-indigo-700'
              }`}
            >
              <span>{dict.nav.apps}</span>
              <span className="text-[9px] font-black px-1 py-0.5 rounded bg-indigo-600 text-white leading-none">
                {dict.nav.newBadge}
              </span>
            </Link>
            <Link
              href={toolsHref}
              className={`px-2.5 lg:px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors ${
                isRouteActive(toolsHref) || isRouteActive(localizePath('/tools', locale))
                  ? 'bg-violet-50 text-violet-600'
                  : 'hover:bg-violet-50 hover:text-violet-600'
              }`}
            >
              {dict.nav.tools}
            </Link>
            {!isGlobalLocale && (
              <Link
                href="/finance/util"
                className={`px-2.5 lg:px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors ${
                  isRouteActive('/finance/util')
                    ? 'bg-violet-50 text-violet-600'
                    : 'hover:bg-violet-50 hover:text-violet-600'
                }`}
              >
                금융도구
              </Link>
            )}
            <Link
              href={gameHref}
              className={`px-2.5 lg:px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors ${
                isRouteActive(gameHref)
                  ? 'bg-violet-50 text-violet-600'
                  : 'hover:bg-violet-50 hover:text-violet-600'
              }`}
            >
              {dict.nav.games}
            </Link>
            {!isGlobalLocale && (
              <Link
                href="/entertainment/saju"
                className={`px-2.5 lg:px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors ${
                  isRouteActive('/entertainment/saju')
                    ? 'bg-violet-50 text-violet-600'
                    : 'hover:bg-violet-50 hover:text-violet-600'
                }`}
              >
                사주
              </Link>
            )}
            <Link
              href={guidesHref}
              className={`px-2.5 lg:px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors font-extrabold ${
                isRouteActive(guidesHref)
                  ? 'bg-teal-50 text-teal-700'
                  : 'hover:bg-teal-50 text-teal-700'
              }`}
            >
              {dict.nav.guides}
            </Link>
          </nav>
        </div>

        {/* 우측: 언어 전환기 + 인증 상태 */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 flex-shrink-0">
          <LanguageSwitcher />
          {!isGlobalLocale && (
            user ? (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="hidden md:inline text-xs font-bold text-gray-500">{user.name}님</span>
                <Link
                  href="/mypage"
                  className="hidden sm:inline-block text-xs font-bold text-gray-600 hover:text-violet-600 transition-colors"
                >
                  {dict.nav.mypage}
                </Link>
                <button
                  onClick={logout}
                  className="text-xs font-bold px-2.5 sm:px-3 py-1 rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors cursor-pointer"
                >
                  {dict.nav.logout}
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <Link
                  href="/login"
                  className="text-xs font-bold px-2 sm:px-2.5 py-1 text-gray-600 hover:text-blue-600 transition-colors"
                >
                  {dict.nav.login}
                </Link>
                <Link
                  href="/signup"
                  className="hidden lg:inline-block text-xs font-bold px-3 py-1.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors shadow-xs"
                >
                  {dict.nav.signup}
                </Link>
              </div>
            )
          )}
        </div>
      </div>
    </header>
  );
};
