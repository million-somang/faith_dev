// 홈페이지 개인화 설정 공유 타입 정의
// 프론트엔드와 백엔드에서 동일하게 사용

export type MainInterest = 'news' | 'games' | 'utility' | 'finance';
export type AgeGroup = 'young' | 'middle' | 'senior';
export type ColorScheme = 'green' | 'blue' | 'purple' | 'orange' | 'dark';
export type LayoutStyle = 'portal' | 'minimal' | 'card';
export type NewsCategory = 'politics' | 'economy' | 'sports' | 'tech' | 'entertainment' | 'society';
export type GameType = 'sudoku' | '2048' | 'minesweeper' | 'freecell';
export type MascotCharacter = 'female' | 'male';

export interface MascotConfig {
    character: MascotCharacter;
    visible: boolean;
}

export interface QuickMenuItem {
    id: string;
    label: string;
    icon: string;
    href: string;
    color: string;
    bg: string;
}

export interface HomepagePreferences {
    mainInterest: MainInterest;
    newsCategories: NewsCategory[];
    showStockWidget: boolean;
    showWeatherWidget: boolean;
    showTrendWidget: boolean;
    favoriteGames: GameType[];
    ageGroup: AgeGroup;
}

export interface HomepageTheme {
    colorScheme: ColorScheme;
    layout: LayoutStyle;
    greeting: string;
}

export interface MobileTabItem {
    id: string;
    label: string;
    icon: string;
    path: string;
    color?: string;   // 아이콘 색상 (하단 탭바에서 사용)
}

export interface HomepageConfig {
    quickMenuItems: string[];     // 선택된 퀵메뉴 id 목록
    quickMenuOrder: string[];     // 드래그로 정렬된 순서
    mobileTabs: string[];         // 모바일 하단 탭 구성/순서 (id 목록, 최대 3개 + 전체메뉴 고정)
    preferences: HomepagePreferences;
    theme: HomepageTheme;
    mascot?: MascotConfig;        // 베라 마스코트 설정
    isConfigured: boolean;        // 설정 완료 여부
}

export const MAX_MOBILE_TABS = 5;

export const DEFAULT_HOMEPAGE_CONFIG: HomepageConfig = {
    quickMenuItems: ['apps', 'guides', 'utility', 'game', 'finance', 'saju'],
    quickMenuOrder: ['apps', 'utility', 'finance', 'game', 'saju', 'guides'],
    mobileTabs: ['home', 'apps', 'lifestyle', 'finance', 'guides'],
    preferences: {
        mainInterest: 'utility',
        newsCategories: ['politics', 'economy'],
        showStockWidget: false,
        showWeatherWidget: true,
        showTrendWidget: false,
        favoriteGames: ['sudoku', '2048', 'minesweeper'],
        ageGroup: 'middle',
    },
    theme: {
        colorScheme: 'blue',
        layout: 'portal',
        greeting: '',
    },
    mascot: {
        character: 'female',
        visible: true,
    },
    isConfigured: false,
};

export const ALL_QUICK_MENU_ITEMS: QuickMenuItem[] = [
    { id: 'apps', label: '유용한 앱', icon: 'fa-bell', href: '/apps', color: 'text-indigo-600', bg: 'bg-indigo-50' },
    { id: 'guides', label: '지식 가이드', icon: 'fa-book-open-reader', href: '/guides', color: 'text-teal-600', bg: 'bg-teal-50' },
    { id: 'utility', label: '생활도구', icon: 'fa-tools', href: '/lifestyle', color: 'text-green-600', bg: 'bg-green-50' },
    { id: 'finance', label: '금융도구', icon: 'fa-won-sign', href: '/finance/util', color: 'text-orange-600', bg: 'bg-orange-50' },
    { id: 'game', label: '게임', icon: 'fa-gamepad', href: '/game', color: 'text-purple-600', bg: 'bg-purple-50' },
    { id: 'saju', label: '사주', icon: 'fa-yin-yang', href: '/entertainment/saju', color: 'text-rose-600', bg: 'bg-rose-50' },
];

// 모바일 하단 탭 전체 목록 (PortalNavbar와 1:1 완전 동기화)
export const ALL_MOBILE_TAB_ITEMS: MobileTabItem[] = [
    { id: 'home', label: '홈', icon: 'fas fa-home', path: '/', color: '#2563eb' },
    { id: 'mypage', label: '마이페이지', icon: 'fas fa-user', path: '/mypage', color: '#6366f1' },
    { id: 'apps', label: '유용한 앱', icon: 'fas fa-bell', path: '/apps', color: '#4f46e5' },
    { id: 'lifestyle', label: '생활도구', icon: 'fas fa-screwdriver-wrench', path: '/lifestyle', color: '#16a34a' },
    { id: 'finance', label: '금융도구', icon: 'fas fa-won-sign', path: '/finance/util', color: '#f97316' },
    { id: 'game', label: '게임', icon: 'fas fa-gamepad', path: '/game', color: '#a855f7' },
    { id: 'saju', label: '사주', icon: 'fas fa-yin-yang', path: '/entertainment/saju', color: '#e11d48' },
    { id: 'guides', label: '지식 가이드', icon: 'fas fa-book-open-reader', path: '/guides', color: '#0d9488' },
];

// API 응답 타입
export interface HomepageConfigResponse {
    success: boolean;
    config: HomepageConfig;
}

export interface HomepageConfigSaveResponse {
    success: boolean;
    message?: string;
}
