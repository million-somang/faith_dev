'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { useAuth } from '@/context/AuthContext';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || '';

interface VeraPointsState {
    points: number;
    pendingAmount: number;
    attendancePoints: number;
    activityPoints: number;
    attendanceRatio: number;
    activityRatio: number;
    isFrozen: boolean;
}

const INITIAL_POINTS: VeraPointsState = {
    points: 0,
    pendingAmount: 0,
    attendancePoints: 0,
    activityPoints: 0,
    attendanceRatio: 0,
    activityRatio: 0,
    isFrozen: false,
};

const CoinIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
    <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={className}
    >
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v10" />
        <path d="M9.5 10.5c0-1.1 1.1-2 2.5-2s2.5.9 2.5 2-1.1 1.7-2.5 2-2.5.9-2.5 2 1.1 2 2.5 2 2.5-.9 2.5-2" />
    </svg>
);

const ArrowLeftIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
    <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={className}
    >
        <path d="M19 12H5" />
        <path d="m12 19-7-7 7-7" />
    </svg>
);

const GiftIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
    <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={className}
    >
        <rect x="3" y="8" width="18" height="4" rx="1" />
        <path d="M12 8v13" />
        <path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
        <path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5" />
    </svg>
);

const RefreshIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
    <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={className}
    >
        <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
        <path d="M3 3v5h5" />
        <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
        <path d="M16 16h5v5" />
    </svg>
);

export default function RewardExchangePage() {
    const { user, isLoading: authLoading } = useAuth();
    const [pointsData, setPointsData] = useState<VeraPointsState>(INITIAL_POINTS);
    const [isFetching, setIsFetching] = useState(false);
    const [fetchError, setFetchError] = useState<string | null>(null);

    const loadVeraPoints = useCallback(async () => {
        if (!user) return;
        setIsFetching(true);
        setFetchError(null);
        try {
            const token =
                typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
            const res = await axios.get(`${API_BASE_URL}/api/user/vera-points`, {
                withCredentials: true,
                headers: token ? { Authorization: `Bearer ${token}` } : undefined,
            });

            if (res.data && res.data.success) {
                setPointsData({
                    points: Number(res.data.points ?? 0),
                    pendingAmount: Number(res.data.pendingAmount ?? 0),
                    attendancePoints: Number(res.data.attendancePoints ?? 0),
                    activityPoints: Number(res.data.activityPoints ?? 0),
                    attendanceRatio: Number(res.data.attendanceRatio ?? 0),
                    activityRatio: Number(res.data.activityRatio ?? 0),
                    isFrozen: Boolean(res.data.isFrozen),
                });
            } else {
                setFetchError('포인트 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
            }
        } catch (err) {
            console.error('[RewardExchangePage] Failed to fetch /api/user/vera-points:', err);
            setFetchError('포인트 서버와의 통신이 일시적으로 지연되고 있습니다.');
        } finally {
            setIsFetching(false);
        }
    }, [user]);

    useEffect(() => {
        if (!authLoading && user) {
            void loadVeraPoints();
        }
    }, [authLoading, user, loadVeraPoints]);

    const estimatedKrw = Math.floor(pointsData.points / 10);

    return (
        <div className="min-h-screen bg-[#f0f4f8] text-[#1e293b]">
            <main className="max-w-6xl mx-auto px-3 sm:px-4 w-full py-6 sm:py-10 space-y-6">
                {/* 상단 네비게이션 및 히어로 */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <Link
                        href="/mypage"
                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#f0f4f8] text-xs font-extrabold text-slate-700 border border-white/80 shadow-[4px_4px_8px_rgba(163,177,198,0.4),-4px_-4px_8px_rgba(255,255,255,0.85)] hover:bg-white transition-colors"
                    >
                        <ArrowLeftIcon className="w-3.5 h-3.5" />
                        <span>마이페이지로 돌아가기</span>
                    </Link>

                    <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                        VERA POINT HUB · 10 VP = 1원 참고 기준
                    </span>
                </div>

                {/* 히어로 배너 */}
                <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-700 text-white px-6 sm:px-10 py-8 shadow-[8px_8px_20px_rgba(15,118,110,0.22)]">
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-14 -right-12 w-56 h-56 rounded-full bg-white/10"
                    />
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -bottom-20 -left-10 w-64 h-64 rounded-full bg-emerald-200/15"
                    />
                    <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                        <div className="space-y-2.5">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm text-xs font-bold">
                                <CoinIcon className="w-3.5 h-3.5" />
                                <span>베라포인트 리워드</span>
                            </span>
                            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                                베라포인트 리워드 센터
                            </h1>
                            <p className="text-emerald-50/95 text-xs sm:text-sm max-w-xl leading-relaxed">
                                출석 체크, 라운지 소통 및 포털 활동을 통해 적립된 실제 베라포인트(VP)
                                현황을 확인하고 리워드 교환 정책을 한눈에 살펴볼 수 있습니다.
                            </p>
                        </div>

                        {user && (
                            <div className="shrink-0 rounded-2xl bg-white/15 border border-white/25 backdrop-blur-sm px-5 py-4 min-w-[210px]">
                                <span className="text-[11px] font-bold text-emerald-100 block">
                                    현재 보유 베라포인트
                                </span>
                                <div className="text-2xl sm:text-3xl font-black font-mono mt-1 tabular-nums">
                                    {isFetching ? '...' : `${pointsData.points.toLocaleString()} VP`}
                                </div>
                                <span className="text-[11px] text-emerald-100/90 mt-1 block">
                                    참고 환산 가치 약 {estimatedKrw.toLocaleString()}원
                                </span>
                            </div>
                        )}
                    </div>
                </section>

                {/* 상태별 본문 */}
                {authLoading ? (
                    <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                        {[0, 1, 2, 3].map((idx) => (
                            <div
                                key={idx}
                                className="h-28 rounded-3xl bg-[#f0f4f8] border border-white/80 shadow-[6px_6px_12px_rgba(163,177,198,0.35),-6px_-6px_12px_rgba(255,255,255,0.85)] animate-pulse"
                            />
                        ))}
                    </section>
                ) : !user ? (
                    <section className="rounded-3xl bg-[#f0f4f8] border border-white/80 shadow-[6px_6px_12px_rgba(163,177,198,0.4),-6px_-6px_12px_rgba(255,255,255,0.85)] p-8 sm:p-10 text-center space-y-4">
                        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#e8edf2] shadow-[inset_3px_3px_6px_rgba(163,177,198,0.35),inset_-3px_-3px_6px_rgba(255,255,255,0.8)] flex items-center justify-center text-emerald-600">
                            <CoinIcon className="w-7 h-7" />
                        </div>
                        <div className="space-y-1.5">
                            <h2 className="text-lg font-black text-[#1e293b]">
                                로그인 후 내 베라포인트를 확인할 수 있습니다
                            </h2>
                            <p className="text-xs sm:text-sm text-slate-600">
                                보유 포인트 잔액과 정산 대기 내역은 회원 계정과 연동되어 안전하게 조회됩니다.
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                            <Link
                                href="/login?redirect=/reward/exchange"
                                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold shadow-sm transition-colors"
                            >
                                로그인하기
                            </Link>
                            <Link
                                href="/mypage"
                                className="px-5 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs sm:text-sm font-bold transition-colors"
                            >
                                마이페이지
                            </Link>
                        </div>
                    </section>
                ) : (
                    <>
                        {fetchError && (
                            <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-800">
                                <span className="font-semibold">{fetchError}</span>
                                <button
                                    type="button"
                                    onClick={() => void loadVeraPoints()}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
                                >
                                    <RefreshIcon className="w-3.5 h-3.5" />
                                    <span>다시 불러오기</span>
                                </button>
                            </div>
                        )}

                        {pointsData.isFrozen && (
                            <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs font-semibold text-amber-900">
                                현재 계정의 포인트 출금 및 교환 기능이 일시 제한된 상태입니다. 관리자에게 문의해 주세요.
                            </div>
                        )}

                        {/* 실데이터 4종 요약 카드 */}
                        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className="rounded-3xl bg-[#f0f4f8] border border-white/80 shadow-[6px_6px_12px_rgba(163,177,198,0.4),-6px_-6px_12px_rgba(255,255,255,0.85)] p-5 space-y-1.5">
                                <span className="text-[11px] font-bold text-amber-700 block">
                                    가용 베라포인트
                                </span>
                                <div className="text-xl sm:text-2xl font-black font-mono text-[#1e293b] tabular-nums">
                                    {pointsData.points.toLocaleString()} VP
                                </div>
                                <span className="text-[11px] text-slate-500 block">
                                    참고 환산 약 {estimatedKrw.toLocaleString()}원
                                </span>
                            </div>

                            <div className="rounded-3xl bg-[#f0f4f8] border border-white/80 shadow-[6px_6px_12px_rgba(163,177,198,0.4),-6px_-6px_12px_rgba(255,255,255,0.85)] p-5 space-y-1.5">
                                <span className="text-[11px] font-bold text-emerald-700 block">
                                    정산 대기 금액
                                </span>
                                <div className="text-xl sm:text-2xl font-black font-mono text-[#1e293b] tabular-nums">
                                    {pointsData.pendingAmount.toLocaleString()} 원
                                </div>
                                <span className="text-[11px] text-slate-500 block">
                                    실시간 원장 기준
                                </span>
                            </div>

                            <div className="rounded-3xl bg-[#f0f4f8] border border-white/80 shadow-[6px_6px_12px_rgba(163,177,198,0.4),-6px_-6px_12px_rgba(255,255,255,0.85)] p-5 space-y-1.5">
                                <span className="text-[11px] font-bold text-teal-700 block">
                                    출석 · 미션 적립
                                </span>
                                <div className="text-xl sm:text-2xl font-black font-mono text-[#1e293b] tabular-nums">
                                    {pointsData.attendancePoints.toLocaleString()} VP
                                </div>
                                <span className="text-[11px] text-slate-500 block">
                                    전체 활동 비중 {pointsData.attendanceRatio}%
                                </span>
                            </div>

                            <div className="rounded-3xl bg-[#f0f4f8] border border-white/80 shadow-[6px_6px_12px_rgba(163,177,198,0.4),-6px_-6px_12px_rgba(255,255,255,0.85)] p-5 space-y-1.5">
                                <span className="text-[11px] font-bold text-indigo-700 block">
                                    라운지 · 콘텐츠 활동
                                </span>
                                <div className="text-xl sm:text-2xl font-black font-mono text-[#1e293b] tabular-nums">
                                    {pointsData.activityPoints.toLocaleString()} VP
                                </div>
                                <span className="text-[11px] text-slate-500 block">
                                    전체 활동 비중 {pointsData.activityRatio}%
                                </span>
                            </div>
                        </section>

                        {/* 활동 기여도 비율 + 교환 상품 빈 상태(Empty State) */}
                        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            {/* 좌측: 적립 비중 그래프 */}
                            <div className="rounded-3xl bg-[#f0f4f8] border border-white/80 shadow-[6px_6px_12px_rgba(163,177,198,0.4),-6px_-6px_12px_rgba(255,255,255,0.85)] p-6 space-y-4">
                                <div className="flex items-center justify-between border-b border-slate-200/70 pb-3">
                                    <h2 className="text-sm font-black text-[#1e293b]">
                                        베라포인트 적립 구성
                                    </h2>
                                    <button
                                        type="button"
                                        onClick={() => void loadVeraPoints()}
                                        className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                                    >
                                        <RefreshIcon className="w-3.5 h-3.5" />
                                        <span>새로고침</span>
                                    </button>
                                </div>

                                <div className="space-y-3 bg-white/75 p-4 rounded-2xl shadow-[inset_2px_2px_5px_rgba(163,177,198,0.22),inset_-2px_-2px_5px_rgba(255,255,255,0.85)]">
                                    <div>
                                        <div className="flex justify-between text-xs font-bold text-slate-700 mb-1.5">
                                            <span>출석체크 &amp; 미션</span>
                                            <span className="font-mono tabular-nums">
                                                {pointsData.attendanceRatio}%
                                            </span>
                                        </div>
                                        <div className="w-full h-2.5 bg-slate-200/80 rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                                                style={{
                                                    width: `${Math.min(100, Math.max(0, pointsData.attendanceRatio))}%`,
                                                }}
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <div className="flex justify-between text-xs font-bold text-slate-700 mb-1.5">
                                            <span>소셜 라운지 &amp; 아지트 활동</span>
                                            <span className="font-mono tabular-nums">
                                                {pointsData.activityRatio}%
                                            </span>
                                        </div>
                                        <div className="w-full h-2.5 bg-slate-200/80 rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-indigo-500 rounded-full transition-all duration-300"
                                                style={{
                                                    width: `${Math.min(100, Math.max(0, pointsData.activityRatio))}%`,
                                                }}
                                            />
                                        </div>
                                    </div>
                                </div>

                                <p className="text-[11px] text-slate-500 leading-relaxed">
                                    아지트 내 게임 재화(아지트 골드, AG)와 포털 리워드용 베라포인트(VP)는
                                    원장 분리 정책에 따라 별도 관리됩니다.
                                </p>
                            </div>

                            {/* 우측 2컬럼: 리워드 교환 상품 Empty State */}
                            <div className="lg:col-span-2 rounded-3xl bg-[#f0f4f8] border border-white/80 shadow-[6px_6px_12px_rgba(163,177,198,0.4),-6px_-6px_12px_rgba(255,255,255,0.85)] p-6 sm:p-8 flex flex-col justify-between space-y-6">
                                <div className="flex items-center justify-between border-b border-slate-200/70 pb-3">
                                    <h2 className="text-sm sm:text-base font-black text-[#1e293b]">
                                        리워드 교환 상품 목록
                                    </h2>
                                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-200/80 text-slate-700">
                                        준비 중
                                    </span>
                                </div>

                                <div className="my-auto py-8 px-4 rounded-2xl bg-white/75 border border-dashed border-slate-300 text-center space-y-3">
                                    <div className="w-12 h-12 mx-auto rounded-2xl bg-[#e8edf2] shadow-[inset_2px_2px_5px_rgba(163,177,198,0.35),inset_-2px_-2px_5px_rgba(255,255,255,0.85)] flex items-center justify-center text-teal-600">
                                        <GiftIcon className="w-6 h-6" />
                                    </div>
                                    <h3 className="text-sm sm:text-base font-black text-[#1e293b]">
                                        현재 등록된 리워드 교환 상품이 없습니다.
                                    </h3>
                                    <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                                        실물 기프티콘·쿠폰 연동 및 정산 시스템을 안전하게 검수하고 있습니다.
                                        보유 중인 베라포인트는 계정에 그대로 안전하게 보관됩니다.
                                    </p>
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                                    <span className="text-[11px] text-slate-500">
                                        교환 상품이 등록되면 이 페이지에서 바로 신청하실 수 있습니다.
                                    </span>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Link
                                            href="/game"
                                            className="px-4 py-2 rounded-xl bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 border border-slate-200 transition-colors"
                                        >
                                            미니게임 허브
                                        </Link>
                                        <Link
                                            href="/lounge"
                                            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-extrabold text-white transition-colors"
                                        >
                                            소셜 라운지 가기
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        </section>
                    </>
                )}
            </main>
        </div>
    );
}
