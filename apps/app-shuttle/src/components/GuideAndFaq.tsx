import { useState } from 'react';
import { BarChart3, BookOpen, ChevronDown, HelpCircle, Medal, X } from 'lucide-react';
import type { ShuttleLeaderboardEntry, ShuttleLocalStats } from '../hooks/useShuttleGame';
import { maskEmail } from '../utils/security';

interface GuideAndFaqProps {
  readonly isReportOpen: boolean;
  readonly onCloseReport: () => void;
  readonly leaderboard: readonly ShuttleLeaderboardEntry[];
  readonly localStats: ShuttleLocalStats;
  readonly isLoggedIn: boolean;
}

const FAQ_ITEMS = [
  {
    q: '정류장 슬롯(4.0)은 어떻게 계산되나요?',
    a: '일반 셔틀(4인승)과 대형 리무진(8인승)은 1.0 슬롯, 소형 마이크로 카(2인승)는 0.5 슬롯(반 슬롯)을 차지합니다. 마이크로 카 2대는 정류장 1개 베이에 나란히 도킹할 수 있습니다.',
  },
  {
    q: '모든 차량이 바라보는 방향으로만 직진 출차하나요?',
    a: '네! 일반 셔틀, 마이크로 카, 대형 리무진 모두 앞머리 화살표가 가리키는 방향으로만 직진 출차합니다. 앞에 다른 차량·조경 화분·닫힌 차단기·반대 일방통행이 있으면 출차할 수 없으니 앞쪽 차량이나 게이트를 먼저 비워주세요.',
  },
  {
    q: '물음표(?) 미스터리 승객은 언제 공개되나요?',
    a: '바로 앞 승객이 탑승을 마치고 물음표 승객이 대기열 맨 앞(첫 번째 자리)으로 이동하는 순간 실제 색상과 기호가 공개됩니다. 모든 퍼즐은 추측 없이 풀 수 있도록 솔버 검증을 거칩니다.',
  },
  {
    q: '오늘의 출근길과 회원 랭킹 기준이 궁금해요.',
    a: '오늘의 출근길은 한국시간(KST) 자정마다 모든 사용자에게 동일한 1판을 제공합니다. 로그인 회원은 클리어 시 남은 정류장 슬롯이 많을수록, 그리고 클리어 시간이 빠를수록 상위 순위에 오릅니다.',
  },
] as const;

export function GuideAndFaq({
  isReportOpen,
  onCloseReport,
  leaderboard,
  localStats,
  isLoggedIn,
}: GuideAndFaqProps) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <>
      {/* 하단 자연 흐름 가이드 & FAQ (중첩 스크롤 없음) */}
      <section
        aria-label="베라 셔틀 플레이 가이드 및 자주 묻는 질문"
        className="w-full max-w-[450px] md:max-w-3xl lg:max-w-5xl mx-auto mt-4 space-y-3"
      >
        <div className="bg-white rounded-2xl p-4 border border-[#EBE6DD] shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-[#2D2A26] flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-indigo-600" />
              <span>베라 셔틀 배차 가이드 &amp; 공략</span>
            </h2>
            <span className="text-[10px] font-bold text-[#7A756D]">SOLVER VERIFIED</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs text-[#5C564E] leading-relaxed">
            <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#EBE6DD]">
              <div className="font-black text-[#2D2A26] mb-1">1. 방향성 직진 출차 &amp; 슬롯</div>
              <p className="text-[11px]">
                모든 차량은 앞머리 화살표 방향으로 직진 출차합니다. 일반 셔틀(4명·1.0칸), 대형 리무진(8명·1.0칸), 마이크로 카(2명·0.5칸)의 출차 순서를 전략적으로 조율하세요.
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#EBE6DD]">
              <div className="font-black text-[#2D2A26] mb-1">2. 일방통행 &amp; 버튼 게이트</div>
              <p className="text-[11px]">
                일방통행 화살표 타일은 표시된 방향으로만 통과하며, 버튼 스위치를 밟으며 출차하면 같은 색 차단기 게이트가 영구 개방됩니다.
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#EBE6DD]">
              <div className="font-black text-[#2D2A26] mb-1">3. 정직한 효율 랭킹</div>
              <p className="text-[11px]">
                클리어 순간 정류장에 남은 여유 슬롯이 많고 시간이 빠를수록 높은 효율 점수를 획득합니다. 비회원도 자유롭게 연습할 수 있습니다.
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-[#EBE6DD] shadow-2xs space-y-2">
          <h2 className="text-sm font-black text-[#2D2A26] flex items-center gap-1.5 mb-1">
            <HelpCircle className="w-4 h-4 text-cyan-700" />
            <span>자주 묻는 질문 (FAQ)</span>
          </h2>

          <div className="space-y-1.5">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openIdx === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-xl bg-[#FAF8F5] border border-[#EBE6DD] overflow-clip"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenIdx(isOpen ? null : idx)}
                    className="w-full px-3 py-2.5 text-left flex items-center justify-between gap-2 text-xs font-black text-[#2D2A26] cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#7A756D] shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-3 pb-3 text-[11px] text-[#5C564E] leading-relaxed border-t border-[#EBE6DD]/70 pt-2">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 기록 · 통계 리포트 모달 (data-screenshot-point="result") */}
      {isReportOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="베라 셔틀 기록 및 통계 리포트"
          className="fixed inset-0 z-[60] bg-[#2D2A26]/35 backdrop-blur-xs flex items-center justify-center p-4 select-none animate-fade-in"
        >
          <div
            data-screenshot-point="result"
            data-testid="stats-report-modal"
            className="w-full max-w-md bg-white rounded-3xl p-5 border-2 border-[#EBE6DD] shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#EBE6DD] pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center">
                  <BarChart3 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-[#2D2A26]">
                    베라 셔틀 기록 · 통계 리포트
                  </h3>
                  <p className="text-[10px] font-bold text-[#7A756D]">
                    {isLoggedIn ? '회원 동기화 통계 및 공식 랭킹' : '로컬 플레이 실적 및 실시간 랭킹'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseReport}
                aria-label="리포트 닫기"
                className="w-8 h-8 rounded-xl bg-[#F7F4EE] hover:bg-[#EFEAE1] border border-[#E5DDD0] flex items-center justify-center text-[#2D2A26] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 내 플레이 누적 실적 (정직한 실제 값, 가짜 데이터 0건) */}
            <div className="grid grid-cols-3 gap-2 bg-[#FAF8F5] p-3 rounded-2xl border border-[#EBE6DD] text-center">
              <div>
                <span className="text-[10px] font-bold text-[#7A756D] block">누적 완주</span>
                <span className="text-base font-black font-mono text-[#2D2A26]">
                  {localStats.totalClears}회
                </span>
              </div>
              <div className="border-x border-[#EBE6DD]">
                <span className="text-[10px] font-bold text-[#7A756D] block">최고 스테이지</span>
                <span className="text-base font-black font-mono text-indigo-700">
                  {localStats.bestStage > 0 ? `ST.${localStats.bestStage}` : '-'}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-[#7A756D] block">최고 잔여 슬롯</span>
                <span className="text-base font-black font-mono text-cyan-700">
                  {localStats.totalClears > 0
                    ? `${(localStats.bestRemainingHalfSlots / 2).toFixed(1)}/4.0`
                    : '-'}
                </span>
              </div>
            </div>

            {/* 실시간 리더보드 */}
            <div className="space-y-2">
              <div className="text-xs font-black text-[#2D2A26] flex items-center justify-between">
                <span>실시간 공식 효율 랭킹</span>
                <span className="text-[10px] font-bold text-[#7A756D]">실제 DB 기준</span>
              </div>

              {leaderboard.length === 0 ? (
                <div className="py-6 px-3 text-center bg-[#FAF8F5] rounded-2xl border border-dashed border-[#D9D1C3] space-y-1">
                  <Medal className="w-5 h-5 mx-auto text-amber-600" />
                  <p className="text-xs font-black text-[#2D2A26]">
                    아직 등록된 공식 랭킹 기록이 없습니다.
                  </p>
                  <p className="text-[11px] text-[#7A756D]">
                    {localStats.totalClears === 0
                      ? '첫 출차 작전을 완주하여 기록을 남겨보세요!'
                      : '로그인 후 클리어하면 공식 랭킹에 등재됩니다.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {leaderboard.slice(0, 5).map((entry) => (
                    <div
                      key={`${entry.rank}-${entry.email}`}
                      className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#EBE6DD] text-xs"
                    >
                      <span className="font-bold text-[#2D2A26]">
                        #{entry.rank} {maskEmail(entry.email)}
                      </span>
                      <span className="font-mono font-black text-cyan-700">
                        {(entry.remainingHalfSlots / 2).toFixed(1)}/4.0 ·{' '}
                        {(entry.clearTimeMs / 1000).toFixed(1)}초
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onCloseReport}
              className="w-full py-2.5 rounded-2xl bg-[#F7F4EE] hover:bg-[#EFEAE1] border border-[#E5DDD0] text-xs font-black text-[#2D2A26] cursor-pointer"
            >
              닫기
            </button>
          </div>
        </div>
      )}
    </>
  );
}
