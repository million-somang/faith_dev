'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useUserPreferenceContext } from '@/context/UserPreferenceContext';
import { useDrivePlayerContext } from '@/context/DrivePlayerContext';
import {
    MASCOT_CHARACTER_LIST,
    MASCOT_QUICK_LINKS,
    VERA_MASCOTS,
    getMascotGreeting,
} from '@/data/veraMascotData';
import type { MascotCharacter } from '@/types/homepage.types';

export const VeraMascotWidget: React.FC = () => {
    const pathname = usePathname() || '/';
    const { config, isSaving, saveConfig } = useUserPreferenceContext();
    const {
        currentTrack,
        isPlaying,
        currentTime,
        isFullStageMounted,
        isMiniBarDismissed,
    } = useDrivePlayerContext();

    const [isOpen, setIsOpen] = useState<boolean>(false);
    const [showBubble, setShowBubble] = useState<boolean>(true);
    const [currentHour, setCurrentHour] = useState<number>(12);
    const containerRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        setCurrentHour(new Date().getHours());
    }, [pathname]);

    useEffect(() => {
        if (!isOpen) return;

        const handlePointerDown = (event: MouseEvent) => {
            if (
                containerRef.current &&
                event.target instanceof Node &&
                !containerRef.current.contains(event.target)
            ) {
                setIsOpen(false);
            }
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setIsOpen(false);
            }
        };

        document.addEventListener('mousedown', handlePointerDown);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handlePointerDown);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen]);

    const isNonKoreanLocaleRoute =
        pathname === '/en' ||
        pathname.startsWith('/en/') ||
        pathname === '/ja' ||
        pathname.startsWith('/ja/');

    const mascotVisible = config.mascot?.visible !== false;
    if (!mascotVisible || isNonKoreanLocaleRoute) {
        return null;
    }

    const activeCharacter: MascotCharacter =
        config.mascot?.character === 'male' ? 'male' : 'female';
    const activeMascot = VERA_MASCOTS[activeCharacter];
    const greeting = getMascotGreeting(pathname, activeCharacter, currentHour);

    const isMiniPlayerVisible = Boolean(
        currentTrack &&
            !isFullStageMounted &&
            !isMiniBarDismissed &&
            (isPlaying || currentTime > 0)
    );

    const positionClass = isMiniPlayerVisible
        ? 'bottom-[158px] min-[1025px]:bottom-[104px]'
        : 'bottom-[74px] min-[1025px]:bottom-6';

    const handleSelectCharacter = (character: MascotCharacter) => {
        if (isSaving || character === activeCharacter) return;
        void saveConfig({
            mascot: {
                character,
                visible: true,
            },
        });
    };

    const handleHideMascot = () => {
        if (isSaving) return;
        setIsOpen(false);
        void saveConfig({
            mascot: {
                character: activeCharacter,
                visible: false,
            },
        });
    };

    return (
        <div
            ref={containerRef}
            className={`fixed right-3 sm:right-5 ${positionClass} z-40 flex flex-col items-end gap-2.5 pointer-events-none`}
        >
            {/* 클릭 팝업 패널 */}
            {isOpen && (
                <div
                    role="dialog"
                    aria-label="베라 마스코트 설정 및 빠른 이동"
                    className="pointer-events-auto w-72 sm:w-80 rounded-3xl bg-white/95 backdrop-blur-md shadow-2xl border border-slate-200/90 p-4 space-y-3.5"
                >
                    {/* 상단 프로필 헤더 */}
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-50 border border-indigo-200/80 overflow-hidden shrink-0 flex items-center justify-center">
                                <img
                                    src={activeMascot.imageUrl}
                                    alt={`${activeMascot.name} 마스코트`}
                                    className="w-full h-full object-contain p-0.5"
                                />
                            </div>
                            <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                    <span className="text-sm font-black text-slate-900">
                                        {activeMascot.name}
                                    </span>
                                    <span
                                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${activeMascot.badgeClass}`}
                                    >
                                        {activeMascot.genderLabel}
                                    </span>
                                </div>
                                <p className="text-[11px] font-semibold text-slate-500 truncate">
                                    {activeMascot.title}
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setIsOpen(false)}
                            aria-label="마스코트 창 닫기"
                            className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center text-xs font-black cursor-pointer transition-colors shrink-0"
                        >
                            ×
                        </button>
                    </div>

                    {/* 인사말 말풍선 */}
                    <div className="p-3 rounded-2xl bg-gradient-to-r from-blue-50/90 to-indigo-50/90 border border-indigo-100 text-xs font-bold text-slate-700 leading-relaxed">
                        💬 {greeting}
                    </div>

                    {/* 남·여 마스코트 즉시 전환 */}
                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-extrabold text-slate-600">
                                마스코트 캐릭터 선택
                            </span>
                            {isSaving && (
                                <span className="text-[10px] font-bold text-indigo-600">
                                    저장 중...
                                </span>
                            )}
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            {MASCOT_CHARACTER_LIST.map((item) => {
                                const isSelected = item.id === activeCharacter;
                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        disabled={isSaving}
                                        onClick={() => handleSelectCharacter(item.id)}
                                        className={`flex items-center gap-2 p-2 rounded-2xl border-2 text-left transition-all cursor-pointer disabled:opacity-60 ${
                                            isSelected
                                                ? item.activeCardClass
                                                : 'border-slate-200 bg-white hover:border-slate-300'
                                        }`}
                                    >
                                        <div className="w-9 h-9 rounded-xl bg-white border border-slate-200/80 overflow-hidden shrink-0 flex items-center justify-center">
                                            <img
                                                src={item.imageUrl}
                                                alt={`${item.name} (${item.genderLabel})`}
                                                className="w-full h-full object-contain p-0.5"
                                            />
                                        </div>
                                        <div className="min-w-0">
                                            <div className="text-xs font-black text-slate-900 truncate">
                                                {item.name}
                                            </div>
                                            <div className="text-[10px] font-bold text-slate-500">
                                                {item.genderLabel}
                                                {isSelected ? ' · 사용 중' : ''}
                                            </div>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* 빠른 이동 링크 */}
                    <div className="space-y-1.5">
                        <span className="block text-[11px] font-extrabold text-slate-600">
                            빠른 이동
                        </span>
                        <div className="grid grid-cols-2 gap-1.5">
                            {MASCOT_QUICK_LINKS.map((link) => (
                                <Link
                                    key={link.id}
                                    href={link.href}
                                    onClick={() => setIsOpen(false)}
                                    className={`flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-[11px] font-extrabold transition-colors ${link.chipClass}`}
                                >
                                    <i className={`${link.iconClass} text-[11px]`}></i>
                                    <span>{link.label}</span>
                                </Link>
                            ))}
                        </div>
                    </div>

                    {/* 하단 숨기기 액션 */}
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                        <span className="text-[10px] font-medium text-slate-400">
                            홈 개인화 설정에서 다시 켤 수 있어요
                        </span>
                        <button
                            type="button"
                            disabled={isSaving}
                            onClick={handleHideMascot}
                            className="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-600 text-[11px] font-extrabold cursor-pointer transition-colors shrink-0 disabled:opacity-50"
                        >
                            숨기기
                        </button>
                    </div>
                </div>
            )}

            {/* 초기/호버 짧은 말풍선 */}
            {!isOpen && showBubble && (
                <div className="pointer-events-auto hidden sm:flex items-center gap-1.5 max-w-[230px] px-3 py-1.5 rounded-2xl bg-white/95 backdrop-blur-sm border border-indigo-100 shadow-lg text-[11px] font-bold text-slate-700">
                    <button
                        type="button"
                        onClick={() => {
                            setIsOpen(true);
                            setShowBubble(false);
                        }}
                        className="text-left truncate cursor-pointer hover:text-indigo-600 transition-colors"
                    >
                        {activeMascot.name}: {greeting}
                    </button>
                    <button
                        type="button"
                        onClick={() => setShowBubble(false)}
                        aria-label="말풍선 닫기"
                        className="text-slate-400 hover:text-slate-600 text-xs font-black cursor-pointer shrink-0"
                    >
                        ×
                    </button>
                </div>
            )}

            {/* 플로팅 SD 마스코트 버튼 */}
            <button
                type="button"
                onClick={() => {
                    setIsOpen((prev) => !prev);
                    setShowBubble(false);
                }}
                aria-label={`${activeMascot.name} 마스코트 열기`}
                aria-expanded={isOpen}
                className={`pointer-events-auto group relative w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-white shadow-xl border-2 ${activeMascot.ringClass} transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer flex items-center justify-center`}
            >
                <div className="w-full h-full rounded-full overflow-hidden flex items-center justify-center bg-gradient-to-b from-blue-50/70 to-white">
                    <img
                        src={activeMascot.imageUrl}
                        alt={`${activeMascot.name} (${activeMascot.genderLabel}) 마스코트`}
                        className="w-full h-full object-contain p-0.5"
                    />
                </div>
                <span className="absolute -bottom-1.5 px-2 py-0.5 rounded-full bg-slate-900 text-white text-[9px] font-black shadow-sm">
                    {activeMascot.name}
                </span>
            </button>
        </div>
    );
};
