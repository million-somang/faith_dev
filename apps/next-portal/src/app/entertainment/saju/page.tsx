'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useAppLauncher } from '@/hooks/useAppLauncher';
import EntertainmentSubMenu from '@/components/entertainment/EntertainmentSubMenu';
import { SoftLockModal } from '@/components/common/SoftLockModal';
import CelestialAstrolabeHero from '@/components/saju/CelestialAstrolabeHero';

interface IconProps {
    className?: string;
}

const CompassIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
        <circle cx="12" cy="12" r="10" />
        <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
    </svg>
);

const TrendingUpIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
        <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
        <polyline points="16 7 22 7 22 13" />
    </svg>
);

const HeartHandshakeIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
        <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
        <path d="M12 5 9.04 7.96a2.17 2.17 0 0 0 0 3.08c.82.82 2.13.85 3 .07l2.07-1.9a2.82 2.82 0 0 1 3.79 0l2.96 2.66" />
    </svg>
);

const ClockIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
    </svg>
);

const SparklesIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
        <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
        <path d="M5 17v3" />
        <path d="M3.5 18.5h3" />
    </svg>
);

const BookmarkIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
        <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
    </svg>
);

const ChevronDownIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
        <path d="m6 9 6 6 6-6" />
    </svg>
);

const ANALYSIS_PILLARS = [
    {
        badge: '사주 원국',
        badgeClass: 'text-[#1E6B52] bg-[#1E6B52]/10 border-[#1E6B52]/20',
        topBarClass: 'bg-[#1E6B52]',
        hanja: '四柱八字',
        title: '정통 만세력과 5대 오행 균형',
        icon: CompassIcon,
        iconColor: 'text-[#1E6B52]',
        description:
            '년·월·일·시의 8글자 천간지지와 십신, 지장간을 3D 원국 카드로 펼쳐 보여드립니다. 5각 오행 레이더 차트를 통해 나에게 넘치거나 부족한 기운(용신)을 한눈에 점검할 수 있습니다.',
    },
    {
        badge: '진로 · 재물',
        badgeClass: 'text-[#9E6B1E] bg-[#B5832F]/12 border-[#B5832F]/25',
        topBarClass: 'bg-[#B5832F]',
        hanja: '事業·財運',
        title: '비즈니스 기질과 투자 성향',
        icon: TrendingUpIcon,
        iconColor: 'text-[#B5832F]',
        hasFinanceLink: true,
        description:
            '창의적이고 자율적인 사업가형 기질인지, 안정적인 리더십의 전문직형 기질인지 명리 지표로 짚어봅니다. 내 오행에 어울리는 산업 분야와 금융 포털 연계 지표를 확인하실 수 있습니다.',
    },
    {
        badge: '인연 · 화합',
        badgeClass: 'text-[#B53D26] bg-[#C84B31]/10 border-[#C84B31]/20',
        topBarClass: 'bg-[#C84B31]',
        hanja: '宮合·相生',
        title: '2인 정밀 사주 궁합과 매력 신살',
        icon: HeartHandshakeIcon,
        iconColor: 'text-[#C84B31]',
        description:
            '상대방과의 사주 오행 상호 보완도(%)와 일간의 화합을 분석하여 정갈한 관계 조언을 드립니다. 내가 가진 도화살, 홍염살, 화개살 등 매력 신살의 긍정적 발현법도 함께 살펴봅니다.',
    },
    {
        badge: '일상 · 시진',
        badgeClass: 'text-[#1D4E89] bg-[#1D4E89]/10 border-[#1D4E89]/20',
        topBarClass: 'bg-[#1D4E89]',
        hanja: '時辰·運勢',
        title: '12시진 시간대별 흐름과 생활 조언',
        icon: ClockIcon,
        iconColor: 'text-[#1D4E89]',
        description:
            '하루를 12시진(자시~해시)으로 나누어 에너지가 최고조에 달하는 집중 시간대를 파형 그래프로 보여드립니다. 오늘의 행운 색상, 방향, 메뉴 추천을 매일 새롭게 확인해 보세요.',
    },
] as const;

const PILLAR_GUIDES = [
    {
        name: '년주 (年柱) · 근(根)',
        period: '0세 ~ 19세 · 초년운',
        desc: '가문의 내력과 성장기의 토대를 의미하며, 타고난 기질의 뿌리를 상징합니다.',
        accent: 'border-[#E6E2D8] bg-[#FAF8F4]',
        titleColor: 'text-slate-900',
    },
    {
        name: '월주 (月柱) · 묘(苗)',
        period: '20세 ~ 39세 · 청년운',
        desc: '부모 형제와의 관계 및 사회적 활동, 직업적 재능과 커리어의 핵심을 나타냅니다.',
        accent: 'border-[#E6E2D8] bg-[#FAF8F4]',
        titleColor: 'text-slate-900',
    },
    {
        name: '일주 (日柱) · 화(花)',
        period: '40세 ~ 59세 · 나 자신',
        desc: '나 자신의 본질적인 자아와 배우자운을 뜻하며, 사주 해석의 가장 중요한 기준이 됩니다.',
        accent: 'border-[#C9A24D]/60 bg-[#FBF6EA]',
        titleColor: 'text-[#7B5A16]',
        highlight: true,
    },
    {
        name: '시주 (時柱) · 실(實)',
        period: '60세 이후 · 말년운',
        desc: '자녀와의 인연, 내면의 깊은 이상, 그리고 인생 후반부의 결실과 평온을 상징합니다.',
        accent: 'border-[#E6E2D8] bg-[#FAF8F4]',
        titleColor: 'text-slate-900',
    },
] as const;

const ELEMENT_GUIDES = [
    {
        hanja: '木',
        name: '목 · 푸른 나무',
        hex: '#1E6B52',
        bg: 'bg-[#F2F8F5]',
        border: 'border-[#1E6B52]/25',
        desc: '성장과 추진력, 인자함을 상징합니다. 시작하는 힘이 강하며 기획과 교육 분야에 어울립니다.',
    },
    {
        hanja: '火',
        name: '화 · 붉은 불꽃',
        hex: '#C84B31',
        bg: 'bg-[#FDF4F2]',
        border: 'border-[#C84B31]/25',
        desc: '열정과 확산, 예의와 표현력을 뜻합니다. 밝고 활달하며 IT, 미디어, 예술 분야에 유리합니다.',
    },
    {
        hanja: '土',
        name: '토 · 기름진 흙',
        hex: '#B5832F',
        bg: 'bg-[#FBF7EE]',
        border: 'border-[#B5832F]/25',
        desc: '신용과 포용력, 중심을 잡는 힘입니다. 다른 오행을 조율하며 부동산, 플랫폼, 중개에 능합니다.',
    },
    {
        hanja: '金',
        name: '금 · 단단한 쇠',
        hex: '#5B6B7C',
        bg: 'bg-[#F4F6F8]',
        border: 'border-[#5B6B7C]/25',
        desc: '결단력과 절제, 의리를 나타냅니다. 맺고 끊음이 분명하며 금융, 법률, 정밀 기술에 강합니다.',
    },
    {
        hanja: '水',
        name: '수 · 깊은 물',
        hex: '#1D4E89',
        bg: 'bg-[#F2F6FC]',
        border: 'border-[#1D4E89]/25',
        desc: '지혜와 유연함, 통찰력을 의미합니다. 환경에 맞추어 흐르며 유통, 데이터, 무역에 적합합니다.',
    },
] as const;

export default function SajuInfoPage() {
    const { user } = useAuth();
    const { launchApp } = useAppLauncher();
    const router = useRouter();
    const [activeTab, setActiveTab] = useState<'pillars' | 'elements' | 'faq'>('pillars');
    const [openFaqIndex, setOpenFaqIndex] = useState<number>(0);
    const [showSoftLock, setShowSoftLock] = useState(false);

    const handleStartSaju = () => {
        launchApp('/app/saju/', 'app-saju');
    };

    const handleNudgeClick = () => {
        if (!user) {
            setShowSoftLock(true);
        } else {
            router.push('/mypage');
        }
    };

    const handleShare = () => {
        const shareUrl =
            typeof window !== 'undefined'
                ? window.location.href
                : 'https://veranex.app/entertainment/saju';
        if (typeof navigator !== 'undefined' && navigator.share) {
            navigator
                .share({
                    title: '베라 만세력 & 사주 풀이 - 내 사주와 오행의 조화',
                    url: shareUrl,
                })
                .catch((err) => console.error(err));
        } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
            navigator.clipboard
                .writeText(shareUrl)
                .then(() => alert('사주 서비스 주소가 복사되었습니다.'))
                .catch(() => alert('주소창의 URL을 복사해 주세요.'));
        }
    };

    const faqItems = [
        {
            q: '태어난 시간을 정확히 모르면 어떻게 하나요?',
            a: '태어난 시간을 모르실 경우 "시간 모름"을 선택하시면 됩니다. 사주에서 가장 중요한 일주(나 자신)와 년주, 월주의 6글자를 정밀 분석하여 신뢰도 높은 오행 분포와 성향 풀이를 제공합니다.',
        },
        {
            q: '오행(목·화·토·금·수) 밸런스는 어떤 의미를 갖나요?',
            a: '사람은 저마다 타고난 기운의 비율이 다릅니다. 어떤 오행이 많고 부족한지 파악하면, 나에게 부족한 기운을 채워주는 색상, 식습관, 공간, 직업 환경을 선택하여 삶의 균형을 맞추는 데 큰 도움이 됩니다.',
        },
        {
            q: '2인 사주 궁합은 어떤 방식으로 풀이되나요?',
            a: '단순히 띠로만 비교하는 방식에서 벗어나, 두 사람의 오행 상호 보완도, 일간(日干)의 합과 충, 그리고 성향 차이를 입체적으로 분석하여 서로를 더 깊이 이해할 수 있는 실질적인 관계 조언을 드립니다.',
        },
        {
            q: '입력한 생년월일 정보가 서버에 저장되나요?',
            a: '아닙니다. 입력하신 모든 정보는 이용자의 브라우저 내에서 1회성으로 연산된 후 즉시 소멸되며, 데이터베이스에 저장되지 않아 안심하고 이용하실 수 있습니다.',
        },
        {
            q: '사주에서 나오는 재물운과 직업운은 어떻게 활용하나요?',
            a: '타고난 사주 원국의 식상(표현·창의), 재성(결과·자산), 관성(조직·명예), 인성(지혜·학습) 구조를 토대로 본인에게 잘 맞는 비즈니스 스타일과 투자 성향을 점검해보는 객관적인 지표로 활용하실 수 있습니다.',
        },
    ];

    const jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: faqItems.map((item) => ({
            '@type': 'Question',
            name: item.q,
            acceptedAnswer: {
                '@type': 'Answer',
                text: item.a,
            },
        })),
    };

    return (
        <div className="flex flex-col min-h-screen bg-[#F8F7F4] text-slate-800 font-sans antialiased">
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
            />
            <EntertainmentSubMenu />

            <main className="flex-1 max-w-6xl mx-auto px-3 sm:px-4 py-8 sm:py-12 w-full space-y-12 sm:space-y-14">
                {/* 1. 천문 혼천의(渾天儀) 히어로 */}
                <CelestialAstrolabeHero
                    onStartSaju={handleStartSaju}
                    onNudgeClick={handleNudgeClick}
                    onShare={handleShare}
                />

                {/* 2. 네 가지 깊이 있는 풀이 영역 (Aceternity Bento Grid) */}
                <section className="space-y-6">
                    <div className="border-b border-[#E6E2D8] pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                        <div>
                            <span className="text-[11px] font-bold text-[#9E7B2F] tracking-widest uppercase">
                                Analysis Pillars
                            </span>
                            <h2 className="font-[var(--font-gowun-batang)] text-2xl sm:text-[28px] font-bold text-[#0E1629] mt-1">
                                베라 사주가 전하는 네 가지 풀이
                            </h2>
                        </div>
                        <p className="text-xs text-slate-500">
                            객관적이고 실용적인 명리학 데이터를 통해 일상을 조망합니다.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        {ANALYSIS_PILLARS.map((pillar) => {
                            const IconComponent = pillar.icon;
                            return (
                                <article
                                    key={pillar.hanja}
                                    className="group relative overflow-hidden bg-white rounded-2xl border border-[#E6E2D8] p-6 sm:p-7 shadow-[0_6px_24px_-12px_rgba(14,22,41,0.12)] hover:border-[#C9A24D]/60 hover:-translate-y-0.5 transition-all duration-200 space-y-3.5"
                                >
                                    <div
                                        className={`absolute inset-x-0 top-0 h-1 ${pillar.topBarClass} opacity-85`}
                                    />
                                    <div className="flex items-center justify-between pt-1">
                                        <span
                                            className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-lg border ${pillar.badgeClass}`}
                                        >
                                            <IconComponent className={`w-3.5 h-3.5 ${pillar.iconColor}`} />
                                            <span>{pillar.badge}</span>
                                        </span>
                                        <span className="font-[var(--font-gowun-batang)] text-sm text-slate-400 tracking-wider">
                                            {pillar.hanja}
                                        </span>
                                    </div>
                                    <h3 className="text-lg font-bold text-[#0E1629] tracking-tight">
                                        {pillar.title}
                                    </h3>
                                    <p className="text-slate-600 text-xs sm:text-sm leading-relaxed">
                                        {pillar.description}
                                        {'hasFinanceLink' in pillar && pillar.hasFinanceLink && (
                                            <>
                                                {' '}
                                                (
                                                <Link
                                                    href="/finance"
                                                    className="text-[#0E1629] underline decoration-[#C9A24D] underline-offset-4 font-semibold hover:text-[#9E7B2F]"
                                                >
                                                    금융 포털 /finance 바로가기
                                                </Link>
                                                )
                                            </>
                                        )}
                                    </p>
                                </article>
                            );
                        })}
                    </div>
                </section>

                {/* 3. 회원 맞춤 락인 넛지 배너 (히어로와 톤 통일된 딥 네이비 + 금박) */}
                <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#0E1629] via-[#17233E] to-[#0E1629] text-white p-7 sm:p-10 border border-[#C9A24D]/30 shadow-lg">
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -right-12 -top-12 h-64 w-64 rounded-full bg-[#C9A24D]/15 blur-3xl"
                    />
                    <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
                        <div className="space-y-2.5 text-center md:text-left">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#C9A24D]/15 text-[#F5E6BE] border border-[#C9A24D]/35">
                                <SparklesIcon className="w-3.5 h-3.5 text-[#E5C77B]" />
                                회원 전용 스마트 락인 혜택
                            </span>
                            <h2 className="font-[var(--font-gowun-batang)] text-2xl sm:text-3xl font-bold tracking-tight text-[#FCFBF7]">
                                내 사주 정보 저장하고 매일 아침 맞춤 운세 받기
                            </h2>
                            <p className="text-slate-300 text-xs sm:text-sm max-w-xl leading-relaxed">
                                매번 생년월일을 다시 입력할 필요 없이 사주 원국을 안전하게 보관하고,
                                매일 아침 오늘의 행운 컬러와 시진 흐름을 마이페이지에서 한눈에 확인하세요.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={handleNudgeClick}
                            className="px-7 py-3.5 bg-gradient-to-r from-[#D4AF5A] to-[#C9A24D] hover:brightness-110 text-[#0B1221] font-extrabold rounded-2xl shadow-[0_10px_25px_-8px_rgba(201,162,77,0.5)] transition-all text-sm shrink-0 flex items-center gap-2 cursor-pointer active:scale-95"
                        >
                            <BookmarkIcon className="w-4 h-4" />
                            <span>
                                {user ? '마이페이지 사주 관리 가기' : '1초 만에 사주 정보 저장하기'}
                            </span>
                        </button>
                    </div>
                </section>

                {/* 4. 명리학 이야기 & 기초 상식 (에디토리얼 3탭) */}
                <section className="bg-white rounded-3xl border border-[#E6E2D8] p-6 sm:p-10 shadow-sm space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EFECE4] pb-5">
                        <div>
                            <h2 className="font-[var(--font-gowun-batang)] text-xl sm:text-2xl font-bold text-[#0E1629]">
                                명리학으로 읽는 삶의 원리
                            </h2>
                            <p className="text-xs text-slate-500 mt-1">
                                사주를 이해하는 데 유용한 기초 지식과 자주 묻는 질문들입니다.
                            </p>
                        </div>

                        <div className="inline-flex p-1 bg-[#F4F1EA] border border-[#E6E2D8] rounded-xl gap-1 self-start sm:self-auto">
                            <button
                                type="button"
                                onClick={() => setActiveTab('pillars')}
                                className={`px-3.5 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                                    activeTab === 'pillars'
                                        ? 'bg-[#0E1629] text-[#F5E6BE] shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                사주 4대 기둥
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveTab('elements')}
                                className={`px-3.5 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                                    activeTab === 'elements'
                                        ? 'bg-[#0E1629] text-[#F5E6BE] shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                오행의 특성
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveTab('faq')}
                                className={`px-3.5 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                                    activeTab === 'faq'
                                        ? 'bg-[#0E1629] text-[#F5E6BE] shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                자주 묻는 질문
                            </button>
                        </div>
                    </div>

                    {/* 탭 1: 사주 4대 기둥 */}
                    {activeTab === 'pillars' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                            {PILLAR_GUIDES.map((item) => (
                                <div
                                    key={item.name}
                                    className={`p-5 rounded-2xl border space-y-2 transition-colors ${item.accent}`}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className={`font-bold text-sm ${item.titleColor}`}>
                                            {item.name}
                                        </span>
                                        {'highlight' in item && item.highlight && (
                                            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-[#C9A24D]/20 text-[#7B5A16] border border-[#C9A24D]/40">
                                                핵심
                                            </span>
                                        )}
                                    </div>
                                    <span className="text-slate-500 text-[11px] font-medium block">
                                        {item.period}
                                    </span>
                                    <p className="text-slate-600 leading-relaxed pt-1">{item.desc}</p>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* 탭 2: 오행의 특성 */}
                    {activeTab === 'elements' && (
                        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3.5 text-xs">
                            {ELEMENT_GUIDES.map((el) => (
                                <div
                                    key={el.hanja}
                                    className={`p-4 rounded-2xl border ${el.bg} ${el.border} space-y-2`}
                                >
                                    <div className="flex items-center gap-2">
                                        <span
                                            className="w-7 h-7 rounded-lg text-white font-[var(--font-gowun-batang)] font-bold text-sm flex items-center justify-center shrink-0"
                                            style={{ backgroundColor: el.hex }}
                                        >
                                            {el.hanja}
                                        </span>
                                        <span
                                            className="font-bold text-sm"
                                            style={{ color: el.hex }}
                                        >
                                            {el.name}
                                        </span>
                                    </div>
                                    <p className="text-slate-700 leading-relaxed">{el.desc}</p>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* 탭 3: FAQ 아코디언 */}
                    {activeTab === 'faq' && (
                        <div className="space-y-3 text-xs">
                            {faqItems.map((item, idx) => {
                                const isOpen = openFaqIndex === idx;
                                return (
                                    <div
                                        key={item.q}
                                        className={`rounded-2xl border transition-colors ${
                                            isOpen
                                                ? 'bg-[#FAF8F4] border-[#C9A24D]/50'
                                                : 'bg-white border-[#E6E2D8] hover:border-slate-300'
                                        }`}
                                    >
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setOpenFaqIndex(isOpen ? -1 : idx)
                                            }
                                            className="w-full p-4 flex items-center justify-between gap-3 text-left cursor-pointer"
                                        >
                                            <strong className="text-[#0E1629] text-sm font-bold">
                                                Q. {item.q}
                                            </strong>
                                            <ChevronDownIcon
                                                className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-200 ${
                                                    isOpen ? 'rotate-180 text-[#9E7B2F]' : ''
                                                }`}
                                            />
                                        </button>
                                        {isOpen && (
                                            <p className="px-4 pb-4 text-slate-600 leading-relaxed">
                                                {item.a}
                                            </p>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </section>

                {/* 5. 하단 정갈한 콜투액션 카드 */}
                <section className="rounded-3xl bg-[#F2EFE8] border border-[#E2DDD1] p-7 sm:p-10 flex flex-col sm:flex-row items-center justify-between gap-5">
                    <div className="space-y-1.5 text-center sm:text-left">
                        <h2 className="font-[var(--font-gowun-batang)] text-xl sm:text-2xl font-bold text-[#0E1629]">
                            지금 바로 나의 사주팔자와 오행 균형을 펼쳐보세요
                        </h2>
                        <p className="text-slate-600 text-xs sm:text-sm">
                            별도 회원가입이나 개인정보 저장 없이 무료로 4주 8자와 오늘의 운세를 확인할 수 있습니다.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={handleStartSaju}
                        className="px-7 py-3.5 bg-[#0E1629] hover:bg-[#17233E] text-[#F5E6BE] font-bold text-sm rounded-xl border border-[#C9A24D]/40 shadow-sm transition-all shrink-0 cursor-pointer active:scale-95"
                    >
                        사주 분석 창 열기
                    </button>
                </section>
            </main>

            {/* 소프트 락인 모달 */}
            <SoftLockModal
                isOpen={showSoftLock}
                onClose={() => setShowSoftLock(false)}
                type="saju"
            />
        </div>
    );
}
