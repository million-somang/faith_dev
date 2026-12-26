export type SupportedLocale = 'ko' | 'en' | 'ja';
export type NonDefaultLocale = 'en' | 'ja';

export const SUPPORTED_LOCALES: readonly SupportedLocale[] = ['ko', 'en', 'ja'];
export const NON_DEFAULT_LOCALES: readonly NonDefaultLocale[] = ['en', 'ja'];
export const LOCALE_COOKIE_NAME = 'vera_locale';
export const BASE_URL = 'https://veranex.app';

export const OG_LOCALE_MAP: Record<SupportedLocale, string> = {
  ko: 'ko_KR',
  en: 'en_US',
  ja: 'ja_JP',
};

export const IN_LANGUAGE_MAP: Record<SupportedLocale, string> = {
  ko: 'ko-KR',
  en: 'en-US',
  ja: 'ja-JP',
};

export function isSupportedLocale(value: string | null | undefined): value is SupportedLocale {
  return value === 'ko' || value === 'en' || value === 'ja';
}

export function isNonDefaultLocale(value: string | null | undefined): value is NonDefaultLocale {
  return value === 'en' || value === 'ja';
}

export function getLocaleFromPathname(pathname: string): SupportedLocale {
  const path = pathname || '/';
  if (/^\/en(\/|$)/.test(path)) return 'en';
  if (/^\/ja(\/|$)/.test(path)) return 'ja';
  return 'ko';
}

export function stripLocalePrefix(pathname: string): string {
  const raw = pathname || '/';
  const stripped = raw.replace(/^\/(en|ja)(?=\/|$)/, '');
  if (!stripped || stripped === '') return '/';
  return stripped.startsWith('/') ? stripped : `/${stripped}`;
}

export function localizePath(pathname: string, locale: SupportedLocale): string {
  const clean = stripLocalePrefix(pathname);
  if (locale === 'ko') {
    return clean;
  }
  if (clean === '/') {
    return `/${locale}`;
  }
  return `/${locale}${clean}`;
}

const CRAWLER_UA_PATTERN =
  /Googlebot|Mediapartners-Google|AdsBot-Google|Google-InspectionTool|Storebot-Google|Yeti|NaverBot|Bingbot|Slurp|DuckDuckBot|Applebot|GPTBot|OAI-SearchBot|ChatGPT-User|PerplexityBot|ClaudeBot|Google-Extended|facebookexternalhit|Twitterbot|kakaotalk-scrap|YandexBot|Baiduspider|Pinterestbot|LinkedInBot|Slackbot|Discordbot/i;

export function isCrawlerUserAgent(userAgent: string): boolean {
  if (!userAgent) return false;
  return CRAWLER_UA_PATTERN.test(userAgent);
}

export function resolveLocaleFromGeoAndAcceptLanguage(
  countryHeader: string | null | undefined,
  acceptLanguage: string | null | undefined
): SupportedLocale {
  const normalizedCountry = (countryHeader || '').trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(normalizedCountry) && normalizedCountry !== 'XX' && normalizedCountry !== 'T1') {
    if (normalizedCountry === 'KR') return 'ko';
    if (normalizedCountry === 'JP') return 'ja';
    return 'en';
  }

  const accept = (acceptLanguage || '').trim().toLowerCase();
  if (!accept) return 'ko';

  // Parse the primary language tag ordered by q-value (simplified stable parse)
  const parts = accept
    .split(',')
    .map((entry) => {
      const [langPart, ...params] = entry.trim().split(';');
      let q = 1;
      for (const param of params) {
        const m = param.trim().match(/^q=([0-9.]+)$/);
        if (m) {
          const parsed = Number.parseFloat(m[1]);
          if (Number.isFinite(parsed)) q = parsed;
        }
      }
      return { lang: (langPart || '').trim(), q };
    })
    .filter((item) => item.lang.length > 0 && item.q > 0)
    .sort((a, b) => b.q - a.q);

  if (parts.length === 0) return 'ko';
  const top = parts[0].lang;
  if (top === '*' || top.startsWith('ko')) return 'ko';
  if (top.startsWith('ja')) return 'ja';
  return 'en';
}

export function getHreflangAlternates(
  cleanPath: string,
  availableLocales: readonly SupportedLocale[] = ['ko', 'en', 'ja']
): { languages: Record<string, string> } {
  const normalizedClean = stripLocalePrefix(cleanPath);
  const languages: Record<string, string> = {};
  for (const loc of availableLocales) {
    languages[loc] = `${BASE_URL}${localizePath(normalizedClean, loc)}`;
  }
  const xDefaultLocale: SupportedLocale = availableLocales.includes('en') ? 'en' : 'ko';
  languages['x-default'] = `${BASE_URL}${localizePath(normalizedClean, xDefaultLocale)}`;
  return { languages };
}
