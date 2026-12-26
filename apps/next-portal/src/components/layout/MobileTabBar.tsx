'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { ALL_MOBILE_TAB_ITEMS, MobileTabItem } from '@/types/homepage.types';
import { getLocaleFromPathname, localizePath } from '@/i18n/config';
import { DICTIONARIES } from '@/i18n/dictionaries';

export function MobileTabBar() {
    const pathname = usePathname() || '/';
    const locale = getLocaleFromPathname(pathname);
    const isGlobalLocale = locale === 'en' || locale === 'ja';
    const dict = DICTIONARIES[locale];
    const { user } = useAuth();
    const activeTabRef = useRef<HTMLAnchorElement | null>(null);

    const globalTabs: MobileTabItem[] = [
        { id: 'home', label: dict.nav.home, icon: 'fas fa-home', path: localizePath('/', locale) },
        { id: 'apps', label: dict.nav.apps, icon: 'fas fa-bell', path: localizePath('/apps', locale), color: '#4f46e5' },
        { id: 'lifestyle', label: dict.nav.tools, icon: 'fas fa-screwdriver-wrench', path: localizePath('/lifestyle', locale), color: '#059669' },
        { id: 'game', label: dict.nav.games, icon: 'fas fa-gamepad', path: localizePath('/game', locale), color: '#7c3aed' },
        { id: 'guides', label: dict.nav.guides, icon: 'fas fa-book-open-reader', path: localizePath('/guides', locale), color: '#0d9488' },
    ];

    const tabItems: MobileTabItem[] = isGlobalLocale ? globalTabs : ALL_MOBILE_TAB_ITEMS;

    useEffect(() => {
        if (activeTabRef.current) {
            activeTabRef.current.scrollIntoView({
                behavior: 'smooth',
                inline: 'center',
                block: 'nearest',
            });
        }
    }, [pathname]);

    return (
        <nav
            className="mobile-tab-bar"
            role="navigation"
            aria-label={isGlobalLocale ? 'Bottom navigation' : '하단 네비게이션 바'}
        >
            {tabItems.map((item) => {
                const isMyPageItem = !isGlobalLocale && (item.id === 'mypage' || item.path === '/mypage');
                const label = isMyPageItem && !user ? '로그인' : item.label;
                const path = isMyPageItem && !user ? '/login' : item.path;
                const icon = isMyPageItem && !user ? 'fas fa-sign-in-alt' : item.icon;
                const isHome = path === '/' || path === '/en' || path === '/ja';
                const isActive = isHome
                    ? pathname === path
                    : pathname === path || pathname.startsWith(path + '/');

                return (
                    <Link
                        key={item.id}
                        ref={isActive ? activeTabRef : undefined}
                        href={path}
                        className={`mobile-tab-item ${isActive ? 'active' : ''}`}
                        aria-label={label}
                    >
                        <i className={icon} style={item.color ? { color: item.color } : undefined} aria-hidden="true"></i>
                        <span>{label}</span>
                    </Link>
                );
            })}
        </nav>
    );
}
