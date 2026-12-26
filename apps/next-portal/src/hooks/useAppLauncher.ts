'use client';

import { useCallback } from 'react';
import {
    LOCALE_COOKIE_NAME,
    getLocaleFromPathname,
    isSupportedLocale,
    type SupportedLocale,
} from '@/i18n/config';

export interface AppLaunchOptions {
    readonly resizable?: boolean;
    readonly locale?: SupportedLocale;
}

function detectLaunchLocale(explicitLocale?: SupportedLocale): SupportedLocale {
    if (explicitLocale) return explicitLocale;
    if (typeof window === 'undefined') return 'ko';
    const pathLocale = getLocaleFromPathname(window.location.pathname || '/');
    if (pathLocale === 'en' || pathLocale === 'ja') return pathLocale;
    try {
        const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${LOCALE_COOKIE_NAME}=([^;]+)`));
        const val = match ? decodeURIComponent(match[1]) : null;
        if (isSupportedLocale(val)) return val;
    } catch {
        // Ignore cookie read restrictions
    }
    return 'ko';
}

function appendLangParam(rawUrl: string, locale: SupportedLocale): string {
    if (locale !== 'en' && locale !== 'ja') return rawUrl;
    if (!rawUrl.startsWith('/app/') && !rawUrl.startsWith('/apps/alarm/popup')) return rawUrl;
    if (/[?&]lang=/.test(rawUrl)) return rawUrl;
    const sep = rawUrl.includes('?') ? '&' : '?';
    return `${rawUrl}${sep}lang=${locale}`;
}

export function useAppLauncher() {
    const launchApp = useCallback((url: string, appId: string, options?: AppLaunchOptions) => {
        if (typeof window === 'undefined') return;

        const targetUrl = appendLangParam(url, detectLaunchLocale(options?.locale));
        const isMobile = window.innerWidth <= 768 || /Mobi|Android/i.test(navigator.userAgent);

        try {
            let popup: Window | null = null;

            if (isMobile) {
                popup = window.open(targetUrl, appId);
            } else {
                const width = 450;
                const height = 850;
                const left = (window.screen.width / 2) - (width / 2);
                const top = (window.screen.height / 2) - (height / 2);
                const resizableFlag = options?.resizable ? 'yes' : 'no';

                popup = window.open(
                    targetUrl,
                    appId,
                    `width=${width},height=${height},top=${top},left=${left},resizable=${resizableFlag},scrollbars=yes,status=no,toolbar=no,menubar=no,location=no`
                );
            }

            if (!popup) {
                window.location.href = targetUrl;
                return;
            }

            popup.focus();
        } catch (error) {
            console.error('Failed to launch app, falling back to direct navigation:', error);
            window.location.href = targetUrl;
        }
    }, []);

    return { launchApp };
}
