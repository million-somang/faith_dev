import { LauncherCatalogItem, LauncherIconColorId } from '@/types/app-launcher.types';
import { getUtilityVisualMeta } from '@/utils/utilityAssets';

export interface RawApiMiniApp {
    id: number;
    name: string;
    slug: string;
    icon_url?: string;
    description?: string;
    app_url: string;
    category?: string;
    status?: string;
}

const MINIAPP_COLOR_BY_CATEGORY: Record<string, LauncherIconColorId> = {
    calc: 'indigo',
    finance: 'emerald',
    text: 'violet',
    dev: 'slate',
};

export const PORTAL_MENU_CATALOG: LauncherCatalogItem[] = [
    {
        catalogKey: 'miniapp:alarm',
        source: 'miniapp',
        name: '베라 알람',
        description: '업무·집중·낮잠·기상 올인원 웹 알람 · 타이머 · 뽀모도로 · 탁상시계',
        categoryLabel: '유용한 앱',
        url: '/app/alarm/?v=20261219',
        slug: 'alarm',
        iconType: 'fa',
        iconValue: 'fas fa-bell',
        iconColor: 'violet',
    },
    {
        catalogKey: 'portal:apps',
        source: 'portal',
        name: '유용한 앱',
        description: '무설치·무가입 즉시 실행 웹앱 허브 (베라 알람 등)',
        categoryLabel: '포털 메뉴',
        url: '/apps',
        iconType: 'fa',
        iconValue: 'fas fa-shapes',
        iconColor: 'indigo',
    },
    {
        catalogKey: 'portal:lifestyle',
        source: 'portal',
        name: '생활도구 모음',
        description: '계산기·변환기·OCR·QR 등 전체 유틸리티',
        categoryLabel: '포털 메뉴',
        url: '/lifestyle',
        iconType: 'fa',
        iconValue: 'fas fa-screwdriver-wrench',
        iconColor: 'indigo',
    },
    {
        catalogKey: 'portal:finance-util',
        source: 'portal',
        name: '금융 계산기',
        description: '배당세·DSR·수익률·퇴직금 금융 계산기',
        categoryLabel: '포털 메뉴',
        url: '/finance/util',
        iconType: 'fa',
        iconValue: 'fas fa-coins',
        iconColor: 'amber',
    },
    {
        catalogKey: 'portal:game',
        source: 'portal',
        name: '게임 센터',
        description: '무설치 아케이드·보드·퍼즐 게임 아케이드',
        categoryLabel: '포털 메뉴',
        url: '/game',
        iconType: 'fa',
        iconValue: 'fas fa-gamepad',
        iconColor: 'violet',
    },
    {
        catalogKey: 'portal:saju',
        source: 'portal',
        name: '사주 · 운세',
        description: '정통 사주팔자·오행 밸런스·오늘의 운세',
        categoryLabel: '포털 메뉴',
        url: '/entertainment/saju',
        iconType: 'fa',
        iconValue: 'fas fa-yin-yang',
        iconColor: 'rose',
    },
    {
        catalogKey: 'portal:guides',
        source: 'portal',
        name: '지식 가이드',
        description: '생활·금융·IT 실전 활용 가이드 아카이브',
        categoryLabel: '포털 메뉴',
        url: '/guides',
        iconType: 'fa',
        iconValue: 'fas fa-book-open-reader',
        iconColor: 'teal',
    },
];

export const PORTAL_GAME_CATALOG: LauncherCatalogItem[] = [
    {
        catalogKey: 'game:steel-front',
        source: 'game',
        name: '베라 디펜스: 스틸 프론트',
        description: '6×8 전술 타워 디펜스 & 화선 링크 시너지 전선 방어',
        categoryLabel: '게임',
        url: '/game/steel-front',
        iconType: 'emoji',
        iconValue: '🛡️',
        iconColor: 'indigo',
    },
    {
        catalogKey: 'game:shuttle',
        source: 'game',
        name: '베라 셔틀',
        description: '자율주행 포드 컬러 매칭 배차 퍼즐 & 오늘의 출근길',
        categoryLabel: '게임',
        url: '/game/shuttle',
        iconType: 'emoji',
        iconValue: '🚐',
        iconColor: 'amber',
    },
    {
        catalogKey: 'game:submarine',
        source: 'game',
        name: '베라 서브마린',
        description: '깊은 바다를 누비는 아케이드 슈팅',
        categoryLabel: '게임',
        url: '/game/submarine',
        iconType: 'emoji',
        iconValue: '🎯',
        iconColor: 'indigo',
    },
    {
        catalogKey: 'game:billiards',
        source: 'game',
        name: '당구 클럽',
        description: '물리 엔진 기반 리얼 당구 대결',
        categoryLabel: '게임',
        url: '/game/billiards',
        iconType: 'emoji',
        iconValue: '🎱',
        iconColor: 'emerald',
    },
    {
        catalogKey: 'game:flight',
        source: 'game',
        name: '베라 플라이트',
        description: '하늘을 가르는 탄막 비행 슈팅',
        categoryLabel: '게임',
        url: '/game/flight',
        iconType: 'emoji',
        iconValue: '✈️',
        iconColor: 'sky',
    },
    {
        catalogKey: 'game:janggi',
        source: 'game',
        name: '베라장기',
        description: 'AI와 겨루는 정통 한국 장기',
        categoryLabel: '게임',
        url: '/game/janggi',
        iconType: 'emoji',
        iconValue: '♟️',
        iconColor: 'teal',
    },
    {
        catalogKey: 'game:baseball',
        source: 'game',
        name: '숫자야구',
        description: '두뇌 회전 스트라이크·볼 추리 게임',
        categoryLabel: '게임',
        url: '/game/baseball',
        iconType: 'emoji',
        iconValue: '⚾',
        iconColor: 'rose',
    },
    {
        catalogKey: 'game:omok',
        source: 'game',
        name: '베라오목',
        description: '긴장감 넘치는 흑백 5목 승부',
        categoryLabel: '게임',
        url: '/game/omok',
        iconType: 'emoji',
        iconValue: '⚫',
        iconColor: 'amber',
    },
    {
        catalogKey: 'game:vera-pop',
        source: 'game',
        name: '베라 팝',
        description: '상쾌한 콤보 매치 퍼즐 아케이드',
        categoryLabel: '게임',
        url: '/game/vera-pop',
        iconType: 'emoji',
        iconValue: '✨',
        iconColor: 'violet',
    },
    {
        catalogKey: 'game:freecell',
        source: 'game',
        name: '프리셀',
        description: '클래식 전략 카드 솔리테어',
        categoryLabel: '게임',
        url: '/game/freecell',
        iconType: 'emoji',
        iconValue: '🃏',
        iconColor: 'emerald',
    },
    {
        catalogKey: 'game:sudoku',
        source: 'game',
        name: '스도쿠',
        description: '단계별 두뇌 트레이닝 숫자 퍼즐',
        categoryLabel: '게임',
        url: '/game/sudoku',
        iconType: 'emoji',
        iconValue: '🔢',
        iconColor: 'violet',
    },
    {
        catalogKey: 'game:2048',
        source: 'game',
        name: '2048',
        description: '타일을 합쳐 2048을 완성하는 숫자 퍼즐',
        categoryLabel: '게임',
        url: '/game/2048',
        iconType: 'emoji',
        iconValue: '🧩',
        iconColor: 'amber',
    },
    {
        catalogKey: 'game:minesweeper',
        source: 'game',
        name: '지뢰찾기',
        description: '논리 추리로 지뢰를 피하는 클래식 게임',
        categoryLabel: '게임',
        url: '/game/minesweeper',
        iconType: 'emoji',
        iconValue: '💣',
        iconColor: 'rose',
    },
];

export function mapMiniAppsToCatalog(rawApps: RawApiMiniApp[]): LauncherCatalogItem[] {
    return rawApps
        .filter((app) => app && app.category !== 'game' && (!app.status || app.status === 'active'))
        .map((app) => {
            const visual = getUtilityVisualMeta(app.slug, app.description);
            const isPopupMiniApp = typeof app.app_url === 'string' && app.app_url.startsWith('/app/');
            const iconColor = MINIAPP_COLOR_BY_CATEGORY[app.category || ''] || 'indigo';

            return {
                catalogKey: `miniapp:${app.slug}`,
                source: isPopupMiniApp ? 'miniapp' : 'portal',
                name: app.name,
                description: visual.shortDesc || app.description || '무설치 웹 생활 도구',
                categoryLabel: visual.categoryLabel || '생활도구',
                url: app.app_url,
                slug: app.slug,
                miniAppId: app.id,
                iconType: 'image',
                iconValue: visual.image,
                iconColor,
            };
        });
}
