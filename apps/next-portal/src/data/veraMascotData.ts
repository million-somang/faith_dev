import type { MascotCharacter } from '@/types/homepage.types';

export interface VeraMascotProfile {
    id: MascotCharacter;
    name: string;
    genderLabel: string;
    title: string;
    description: string;
    imageUrl: string;
    badgeClass: string;
    activeCardClass: string;
    ringClass: string;
}

export interface MascotQuickLink {
    id: string;
    label: string;
    href: string;
    iconClass: string;
    chipClass: string;
}

export const VERA_MASCOTS: Record<MascotCharacter, VeraMascotProfile> = {
    female: {
        id: 'female',
        name: '베라',
        genderLabel: '여자',
        title: 'VERA 스마트 어시스턴트',
        description: '밝고 친근하게 포털과 아지트를 안내하는 여자 마스코트',
        imageUrl: '/images/mascot/vera-female.png',
        badgeClass: 'bg-indigo-100 text-indigo-700',
        activeCardClass: 'border-indigo-500 bg-indigo-50/90 shadow-sm',
        ringClass: 'border-indigo-300 hover:border-indigo-500',
    },
    male: {
        id: 'male',
        name: '베로',
        genderLabel: '남자',
        title: 'VERA 스마트 어시스턴트',
        description: '활기차고 든든하게 생활·금융·게임을 돕는 남자 마스코트',
        imageUrl: '/images/mascot/vera-male.png',
        badgeClass: 'bg-blue-100 text-blue-700',
        activeCardClass: 'border-blue-500 bg-blue-50/90 shadow-sm',
        ringClass: 'border-blue-300 hover:border-blue-500',
    },
};

export const MASCOT_CHARACTER_LIST: VeraMascotProfile[] = [
    VERA_MASCOTS.female,
    VERA_MASCOTS.male,
];

export const MASCOT_QUICK_LINKS: MascotQuickLink[] = [
    {
        id: 'home',
        label: '홈',
        href: '/',
        iconClass: 'fas fa-home',
        chipClass: 'bg-blue-50 text-blue-700 hover:bg-blue-100 border-blue-200/70',
    },
    {
        id: 'mypage',
        label: '내 아지트',
        href: '/mypage',
        iconClass: 'fas fa-house-user',
        chipClass: 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border-indigo-200/70',
    },
    {
        id: 'lifestyle',
        label: '생활도구',
        href: '/lifestyle',
        iconClass: 'fas fa-screwdriver-wrench',
        chipClass: 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border-emerald-200/70',
    },
    {
        id: 'game',
        label: '게임',
        href: '/game',
        iconClass: 'fas fa-gamepad',
        chipClass: 'bg-violet-50 text-violet-700 hover:bg-violet-100 border-violet-200/70',
    },
];

export function getMascotGreeting(
    pathname: string,
    character: MascotCharacter,
    hour: number
): string {
    const isFemale = character === 'female';
    const timeGreeting =
        hour >= 5 && hour < 12
            ? '상쾌한 아침이에요!'
            : hour >= 12 && hour < 18
              ? '활기찬 오후 보내세요!'
              : hour >= 18 && hour < 22
                ? '포근한 저녁 시간이에요.'
                : '늦은 밤에도 함께할게요!';

    if (pathname.startsWith('/mypage') || pathname.startsWith('/minihome')) {
        return isFemale
            ? `${timeGreeting} 오늘도 아지트 텃밭과 주방을 돌봐볼까요?`
            : `${timeGreeting} 용병 캠프와 원정 준비도 함께 챙겨드릴게요!`;
    }
    if (pathname.startsWith('/lifestyle') || pathname.startsWith('/tools')) {
        return isFemale
            ? `${timeGreeting} 필요한 생활 계산기와 변환 도구를 골라보세요.`
            : `${timeGreeting} 자주 쓰는 스마트 도구로 빠르게 계산해 보세요!`;
    }
    if (pathname.startsWith('/finance')) {
        return isFemale
            ? `${timeGreeting} 환율과 금융 계산을 깔끔하게 도와드릴게요.`
            : `${timeGreeting} 오늘의 시세와 배당·금융 도구를 확인해 보세요!`;
    }
    if (pathname.startsWith('/game')) {
        return isFemale
            ? `${timeGreeting} 가벼운 웹 미니게임 한 판으로 기분 전환 어때요?`
            : `${timeGreeting} 새로운 최고 기록 도전을 응원할게요!`;
    }
    if (pathname.startsWith('/guides')) {
        return isFemale
            ? `${timeGreeting} 유용한 지식 가이드에서 핵심 정보를 찾아보세요.`
            : `${timeGreeting} 알짜 정보가 담긴 가이드를 천천히 둘러보세요!`;
    }

    return isFemale
        ? `${timeGreeting} 오늘도 VERA와 함께 즐거운 하루 되세요!`
        : `${timeGreeting} VERA 포털에서 필요한 메뉴로 바로 안내해 드릴게요!`;
}
