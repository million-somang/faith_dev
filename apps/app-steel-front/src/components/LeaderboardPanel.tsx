import { Award, RefreshCw, Shield, Trophy } from 'lucide-react';
import type { MiniAppUser } from '@faithportal/mini-app-sdk';
import type { SteelFrontLeaderboardEntry } from '../types/steelFront';
import { maskEmail } from '../utils/security';

interface LeaderboardPanelProps {
  readonly entries: readonly SteelFrontLeaderboardEntry[];
  readonly isLoading: boolean;
  readonly error: string | null;
  readonly user: MiniAppUser | null;
  readonly bestWave: number;
  readonly bestScore: number;
  readonly onRefresh: () => void;
}

export function LeaderboardPanel({
  entries,
  isLoading,
  error,
  user,
  bestWave,
  bestScore,
  onRefresh,
}: LeaderboardPanelProps) {
  return (
    <div className="space-y-3">
      {/* 내 최고 기록 및 인증 상태 안내 */}
      <section className="bg-white rounded-3xl border border-[#EBE6DD] shadow-2xs p-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-black text-[#2D2A26]">전선 방어 명예의 전당</h2>
            <p className="text-[11px] text-[#7A756D]">
              {user
                ? `${maskEmail(user.email)} 계정으로 자동 기록 등록`
                : '비회원 모드: 로컬 최고 기록만 저장 (로그인 시 명예의 전당 등록)'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-xl bg-[#F7F4EE] border border-[#E5DDD0] text-[11px] font-mono-num font-black text-[#2D2A26]">
            내 최고: W{bestWave} · {bestScore.toLocaleString()}점
          </span>
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            aria-label="리더보드 새로고침"
            className="w-8 h-8 rounded-xl bg-[#F7F4EE] hover:bg-[#EFEAE1] border border-[#E5DDD0] flex items-center justify-center text-[#2D2A26] cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </section>

      {/* 리더보드 목록 (가짜 데이터 0건, 빈 목록 시 정직한 Empty State) */}
      <section className="bg-white rounded-3xl border border-[#EBE6DD] shadow-2xs p-4">
        {isLoading && entries.length === 0 ? (
          <div className="py-8 text-center space-y-2">
            <div className="w-8 h-8 mx-auto rounded-full border-2 border-indigo-600 border-t-transparent animate-spin" />
            <p className="text-xs font-bold text-[#7A756D]">명예의 전당 기록을 동기화하는 중...</p>
          </div>
        ) : error ? (
          <div className="py-6 text-center space-y-2">
            <p className="text-xs font-bold text-rose-700">{error}</p>
            <button
              type="button"
              onClick={onRefresh}
              className="px-3 py-1.5 rounded-xl bg-[#F7F4EE] border border-[#E5DDD0] text-xs font-black text-[#2D2A26] cursor-pointer"
            >
              다시 불러오기
            </button>
          </div>
        ) : entries.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-[#F7F4EE] border border-[#E5DDD0] flex items-center justify-center text-[#7A756D]">
              <Shield className="w-6 h-6" />
            </div>
            <p className="text-sm font-black text-[#2D2A26]">아직 등록된 기록이 없습니다.</p>
            <p className="text-xs text-[#7A756D]">
              VeraNex 로그인 후 스틸 프론트 작전을 완료하면 첫 번째 전선 수호자로 등재됩니다.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#EBE6DD]">
            {entries.map((entry) => (
              <div
                key={`${entry.rank}-${entry.created_at}-${entry.score}`}
                className="py-2.5 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-xl font-mono-num text-xs font-black flex items-center justify-center shrink-0 ${
                      entry.rank === 1
                        ? 'bg-amber-100 text-amber-900 border border-amber-300'
                        : entry.rank <= 3
                          ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                          : 'bg-[#F7F4EE] text-[#7A756D] border border-[#E5DDD0]'
                    }`}
                  >
                    {entry.rank === 1 ? <Award className="w-4 h-4" /> : entry.rank}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-black text-[#2D2A26] truncate">
                      {maskEmail(entry.email)}
                    </p>
                    <p className="text-[10px] font-bold text-[#7A756D]">
                      도달 W{entry.wave} · 격파 {entry.kills}기 ·{' '}
                      {entry.mapId === 'y-branch' ? 'Y-분기' : 'S-커브'}
                    </p>
                  </div>
                </div>
                <span className="font-mono-num text-xs font-black text-indigo-700 shrink-0">
                  {entry.score.toLocaleString()}점
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
