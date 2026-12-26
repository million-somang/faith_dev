'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useAppLauncher } from '@/hooks/useAppLauncher';

const ALL_GENRES = [
    {
        id: 'mini',
        label: '미니게임',
        subLabel: '무설치 13종 아케이드 · 보드 · 퍼즐',
        badge: '13 GAMES',
        badgeClass: 'bg-violet-100 text-violet-700 border-violet-200',
        icon: 'fas fa-bolt',
        image: '/images/game/icon_genre_mini.png',
        visualBg: 'from-violet-50 via-indigo-50/80 to-purple-50',
        activeRing: 'border-violet-600 ring-2 ring-violet-500/20 bg-white shadow-md',
    },
    {
        id: 'online',
        label: '온라인게임',
        subLabel: '실시간 1:1 매칭 대국 · 온라인 RPG',
        badge: 'LIVE PvP',
        badgeClass: 'bg-sky-100 text-sky-700 border-sky-200',
        icon: 'fas fa-globe',
        image: '/images/game/icon_genre_online.png',
        visualBg: 'from-sky-50 via-blue-50/80 to-indigo-50',
        activeRing: 'border-blue-600 ring-2 ring-blue-500/20 bg-white shadow-md',
    },
    {
        id: 'emulator',
        label: '에뮬레이터',
        subLabel: '추억의 8비트 · 16비트 레트로 콘솔',
        badge: 'RETRO ROM',
        badgeClass: 'bg-fuchsia-100 text-fuchsia-700 border-fuchsia-200',
        icon: 'fas fa-gamepad',
        image: '/images/game/icon_genre_emulator.png',
        visualBg: 'from-fuchsia-50 via-purple-50/80 to-indigo-50',
        activeRing: 'border-purple-600 ring-2 ring-purple-500/20 bg-white shadow-md',
    },
];

const QUICK_HERO_GAMES = [
    { label: '🛡️ 베라 디펜스', href: '/game/steel-front' },
    { label: '🚐 베라 셔틀', href: '/game/shuttle' },
    { label: '🎯 베라 서브마린', href: '/game/submarine' },
    { label: '🎱 당구 클럽', href: '/game/billiards' },
    { label: '✈️ 베라 플라이트', href: '/game/flight' },
    { label: '♟️ 베라장기', href: '/game/janggi' },
    { label: '⚾ 숫자야구', href: '/game/baseball' },
    { label: '⚫ 베라오목', href: '/game/omok' },
    { label: '✨ 베라 팝', href: '/game/vera-pop' },
];

interface GameCardBannerProps {
    src: string;
    alt: string;
    eager?: boolean;
}

function GameCardBanner({ src, alt, eager = false }: GameCardBannerProps) {
    return (
        <div className="relative z-0 h-40 sm:h-44 w-full overflow-hidden bg-slate-100">
            <img
                src={src}
                alt={alt}
                width={960}
                height={540}
                loading={eager ? 'eager' : 'lazy'}
                decoding="async"
                className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
            />
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-slate-950/25 via-slate-950/5 to-transparent"
            />
        </div>
    );
}

export default function GamePage() {
    const { user } = useAuth();
    const router = useRouter();
    const { launchApp } = useAppLauncher();
    const [genre, setGenre] = useState('mini');

    const genres = user ? ALL_GENRES : [ALL_GENRES[0]];
    const activeGenre = user ? genre : 'mini';
    const currentGenreMeta = ALL_GENRES.find(g => g.id === activeGenre) || ALL_GENRES[0];

    return (
        <main className="flex-1 max-w-6xl mx-auto px-3 sm:px-4 py-4 sm:py-8 w-full space-y-4 sm:space-y-8">
            {/* 1. 나노바나나 3D 아케이드 히어로 배너 (모바일: 초슬림 1줄 가로 배너 / 데스크톱: 풀 3D 쇼케이스) */}
            <section className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-purple-950 text-white p-4 sm:p-8 shadow-xl border border-white/10">
                <div className="absolute -top-24 -right-20 w-80 h-80 rounded-full bg-violet-500/25 blur-3xl pointer-events-none" />
                <div className="absolute -bottom-24 -left-20 w-80 h-80 rounded-full bg-cyan-500/20 blur-3xl pointer-events-none" />

                <div className="relative z-10 flex flex-row items-center justify-between gap-3 sm:gap-6">
                    <div className="min-w-0 flex-1 lg:max-w-2xl space-y-1.5 sm:space-y-4">
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-full text-[10px] sm:text-[11px] font-black bg-violet-400/20 text-violet-200 border border-violet-400/30">
                                <i className={currentGenreMeta.icon}></i> VERA ARCADE · {currentGenreMeta.label}
                            </span>
                            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/10 text-cyan-200 border border-white/10">
                                <i className="fas fa-bolt text-amber-300"></i> 100% 무료 · 무설치 즉시 실행
                            </span>
                            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/10 text-emerald-300 border border-white/10">
                                <i className="fas fa-trophy text-amber-400"></i> 실시간 랭킹 연동
                            </span>
                        </div>

                        <div>
                            <h1 className="text-lg sm:text-3xl font-black tracking-tight text-white leading-tight truncate sm:whitespace-normal">
                                {activeGenre === 'emulator'
                                    ? '추억의 8·16비트 레트로 에뮬레이터'
                                    : activeGenre === 'online'
                                    ? '실시간 1:1 온라인 대국 & RPG'
                                    : '무료로 즐기는 스마트 아케이드'}
                            </h1>
                            <p className="text-slate-300 text-[11px] sm:text-sm mt-0.5 sm:mt-1.5 leading-snug sm:leading-relaxed line-clamp-1 sm:line-clamp-none">
                                {activeGenre === 'emulator'
                                    ? '소장 ROM 파일 드래그 앤 드롭으로 브라우저에서 즉시 실행하세요.'
                                    : activeGenre === 'online'
                                    ? '실시간 대기실 매칭과 1:1 오목 대국, 온라인 파티 던전 RPG를 즐겨보세요.'
                                    : '베라 디펜스 · 베라 셔틀 · 서브마린 · 당구 클럽 · 플라이트 · 장기 · 숫자야구 · 오목 · 베라 팝 · 프리셀 · 스도쿠 · 2048'}
                            </p>
                        </div>

                        {/* 인기 게임 퀵 점프 칩 (데스크톱/태블릿 전용 노출로 모바일 스크롤 길이 최소화) */}
                        <div className="hidden sm:flex flex-wrap items-center gap-1.5 pt-1">
                            <span className="text-[11px] font-extrabold text-indigo-300 mr-1">
                                <i className="fas fa-fire text-amber-400 mr-1"></i>인기 추천:
                            </span>
                            {QUICK_HERO_GAMES.map((item) => (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    className="px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[11px] font-bold border border-white/15 hover:border-cyan-300/50 transition-all backdrop-blur-xs"
                                >
                                    {item.label}
                                </Link>
                            ))}
                        </div>
                    </div>

                    {/* 우측 나노바나나 3D 히어로 일러스트 (모바일: 64px 미니 썸네일 / 데스크톱: 대형 쇼케이스) */}
                    <div className="flex items-center justify-center shrink-0">
                        <div className="relative w-16 h-16 sm:w-56 sm:h-40 lg:w-72 lg:h-48 rounded-2xl sm:rounded-3xl bg-white/5 border border-white/15 backdrop-blur-md p-1 sm:p-2 flex items-center justify-center shadow-xl sm:shadow-2xl group overflow-hidden">
                            <img
                                src="/images/game/game_hero_banner.png"
                                alt="VERA 아케이드 3D 게임 라운지 일러스트"
                                className="w-full h-full object-cover rounded-xl sm:rounded-2xl drop-shadow-[0_12px_24px_rgba(139,92,246,0.4)] transition-transform duration-500 group-hover:scale-105"
                            />
                            <div className="hidden sm:flex absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-slate-950/80 border border-white/20 backdrop-blur-md text-[10px] font-black text-cyan-300 items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                                <span>INSTANT PLAY</span>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* 2. 게임 선택 & 3D 장르 스위처 박스 (모바일: 가로 1줄 3탭 초슬림 / 데스크톱: 3D 카드 독) */}
            <div className="bg-white rounded-2xl sm:rounded-3xl shadow-sm border border-slate-200/90 p-3.5 sm:p-7 space-y-3 sm:space-y-6">
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5 sm:pb-4">
                    <div className="flex items-center gap-2 sm:gap-3">
                        <div className="w-7 h-7 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white flex items-center justify-center shadow-sm shrink-0">
                            <i className="fas fa-gamepad text-xs sm:text-base"></i>
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h2 className="text-base sm:text-xl font-black text-slate-900 tracking-tight">
                                    게임 선택
                                </h2>
                                <span className="text-[10px] sm:text-[11px] font-black px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 border border-violet-200">
                                    {currentGenreMeta.badge}
                                </span>
                            </div>
                            <p className="hidden sm:block text-xs text-slate-500 mt-0.5">
                                카드를 클릭하면 공략 가이드와 랭킹을 볼 수 있으며, [게임 시작] 버튼으로 즉시 팝업 플레이가 가능합니다.
                            </p>
                        </div>
                    </div>

                    <div className="hidden sm:flex items-center gap-2 text-xs font-bold text-slate-500 bg-slate-50 px-3 py-2 rounded-2xl border border-slate-200/70 shrink-0">
                        <i className="fas fa-bolt text-amber-500"></i>
                        <span>현재 선택: <strong className="text-slate-900 font-black">{currentGenreMeta.label}</strong></span>
                    </div>
                </div>

                {/* 나노바나나 3D 장르 선택 독 (모바일: 가로 1줄 3등분 슬림 탭 / 데스크톱: 3D 상세 카드) */}
                {user && (
                    <div className="grid grid-cols-3 gap-1.5 sm:gap-3 bg-slate-50/90 p-1.5 sm:p-2 rounded-xl sm:rounded-2xl border border-slate-200/70">
                        {genres.map(g => {
                            const isSelected = activeGenre === g.id;
                            return (
                                <button
                                    key={g.id}
                                    type="button"
                                    onClick={() => setGenre(g.id)}
                                    className={`group relative rounded-lg sm:rounded-xl py-2 px-2 sm:p-3 text-left transition-all duration-200 flex items-center justify-center sm:justify-start gap-1.5 sm:gap-3.5 border cursor-pointer ${
                                        isSelected
                                            ? g.activeRing
                                            : 'border-transparent bg-white/60 hover:bg-white hover:border-slate-200/90'
                                    }`}
                                >
                                    <div className={`w-6 h-6 sm:w-14 sm:h-14 rounded-lg sm:rounded-xl bg-gradient-to-br ${g.visualBg} p-0.5 sm:p-1 shrink-0 overflow-hidden border border-white shadow-2xs sm:shadow-xs flex items-center justify-center`}>
                                        <img
                                            src={g.image}
                                            alt={g.label}
                                            className="w-full h-full object-cover rounded-md sm:rounded-lg transition-transform duration-300 group-hover:scale-110"
                                        />
                                    </div>
                                    <div className="min-w-0 sm:flex-1">
                                        <div className="hidden sm:flex items-center gap-1.5 mb-0.5">
                                            <span className={`text-[10px] font-black px-1.5 py-0.2 rounded border ${g.badgeClass}`}>
                                                {g.badge}
                                            </span>
                                            {isSelected && (
                                                <span className="text-[10px] font-black text-violet-600 flex items-center gap-0.5">
                                                    <i className="fas fa-circle-check"></i> 선택됨
                                                </span>
                                            )}
                                        </div>
                                        <div className={`text-xs sm:text-base font-black truncate ${isSelected ? 'text-violet-700 sm:text-slate-900' : 'text-slate-600 sm:text-slate-700 group-hover:text-slate-900'}`}>
                                            {g.label}
                                        </div>
                                        <div className="hidden sm:block text-[11px] text-slate-500 truncate mt-0.5">
                                            {g.subLabel}
                                        </div>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                )}

                {activeGenre === 'mini' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        {/* 0-SF. 베라 디펜스: 스틸 프론트 (6×8 전술 타워 디펜스) */}
                        <div
                            onClick={() => router.push('/game/steel-front')}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    router.push('/game/steel-front');
                                }
                            }}
                            className="bg-white border-2 text-left border-indigo-200 rounded-2xl overflow-hidden hover:border-indigo-400 hover:shadow-xl transition-all group relative cursor-pointer flex flex-col justify-between"
                        >
                            <div className="absolute top-3 right-3 z-10 bg-gradient-to-r from-indigo-600 via-blue-600 to-sky-500 text-white text-[11px] font-black px-2.5 py-0.5 rounded-full shadow-md animate-pulse">
                                10W & 무한 방어
                            </div>
                            <div>
                                <GameCardBanner
                                    src="/images/game/cards/card-steel-front.webp"
                                    alt="베라 디펜스: 스틸 프론트 게임 키아트 일러스트"
                                    eager
                                />
                                <div className="p-4 sm:p-5 pb-2">
                                    <h3 className="font-black text-base sm:text-xl text-indigo-900 mb-1 group-hover:text-indigo-700 transition-colors flex items-center justify-between sm:justify-start gap-1.5 sm:gap-2 min-w-0">
                                        <span className="truncate whitespace-nowrap">Vera Defense: Steel Front (베라 디펜스)</span>
                                        <span className="text-[11px] sm:text-xs bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-md font-bold shrink-0 whitespace-nowrap">전술 디펜스</span>
                                    </h3>
                                    <p className="text-slate-500 text-xs leading-relaxed">6×8 전선에서 10종 아군 병과·4종 전술 지원·3종 화선 링크 시너지를 연결해 크리살리스 9종과 W10 3페이즈 보스를 격파하세요.</p>
                                </div>
                            </div>
                            <div className="p-4 sm:p-5 pt-0">
                                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs mt-2">
                                    <span className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg bg-indigo-600 group-hover:bg-indigo-500 text-white font-bold transition-all shadow-sm">
                                        <i className="fas fa-book-open text-[10px]"></i>
                                        안내 보고 시작하기
                                    </span>
                                    <span className="text-indigo-700 font-bold group-hover:underline flex items-center gap-1 whitespace-nowrap shrink-0">
                                        규칙 & 공략 가이드 →
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* 0-V. 베라 셔틀 (자율주행 포드 배차 퍼즐) */}
                        <div
                            onClick={() => router.push('/game/shuttle')}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    router.push('/game/shuttle');
                                }
                            }}
                            className="bg-white border-2 text-left border-amber-200 rounded-2xl overflow-hidden hover:border-amber-400 hover:shadow-xl transition-all group relative cursor-pointer flex flex-col justify-between"
                        >
                            <div className="absolute top-3 right-3 z-10 bg-gradient-to-r from-amber-500 via-orange-500 to-teal-600 text-white text-[11px] font-black px-2.5 py-0.5 rounded-full shadow-md animate-pulse">
                                오늘의 출근길
                            </div>
                            <div>
                                <GameCardBanner
                                    src="/images/game/cards/card-shuttle.webp"
                                    alt="베라 셔틀 게임 키아트 일러스트"
                                    eager
                                />
                                <div className="p-4 sm:p-5 pb-2">
                                    <h3 className="font-black text-base sm:text-xl text-amber-900 mb-1 group-hover:text-amber-700 transition-colors flex items-center justify-between sm:justify-start gap-1.5 sm:gap-2 min-w-0">
                                        <span className="truncate whitespace-nowrap">Vera Shuttle (베라 셔틀)</span>
                                        <span className="text-[11px] sm:text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded-md font-bold shrink-0 whitespace-nowrap">배차 퍼즐</span>
                                    </h3>
                                    <p className="text-slate-500 text-xs leading-relaxed">4인 셔틀·8인 리무진·0.5슬롯 마이크로 포드를 출차시켜 승객을 탑승시키는 2D 탑뷰 배차 퍼즐! 미스터리(?) 게스트와 매일 자정 오늘의 출근길에 도전하세요.</p>
                                </div>
                            </div>
                            <div className="p-4 sm:p-5 pt-0">
                                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs mt-2">
                                    <span className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg bg-amber-600 group-hover:bg-amber-500 text-white font-bold transition-all shadow-sm">
                                        <i className="fas fa-book-open text-[10px]"></i>
                                        안내 보고 시작하기
                                    </span>
                                    <span className="text-amber-700 font-bold group-hover:underline flex items-center gap-1 whitespace-nowrap shrink-0">
                                        규칙 & 공략 가이드 →
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* 0-S. 베라 서브마린 (종이 좌표 해전) */}
                        <div
                            onClick={() => router.push('/game/submarine')}
                            className="bg-white border-2 text-left border-indigo-200 rounded-2xl overflow-hidden hover:border-indigo-400 hover:shadow-xl transition-all group relative cursor-pointer flex flex-col justify-between"
                        >
                            <div className="absolute top-3 right-3 z-10 bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 text-white text-[11px] font-black px-2.5 py-0.5 rounded-full shadow-md animate-pulse">
                                살보 해전 룰
                            </div>
                            <div>
                                <GameCardBanner
                                    src="/images/game/cards/card-submarine.webp"
                                    alt="베라 서브마린 게임 키아트 일러스트"
                                    eager
                                />
                                <div className="p-4 sm:p-5 pb-2">
                                    <h3 className="font-black text-base sm:text-xl text-indigo-900 mb-1 group-hover:text-indigo-600 transition-colors flex items-center justify-between sm:justify-start gap-1.5 sm:gap-2 min-w-0">
                                        <span className="truncate whitespace-nowrap">Vera Submarine (베라 서브마린)</span>
                                        <span className="text-[11px] sm:text-xs bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-md font-bold shrink-0 whitespace-nowrap">좌표 해전</span>
                                    </h3>
                                    <p className="text-slate-500 text-xs leading-relaxed">10×10 모눈종이 해도 위 적 정예 함대를 격침하라! 명중 시 주어지는 연속 포격권과 3×3 소나 정찰로 최소 턴수에 도전하세요.</p>
                                </div>
                            </div>
                            <div className="p-4 sm:p-5 pt-0">
                                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs mt-2">
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            launchApp('/app/submarine/', 'app-submarine');
                                        }}
                                        className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
                                    >
                                        <i className="fas fa-play text-[10px]"></i>
                                        게임 시작 (팝업)
                                    </button>
                                    <span className="text-indigo-600 font-bold hover:underline flex items-center gap-1 whitespace-nowrap shrink-0">
                                        규칙 & 공략 가이드 →
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* 0-A. 베라 당구 클럽 (4구 · 3구) */}
                        <div
                            onClick={() => router.push('/game/billiards')}
                            className="bg-white border-2 text-left border-blue-200 rounded-2xl overflow-hidden hover:border-blue-400 hover:shadow-xl transition-all group relative cursor-pointer flex flex-col justify-between"
                        >
                            <div className="absolute top-3 right-3 z-10 bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-[11px] font-black px-2.5 py-0.5 rounded-full shadow-md animate-pulse">
                                4구 & 3쿠션
                            </div>
                            <div>
                                <GameCardBanner
                                    src="/images/game/cards/card-billiards.webp"
                                    alt="베라 당구 클럽 게임 키아트 일러스트"
                                    eager
                                />
                                <div className="p-4 sm:p-5 pb-2">
                                    <h3 className="font-black text-base sm:text-xl text-blue-800 mb-1 group-hover:text-blue-900 transition-colors flex items-center justify-between sm:justify-start gap-1.5 sm:gap-2 min-w-0">
                                        <span className="truncate whitespace-nowrap">Vera Billiards (베라 당구 클럽)</span>
                                        <span className="text-[11px] sm:text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded-md font-bold shrink-0 whitespace-nowrap">4구·3쿠션</span>
                                    </h3>
                                    <p className="text-slate-500 text-xs leading-relaxed">한국식 4구와 국제식 3구(3쿠션) 물리 엔진! 3D 당점(밀어치기·끌어치기·히네리), 고스트볼 두께 가이드, 리얼 타구음과 4단계 AI 대전을 즐겨보세요.</p>
                                </div>
                            </div>
                            <div className="p-4 sm:p-5 pt-0">
                                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs mt-2">
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            launchApp('/app/billiards/', 'app-billiards');
                                        }}
                                        className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
                                    >
                                        <i className="fas fa-play text-[10px]"></i>
                                        게임 시작 (팝업)
                                    </button>
                                    <span className="text-blue-600 font-bold hover:underline flex items-center gap-1 whitespace-nowrap shrink-0">
                                        규칙 & 공략 가이드 →
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* 0. 베라 플라이트 */}
                        <div
                            onClick={() => router.push('/game/flight')}
                            className="bg-white border-2 text-left border-sky-200 rounded-2xl overflow-hidden hover:border-sky-400 hover:shadow-xl transition-all group relative cursor-pointer flex flex-col justify-between"
                        >
                            <div className="absolute top-3 right-3 z-10 bg-gradient-to-r from-sky-500 to-indigo-600 text-white text-[11px] font-black px-2.5 py-0.5 rounded-full shadow-md animate-pulse">
                                1942 REMAKE
                            </div>
                            <div>
                                <GameCardBanner
                                    src="/images/game/cards/card-flight.webp"
                                    alt="베라 플라이트 게임 키아트 일러스트"
                                />
                                <div className="p-4 sm:p-5 pb-2">
                                    <h3 className="font-black text-base sm:text-xl text-sky-800 mb-1 group-hover:text-sky-900 transition-colors flex items-center justify-between sm:justify-start gap-1.5 sm:gap-2 min-w-0">
                                        <span className="truncate whitespace-nowrap">Vera Flight (베라 플라이트)</span>
                                        <span className="text-[11px] sm:text-xs bg-sky-100 text-sky-800 px-2 py-0.5 rounded-md font-bold shrink-0 whitespace-nowrap">1942 슈팅</span>
                                    </h3>
                                    <p className="text-slate-500 text-xs leading-relaxed">360° 공중제비 롤링(1.5초 무적)과 메가 폭탄, 빨간 편대 격추와 4단계 무기 업그레이드로 거대 보스 전함을 격파하세요.</p>
                                </div>
                            </div>
                            <div className="p-4 sm:p-5 pt-0">
                                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs mt-2">
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            launchApp('/app/flight/', 'app-flight');
                                        }}
                                        className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
                                    >
                                        <i className="fas fa-play text-[10px]"></i>
                                        게임 시작 (팝업)
                                    </button>
                                    <span className="text-sky-600 font-bold hover:underline flex items-center gap-1 whitespace-nowrap shrink-0">
                                        규칙 & 공략 가이드 →
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* 1. 베라장기 */}
                        <div
                            onClick={() => router.push('/game/janggi')}
                            className="bg-white border-2 text-left border-cyan-200 rounded-2xl overflow-hidden hover:border-cyan-400 hover:shadow-xl transition-all group relative cursor-pointer flex flex-col justify-between"
                        >
                            <div className="absolute top-3 right-3 z-10 bg-gradient-to-r from-cyan-500 to-blue-600 text-white text-[11px] font-black px-2.5 py-0.5 rounded-full shadow-md animate-pulse">
                                HOT NEW
                            </div>
                            <div>
                                <GameCardBanner
                                    src="/images/game/cards/card-janggi.webp"
                                    alt="베라장기 게임 키아트 일러스트"
                                />
                                <div className="p-4 sm:p-5 pb-2">
                                    <h3 className="font-black text-base sm:text-xl text-cyan-800 mb-1 group-hover:text-cyan-900 transition-colors flex items-center justify-between sm:justify-start gap-1.5 sm:gap-2 min-w-0">
                                        <span className="truncate whitespace-nowrap">Vera Janggi (베라장기)</span>
                                        <span className="text-[11px] sm:text-xs bg-cyan-100 text-cyan-800 px-2 py-0.5 rounded-md font-bold shrink-0 whitespace-nowrap">정통 9×10</span>
                                    </h3>
                                    <p className="text-slate-500 text-xs leading-relaxed">4대 상차림(마상상마/원앙마 등), 공식 73.5점 덤 규정, 1일 1외통수 매일 묘수풀이 및 특수 스킬 배틀을 즐겨보세요.</p>
                                </div>
                            </div>
                            <div className="p-4 sm:p-5 pt-0">
                                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs mt-2">
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            launchApp('/app/janggi/', 'app-janggi');
                                        }}
                                        className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
                                    >
                                        <i className="fas fa-play text-[10px]"></i>
                                        게임 시작 (팝업)
                                    </button>
                                    <span className="text-cyan-600 font-bold hover:underline flex items-center gap-1 whitespace-nowrap shrink-0">
                                        규칙 & 공략 가이드 →
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* 2. 베라 숫자야구 */}
                        <div
                            onClick={() => router.push('/game/baseball')}
                            className="bg-white border-2 text-left border-red-200 rounded-2xl overflow-hidden hover:border-red-400 hover:shadow-xl transition-all group relative cursor-pointer flex flex-col justify-between"
                        >
                            <div className="absolute top-3 right-3 z-10 bg-gradient-to-r from-red-500 to-rose-600 text-white text-[11px] font-black px-2.5 py-0.5 rounded-full shadow-md animate-pulse">
                                9 INNINGS
                            </div>
                            <div>
                                <GameCardBanner
                                    src="/images/game/cards/card-baseball.webp"
                                    alt="베라 숫자야구 게임 키아트 일러스트"
                                />
                                <div className="p-4 sm:p-5 pb-2">
                                    <h3 className="font-black text-base sm:text-xl text-red-700 mb-1 group-hover:text-red-800 transition-colors flex items-center justify-between sm:justify-start gap-1.5 sm:gap-2 min-w-0">
                                        <span className="truncate whitespace-nowrap">Vera Baseball (베라 숫자야구)</span>
                                        <span className="text-[11px] sm:text-xs bg-red-100 text-red-800 px-2 py-0.5 rounded-md font-bold shrink-0 whitespace-nowrap">정규 9이닝 리그</span>
                                    </h3>
                                    <p className="text-slate-500 text-xs leading-relaxed">서로 다른 3자리 숫자를 9회말 이내에 추리! 완봉승(3이닝 이내)과 퀄리티 스타트에 도전하세요.</p>
                                </div>
                            </div>
                            <div className="p-4 sm:p-5 pt-0">
                                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs mt-2">
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            launchApp('/app/baseball/', 'app-baseball');
                                        }}
                                        className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
                                    >
                                        <i className="fas fa-play text-[10px]"></i>
                                        게임 시작 (팝업)
                                    </button>
                                    <span className="text-red-600 font-bold hover:underline flex items-center gap-1 whitespace-nowrap shrink-0">
                                        규칙 & 공략 가이드 →
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* 3. 베라오목 */}
                        <div
                            onClick={() => router.push('/game/omok')}
                            className="bg-white border-2 text-left border-amber-200 rounded-2xl overflow-hidden hover:border-amber-400 hover:shadow-xl transition-all group relative cursor-pointer flex flex-col justify-between"
                        >
                            <div className="absolute top-3 right-3 z-10 bg-gradient-to-r from-amber-500 to-yellow-600 text-white text-[11px] font-black px-2.5 py-0.5 rounded-full shadow-md animate-pulse">
                                NEW AI
                            </div>
                            <div>
                                <GameCardBanner
                                    src="/images/game/cards/card-omok.webp"
                                    alt="베라오목 게임 키아트 일러스트"
                                />
                                <div className="p-4 sm:p-5 pb-2">
                                    <h3 className="font-black text-base sm:text-xl text-amber-700 mb-1 group-hover:text-amber-800 transition-colors flex items-center justify-between sm:justify-start gap-1.5 sm:gap-2 min-w-0">
                                        <span className="truncate whitespace-nowrap">Vera Omok (베라오목)</span>
                                        <span className="text-[11px] sm:text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded-md font-bold shrink-0 whitespace-nowrap">15×15 정통 5목</span>
                                    </h3>
                                    <p className="text-slate-500 text-xs leading-relaxed">초급·중급·고급(마스터) 3단계 인공지능과 대결하며 실시간 형세 분석과 청명한 바둑돌 손맛을 느껴보세요.</p>
                                </div>
                            </div>
                            <div className="p-4 sm:p-5 pt-0">
                                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs mt-2">
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            launchApp('/app/omok/', 'app-omok');
                                        }}
                                        className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
                                    >
                                        <i className="fas fa-play text-[10px]"></i>
                                        게임 시작 (팝업)
                                    </button>
                                    <span className="text-amber-600 font-bold hover:underline flex items-center gap-1 whitespace-nowrap shrink-0">
                                        규칙 & 공략 가이드 →
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* 4. 베라 팝 */}
                        <div
                            onClick={() => router.push('/game/vera-pop')}
                            className="bg-white border-2 text-left border-indigo-200 rounded-2xl overflow-hidden hover:border-indigo-400 hover:shadow-xl transition-all group relative cursor-pointer flex flex-col justify-between"
                        >
                            <div className="absolute top-3 right-3 z-10 bg-gradient-to-r from-purple-500 to-pink-500 text-white text-[11px] font-black px-2.5 py-0.5 rounded-full shadow-md animate-pulse">
                                60s FEVER
                            </div>
                            <div>
                                <GameCardBanner
                                    src="/images/game/cards/card-vera-pop.webp"
                                    alt="베라 팝 게임 키아트 일러스트"
                                />
                                <div className="p-4 sm:p-5 pb-2">
                                    <h3 className="font-black text-base sm:text-xl text-indigo-700 mb-1 group-hover:text-indigo-800 transition-colors flex items-center justify-between sm:justify-start gap-1.5 sm:gap-2 min-w-0">
                                        <span className="truncate whitespace-nowrap">Vera Pop (베라 팝)</span>
                                        <span className="text-[11px] sm:text-xs bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-md font-bold shrink-0 whitespace-nowrap">스피드 매치-3</span>
                                    </h3>
                                    <p className="text-slate-500 text-xs leading-relaxed">60초 안에 목표 점수를 돌파하면 시간 충전! 라인 레이저와 5초간 2배 점수 하이퍼 피버에 도전하세요.</p>
                                </div>
                            </div>
                            <div className="p-4 sm:p-5 pt-0">
                                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs mt-2">
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            launchApp('/app/vera-pop/', 'app-vera-pop');
                                        }}
                                        className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
                                    >
                                        <i className="fas fa-play text-[10px]"></i>
                                        게임 시작 (팝업)
                                    </button>
                                    <span className="text-indigo-600 font-bold hover:underline flex items-center gap-1 whitespace-nowrap shrink-0">
                                        규칙 & 공략 가이드 →
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* 5. 클래식 프리셀 */}
                        <div
                            onClick={() => router.push('/game/freecell')}
                            className="bg-white border-2 text-left border-emerald-200 rounded-2xl overflow-hidden hover:border-emerald-400 hover:shadow-xl transition-all group relative cursor-pointer flex flex-col justify-between"
                        >
                            <div className="absolute top-3 right-3 z-10 bg-gradient-to-r from-emerald-500 to-teal-600 text-white text-[11px] font-black px-2.5 py-0.5 rounded-full shadow-md">
                                CLASSIC
                            </div>
                            <div>
                                <GameCardBanner
                                    src="/images/game/cards/card-freecell.webp"
                                    alt="클래식 프리셀 게임 키아트 일러스트"
                                />
                                <div className="p-4 sm:p-5 pb-2">
                                    <h3 className="font-black text-base sm:text-xl text-emerald-700 mb-1 group-hover:text-emerald-800 transition-colors flex items-center justify-between sm:justify-start gap-1.5 sm:gap-2 min-w-0">
                                        <span className="truncate whitespace-nowrap">클래식 프리셀 (FreeCell)</span>
                                        <span className="text-[11px] sm:text-xs bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md font-bold shrink-0 whitespace-nowrap">정통 솔리테어</span>
                                    </h3>
                                    <p className="text-slate-500 text-xs leading-relaxed">4개의 프리셀을 전략적으로 활용해 52장 카드를 홈셀로 완벽 수집하세요!</p>
                                </div>
                            </div>
                            <div className="p-4 sm:p-5 pt-0">
                                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs mt-2">
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            launchApp('/app/freecell/', 'app-freecell');
                                        }}
                                        className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
                                    >
                                        <i className="fas fa-play text-[10px]"></i>
                                        게임 시작 (팝업)
                                    </button>
                                    <span className="text-emerald-600 font-bold hover:underline flex items-center gap-1 whitespace-nowrap shrink-0">
                                        규칙 & 공략 가이드 →
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* 6. 스도쿠 */}
                        <div
                            onClick={() => router.push('/game/sudoku')}
                            className="bg-white border text-left border-slate-200 rounded-2xl overflow-hidden hover:border-violet-300 hover:shadow-lg transition-all group cursor-pointer flex flex-col justify-between"
                        >
                            <div>
                                <GameCardBanner
                                    src="/images/game/cards/card-sudoku.webp"
                                    alt="스도쿠 게임 키아트 일러스트"
                                />
                                <div className="p-4 sm:p-5 pb-2">
                                    <h3 className="font-extrabold text-base sm:text-xl text-violet-700 mb-1 group-hover:text-violet-800 transition-colors whitespace-nowrap truncate">스도쿠</h3>
                                    <p className="text-slate-500 text-xs leading-relaxed">빈 칸에 숫자를 채워 9×9 퍼즐을 완성하세요!</p>
                                </div>
                            </div>
                            <div className="p-4 sm:p-5 pt-0">
                                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs mt-2">
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            launchApp('/app/sudoku/', 'app-sudoku');
                                        }}
                                        className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
                                    >
                                        <i className="fas fa-play text-[10px]"></i>
                                        게임 시작 (팝업)
                                    </button>
                                    <span className="text-violet-600 font-bold hover:underline flex items-center gap-1 whitespace-nowrap shrink-0">
                                        규칙 & 공략 가이드 →
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* 7. 2048 */}
                        <div
                            onClick={() => router.push('/game/2048')}
                            className="bg-white border text-left border-slate-200 rounded-2xl overflow-hidden hover:border-cyan-300 hover:shadow-lg transition-all group cursor-pointer flex flex-col justify-between"
                        >
                            <div>
                                <GameCardBanner
                                    src="/images/game/cards/card-2048.webp"
                                    alt="2048 챌린지 게임 키아트 일러스트"
                                />
                                <div className="p-4 sm:p-5 pb-2">
                                    <h3 className="font-extrabold text-base sm:text-xl text-cyan-700 mb-1 group-hover:text-cyan-800 transition-colors whitespace-nowrap truncate">2048 챌린지</h3>
                                    <p className="text-slate-500 text-xs leading-relaxed">같은 숫자를 합쳐 2048 타일을 만들어보세요!</p>
                                </div>
                            </div>
                            <div className="p-4 sm:p-5 pt-0">
                                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs mt-2">
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            launchApp('/app/2048/', 'app-2048');
                                        }}
                                        className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
                                    >
                                        <i className="fas fa-play text-[10px]"></i>
                                        게임 시작 (팝업)
                                    </button>
                                    <span className="text-cyan-600 font-bold hover:underline flex items-center gap-1 whitespace-nowrap shrink-0">
                                        규칙 & 공략 가이드 →
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* 8. 지뢰찾기 */}
                        <div
                            onClick={() => router.push('/game/minesweeper')}
                            className="bg-white border text-left border-slate-200 rounded-2xl overflow-hidden hover:border-red-300 hover:shadow-lg transition-all group cursor-pointer flex flex-col justify-between"
                        >
                            <div>
                                <GameCardBanner
                                    src="/images/game/cards/card-minesweeper.webp"
                                    alt="스피드 지뢰찾기 게임 키아트 일러스트"
                                />
                                <div className="p-4 sm:p-5 pb-2">
                                    <h3 className="font-extrabold text-base sm:text-xl text-red-600 mb-1 group-hover:text-red-700 transition-colors whitespace-nowrap truncate">스피드 지뢰찾기</h3>
                                    <p className="text-slate-500 text-xs leading-relaxed">지뢰를 피해 모든 칸을 최대한 빨리 열어보세요!</p>
                                </div>
                            </div>
                            <div className="p-4 sm:p-5 pt-0">
                                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs mt-2">
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            launchApp('/app/minesweeper/', 'app-minesweeper');
                                        }}
                                        className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
                                    >
                                        <i className="fas fa-play text-[10px]"></i>
                                        게임 시작 (팝업)
                                    </button>
                                    <span className="text-red-600 font-bold hover:underline flex items-center gap-1 whitespace-nowrap shrink-0">
                                        규칙 & 공략 가이드 →
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                ) : activeGenre === 'emulator' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <div
                            onClick={() => router.push('/game/comboy')}
                            className="bg-white border text-left border-slate-200 rounded-2xl overflow-hidden hover:border-slate-400 hover:shadow-lg transition-all group cursor-pointer flex flex-col justify-between"
                        >
                            <div>
                                <GameCardBanner
                                    src="/images/game/cards/card-comboy.webp"
                                    alt="베라 컴보이 아케이드 에뮬레이터 키아트 일러스트"
                                    eager
                                />
                                <div className="p-4 sm:p-5 pb-2">
                                    <h3 className="font-extrabold text-base sm:text-xl text-slate-700 mb-1 group-hover:text-slate-800 transition-colors whitespace-nowrap truncate">베라 컴보이 아케이드</h3>
                                    <p className="text-slate-500 text-xs leading-relaxed">추억의 8비트 패미콤 게임 에뮬레이터. 개인 소장 ROM 파일을 로드해 플레이해 보세요.</p>
                                </div>
                            </div>
                            <div className="p-4 sm:p-5 pt-0">
                                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs mt-2">
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            launchApp('/app/comboy/', 'app-comboy');
                                        }}
                                        className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg bg-gray-700 hover:bg-gray-600 text-white font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
                                    >
                                        <i className="fas fa-play text-[10px]"></i>
                                        실행 (팝업)
                                    </button>
                                    <span className="text-slate-600 font-bold hover:underline flex items-center gap-1 whitespace-nowrap shrink-0">
                                        안내 & 보안정책 →
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div
                            onClick={() => router.push('/game/sfc')}
                            className="bg-white border text-left border-slate-200 rounded-2xl overflow-hidden hover:border-slate-400 hover:shadow-lg transition-all group cursor-pointer flex flex-col justify-between"
                        >
                            <div>
                                <GameCardBanner
                                    src="/images/game/cards/card-sfc.webp"
                                    alt="베라 슈퍼컴보이 에뮬레이터 키아트 일러스트"
                                    eager
                                />
                                <div className="p-4 sm:p-5 pb-2">
                                    <h3 className="font-extrabold text-base sm:text-xl text-indigo-600 mb-1 group-hover:text-indigo-700 transition-colors whitespace-nowrap truncate">베라 슈퍼컴보이</h3>
                                    <p className="text-slate-500 text-xs leading-relaxed">추억의 16비트 슈퍼패미콤 게임 에뮬레이터. 개인 소장 SNES ROM을 로드해 플레이해 보세요.</p>
                                </div>
                            </div>
                            <div className="p-4 sm:p-5 pt-0">
                                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs mt-2">
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            launchApp('/app/sfc/', 'app-sfc');
                                        }}
                                        className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
                                    >
                                        <i className="fas fa-play text-[10px]"></i>
                                        실행 (팝업)
                                    </button>
                                    <span className="text-indigo-600 font-bold hover:underline flex items-center gap-1 whitespace-nowrap shrink-0">
                                        안내 & 보안정책 →
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                ) : activeGenre === 'online' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <div
                            onClick={() => launchApp('/onlinegame/ffrpg/', 'ffrpg')}
                            className="bg-white border-2 text-left border-indigo-200 rounded-2xl overflow-hidden hover:border-indigo-400 hover:shadow-xl transition-all group relative cursor-pointer flex flex-col justify-between"
                        >
                            <div className="absolute top-3 right-3 z-10 bg-gradient-to-r from-purple-500 to-indigo-600 text-white text-[11px] font-black px-2.5 py-0.5 rounded-full shadow-md animate-pulse">
                                ONLINE RPG
                            </div>
                            <div>
                                <GameCardBanner
                                    src="/images/game/cards/card-ffrpg.webp"
                                    alt="베라 판타지 RPG 온라인 게임 키아트 일러스트"
                                    eager
                                />
                                <div className="p-4 sm:p-5 pb-2">
                                    <h3 className="font-black text-base sm:text-xl text-indigo-700 mb-1 group-hover:text-indigo-800 transition-colors flex items-center justify-between sm:justify-start gap-1.5 sm:gap-2 min-w-0">
                                        <span className="truncate whitespace-nowrap">Vera Fantasy RPG (베라 판타지)</span>
                                        <span className="text-[11px] sm:text-xs bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-md font-bold shrink-0 whitespace-nowrap">실시간 턴제 RPG</span>
                                    </h3>
                                    <p className="text-slate-500 text-xs leading-relaxed">전사·마법사·도적 등 직업을 육성하고 온라인 파티를 결성해 고대 던전과 보스를 공략하는 정통 레트로 턴제 RPG!</p>
                                </div>
                            </div>
                            <div className="p-4 sm:p-5 pt-0">
                                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs mt-2">
                                    <span className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-bold shadow-sm">
                                        <i className="fas fa-play text-[10px]"></i>
                                        게임 실행 (팝업)
                                    </span>
                                    <span className="text-slate-400 whitespace-nowrap shrink-0">웹 실시간 플레이</span>
                                </div>
                            </div>
                        </div>

                        <div
                            onClick={() => launchApp('/onlinegame/omok-pvp/', 'omok-pvp')}
                            className="bg-white border-2 text-left border-blue-200 rounded-2xl overflow-hidden hover:border-blue-400 hover:shadow-xl transition-all group relative cursor-pointer flex flex-col justify-between"
                        >
                            <div className="absolute top-3 right-3 z-10 bg-gradient-to-r from-blue-500 to-indigo-600 text-white text-[11px] font-black px-2.5 py-0.5 rounded-full shadow-md animate-pulse">
                                LIVE 1:1
                            </div>
                            <div>
                                <GameCardBanner
                                    src="/images/game/cards/card-omok-pvp.webp"
                                    alt="베라오목 온라인 1:1 대전 키아트 일러스트"
                                    eager
                                />
                                <div className="p-4 sm:p-5 pb-2">
                                    <h3 className="font-black text-base sm:text-xl text-blue-700 mb-1 group-hover:text-blue-800 transition-colors flex items-center justify-between sm:justify-start gap-1.5 sm:gap-2 min-w-0">
                                        <span className="truncate whitespace-nowrap">Vera Omok Online (베라오목 온라인)</span>
                                        <span className="text-[11px] sm:text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded-md font-bold shrink-0 whitespace-nowrap">1:1 실시간 대전</span>
                                    </h3>
                                    <p className="text-slate-500 text-xs leading-relaxed">대기실에서 상대를 찾아 실시간 1:1 오목 대국을 즐기세요. 30초 턴 제한, 관전 및 실시간 이모지 채팅 지원!</p>
                                </div>
                            </div>
                            <div className="p-4 sm:p-5 pt-0">
                                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs mt-2">
                                    <span className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white font-bold shadow-sm">
                                        <i className="fas fa-play text-[10px]"></i>
                                        대기실 입장 (팝업)
                                    </span>
                                    <span className="text-slate-400 whitespace-nowrap shrink-0">웹 실시간 대전</span>
                                </div>
                            </div>
                        </div>
                    </div>
                ) : null}
            </div>

            {/* 미니게임 전용 가이드 & 규칙 */}
            <section className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm text-slate-700 space-y-8">
                <div>
                    <h2 className="text-xl sm:text-2xl font-black text-slate-900 mb-3 flex items-center gap-2">
                        <i className="fas fa-gamepad text-purple-600"></i>
                        VERA 무설치 브라우저 미니게임 가이드 & 플레이 규칙
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        VERA 게임 센터는 별도의 프로그램 설치나 회원가입 절차 없이 모든 웹 브라우저에서 즉시 실행되는 고품질 무료 미니게임을 수록하고 있습니다.
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    <Link href="/game/steel-front" className="block bg-slate-50 hover:bg-indigo-50/50 p-5 rounded-2xl border border-indigo-200/80 transition-colors space-y-2 group">
                        <h3 className="font-bold text-slate-900 group-hover:text-indigo-700 text-sm sm:text-base flex items-center gap-2">
                            <i className="fas fa-shield-halved text-indigo-600"></i> 베라 디펜스: 스틸 프론트
                        </h3>
                        <p className="text-xs text-slate-600 leading-relaxed">
                            6×8 전장에서 10종 아군 병과와 3종 화선 링크 시너지(화력 집중·열충격·전술 대갑), 4종 전술 지원으로 크리살리스 9종과 W10 3페이즈 보스를 막아내는 전술 타워 디펜스입니다.
                        </p>
                    </Link>

                    <Link href="/game/shuttle" className="block bg-slate-50 hover:bg-amber-50/50 p-5 rounded-2xl border border-amber-200/80 transition-colors space-y-2 group">
                        <h3 className="font-bold text-slate-900 group-hover:text-amber-700 text-sm sm:text-base flex items-center gap-2">
                            <i className="fas fa-van-shuttle text-amber-600"></i> 베라 셔틀 (Vera Shuttle)
                        </h3>
                        <p className="text-xs text-slate-600 leading-relaxed">
                            4인승 일반 셔틀, 2칸 8인승 리무진, 0.5슬롯 마이크로 포드를 출차시켜 승객을 탑승시키는 배차 퍼즐입니다. 미스터리(?) 승객과 일방통행·게이트 기믹을 넘어 오늘의 출근길 랭킹에 도전하세요.
                        </p>
                    </Link>

                    <Link href="/game/submarine" className="block bg-slate-50 hover:bg-indigo-50/50 p-5 rounded-2xl border border-indigo-200/80 transition-colors space-y-2 group">
                        <h3 className="font-bold text-slate-900 group-hover:text-indigo-700 text-sm sm:text-base flex items-center gap-2">
                            <i className="fas fa-crosshairs text-indigo-600"></i> 베라 서브마린 (Vera Submarine)
                        </h3>
                        <p className="text-xs text-slate-600 leading-relaxed">
                            10×10 해상 격자에서 적 함대의 좌표를 추리해 순항 미사일로 타격하는 전략 해전입니다. 명중 시 연속 포격권이 주어지는 살보(Salvo) 룰과 3×3 소나 스캔으로 최소 턴 승리에 도전하세요.
                        </p>
                    </Link>

                    <Link href="/game/billiards" className="block bg-slate-50 hover:bg-blue-50/50 p-5 rounded-2xl border border-blue-200/80 transition-colors space-y-2 group">
                        <h3 className="font-bold text-slate-900 group-hover:text-blue-700 text-sm sm:text-base flex items-center gap-2">
                            <i className="fas fa-bullseye text-blue-600"></i> 베라 당구 클럽 (4구 · 3쿠션)
                        </h3>
                        <p className="text-xs text-slate-600 leading-relaxed">
                            한국식 4구와 국제식 3구(3쿠션) 물리 엔진을 구현한 당구 게임입니다. 3D 당점 조절(밀어치기·끌어치기·히네리 회전)과 고스트볼 두께 가이드, 쿠션 반사각을 계산해 하이런을 달성하세요.
                        </p>
                    </Link>

                    <Link href="/game/flight" className="block bg-slate-50 hover:bg-sky-50/50 p-5 rounded-2xl border border-sky-200/80 transition-colors space-y-2 group">
                        <h3 className="font-bold text-slate-900 group-hover:text-sky-700 text-sm sm:text-base flex items-center gap-2">
                            <i className="fas fa-plane text-sky-600"></i> 베라 플라이트 (1942)
                        </h3>
                        <p className="text-xs text-slate-600 leading-relaxed">
                            태평양 상공을 가르는 정통 종스크롤 비행 슈팅 게임입니다. 360° 롤링 무적 회피와 전면 폭탄, 4단계 무기 파워업 아이템으로 거대 보스 전함을 공략하세요.
                        </p>
                    </Link>

                    <Link href="/game/janggi" className="block bg-slate-50 hover:bg-cyan-50/50 p-5 rounded-2xl border border-cyan-200/80 transition-colors space-y-2 group">
                        <h3 className="font-bold text-slate-900 group-hover:text-cyan-700 text-sm sm:text-base flex items-center gap-2">
                            <i className="fas fa-chess-knight text-cyan-600"></i> 베라장기 (Vera Janggi) 전략
                        </h3>
                        <p className="text-xs text-slate-600 leading-relaxed">
                            9×10 장기판 위에서 펼쳐지는 정통 한국 장기입니다. 마상상마·원앙마 등 4대 상차림과 공식 73.5점 덤 규정, 1일 1외통수 묘수풀이로 기력을 연마해 보세요.
                        </p>
                    </Link>

                    <Link href="/game/baseball" className="block bg-slate-50 hover:bg-red-50/50 p-5 rounded-2xl border border-red-200/80 transition-colors space-y-2 group">
                        <h3 className="font-bold text-slate-900 group-hover:text-red-700 text-sm sm:text-base flex items-center gap-2">
                            <i className="fas fa-baseball text-red-600"></i> 베라 숫자야구 (9 Innings)
                        </h3>
                        <p className="text-xs text-slate-600 leading-relaxed">
                            서로 다른 3자리 비밀 숫자를 9회말 이내에 추리하는 두뇌 게임입니다. 스트라이크(숫자·위치 일치)와 볼(숫자만 일치) 단서를 조합해 3이닝 이내 완봉승에 도전하세요.
                        </p>
                    </Link>

                    <Link href="/game/omok" className="block bg-slate-50 hover:bg-amber-50/50 p-5 rounded-2xl border border-amber-200/80 transition-colors space-y-2 group">
                        <h3 className="font-bold text-slate-900 group-hover:text-amber-700 text-sm sm:text-base flex items-center gap-2">
                            <i className="fas fa-circle-dot text-amber-600"></i> 베라오목 (Vera Omok) 전략
                        </h3>
                        <p className="text-xs text-slate-600 leading-relaxed">
                            15×15 바둑판에서 흑돌과 백돌이 번갈아 착수하여 가로, 세로, 대각선 중 5개의 돌을 연속으로 먼저 놓으면 승리합니다. 3단계 AI를 상대로 양수겸장 전략을 펼쳐보세요.
                        </p>
                    </Link>

                    <Link href="/game/vera-pop" className="block bg-slate-50 hover:bg-purple-50/50 p-5 rounded-2xl border border-purple-200/80 transition-colors space-y-2 group">
                        <h3 className="font-bold text-slate-900 group-hover:text-purple-700 text-sm sm:text-base flex items-center gap-2">
                            <i className="fas fa-wand-magic-sparkles text-purple-600"></i> 베라 팝 (Vera Pop) 매치-3
                        </h3>
                        <p className="text-xs text-slate-600 leading-relaxed">
                            60초 제한 시간 안에 같은 블록 3개 이상을 매치해 점수를 획득하는 스피드 퍼즐입니다. 목표 점수 돌파 시 시간이 충전되며, 라인 레이저와 2배 피버 모드로 고득점을 노리세요.
                        </p>
                    </Link>

                    <Link href="/game/freecell" className="block bg-slate-50 hover:bg-emerald-50/50 p-5 rounded-2xl border border-emerald-200/80 transition-colors space-y-2 group">
                        <h3 className="font-bold text-slate-900 group-hover:text-emerald-700 text-sm sm:text-base flex items-center gap-2">
                            <i className="fas fa-clone text-emerald-600"></i> 클래식 프리셀 전략
                        </h3>
                        <p className="text-xs text-slate-600 leading-relaxed">
                            4개의 프리셀과 빈 열을 전략적으로 활용해 52장의 트럼프 카드를 에이스(A)부터 킹(K)까지 4개 홈셀로 수집하는 정통 솔리테어입니다.
                        </p>
                    </Link>

                    <Link href="/game/sudoku" className="block bg-slate-50 hover:bg-violet-50/50 p-5 rounded-2xl border border-violet-200/80 transition-colors space-y-2 group">
                        <h3 className="font-bold text-slate-900 group-hover:text-violet-700 text-sm sm:text-base flex items-center gap-2">
                            <i className="fas fa-table-cells text-violet-600"></i> 스도쿠 규칙 및 해법
                        </h3>
                        <p className="text-xs text-slate-600 leading-relaxed">
                            9×9 격자판의 가로줄, 세로줄, 3×3 소형 격자 안에 1부터 9까지의 숫자가 중복 없이 들어가도록 채우는 논리 퍼즐입니다.
                        </p>
                    </Link>

                    <Link href="/game/2048" className="block bg-slate-50 hover:bg-cyan-50/50 p-5 rounded-2xl border border-cyan-200/80 transition-colors space-y-2 group">
                        <h3 className="font-bold text-slate-900 group-hover:text-cyan-700 text-sm sm:text-base flex items-center gap-2">
                            <i className="fas fa-layer-group text-cyan-600"></i> 2048 퍼즐 공략법
                        </h3>
                        <p className="text-xs text-slate-600 leading-relaxed">
                            같은 숫자가 적힌 타일을 합쳐 마침내 2048 타일을 완성하는 숫자 퍼즐입니다. 가장 큰 숫자를 구석에 고정하는 전략을 사용하세요.
                        </p>
                    </Link>

                    <Link href="/game/minesweeper" className="block bg-slate-50 hover:bg-rose-50/50 p-5 rounded-2xl border border-rose-200/80 transition-colors space-y-2 group">
                        <h3 className="font-bold text-slate-900 group-hover:text-rose-700 text-sm sm:text-base flex items-center gap-2">
                            <i className="fas fa-bomb text-red-500"></i> 스피드 지뢰찾기
                        </h3>
                        <p className="text-xs text-slate-600 leading-relaxed">
                            숫자가 의미하는 주변 8칸의 지뢰 개수를 추론하여 안전한 칸을 빠르게 열어가는 고전 명작입니다.
                        </p>
                    </Link>
                </div>
            </section>
        </main>
    );
}
