import React, { useState } from 'react';
import { HeartHandshake, Sparkles, X } from 'lucide-react';
import { calculateCoupleMatch } from '../utils/sajuCalculator';
import type { SajuResult, CoupleMatchResult } from '../utils/sajuCalculator';

interface CoupleMatchModalProps {
  person1?: SajuResult;
  userSaju?: SajuResult;
  isOpen: boolean;
  onClose: () => void;
}

export default function CoupleMatchModal({
  person1,
  userSaju,
  isOpen,
  onClose,
}: CoupleMatchModalProps) {
  const mainUser = person1 || userSaju;
  const [partnerName, setPartnerName] = useState('');
  const [partnerGender, setPartnerGender] = useState<'M' | 'F'>(
    mainUser?.basic.gender === 'M' ? 'F' : 'M'
  );
  const [partnerBirth, setPartnerBirth] = useState('1996-07-15');
  const [partnerTime, setPartnerTime] = useState('unknown');
  const [partnerSolar, setPartnerSolar] = useState(true);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [matchResult, setMatchResult] = useState<CoupleMatchResult | null>(null);

  if (!isOpen || !mainUser) return null;

  const handleCalculate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerName.trim()) {
      alert('상대방의 이름을 입력해 주세요.');
      return;
    }

    setIsAnalyzing(true);
    setTimeout(() => {
      const res = calculateCoupleMatch(
        mainUser,
        partnerName.trim(),
        partnerGender,
        partnerBirth,
        partnerTime,
        partnerSolar
      );
      setMatchResult(res);
      setIsAnalyzing(false);
    }, 650);
  };

  const scoreRadius = 38;
  const scoreCircumference = 2 * Math.PI * scoreRadius;
  const scoreOffset = matchResult
    ? scoreCircumference * (1 - Math.min(100, Math.max(0, matchResult.totalScore)) / 100)
    : scoreCircumference;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-[#0E1629]/70 backdrop-blur-sm animate-fade-in">
      <div className="bg-[#F8F7F4] rounded-3xl max-w-[410px] w-full shadow-2xl border border-[#C9A24D]/35 max-h-[90vh] overflow-y-auto overflow-x-hidden">
        {/* 딥 네이비 상단 헤더 */}
        <div className="bg-gradient-to-r from-[#0E1629] to-[#17233E] text-white px-5 py-4 flex items-center justify-between border-b border-[#C9A24D]/25">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-[#C9A24D]/15 border border-[#C9A24D]/40 flex items-center justify-center">
              <HeartHandshake className="w-4 h-4 text-[#E5C77B]" />
            </span>
            <div>
              <h3 className="font-saju-serif text-base font-bold text-[#FCFBF7] leading-tight">
                2인 정밀 사주 궁합
              </h3>
              <p className="text-[11px] text-slate-300">
                오행 상호 보완도 및 일간 화합 분석
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="궁합 모달 닫기"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5">
          {!matchResult ? (
            <form onSubmit={handleCalculate} className="space-y-3.5">
              <div className="bg-white p-3.5 rounded-2xl border border-[#E6E2D8] text-xs text-slate-600 leading-relaxed">
                <strong className="text-[#0E1629]">{mainUser.basic.name}</strong> 님과
                상대방의 사주 원국 오행을 대조해 서로 부족한 기운을 채워주는 정도를
                분석합니다.
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  상대방 이름
                </label>
                <input
                  type="text"
                  value={partnerName}
                  onChange={(e) => setPartnerName(e.target.value)}
                  placeholder="예: 김민지"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD7CA] bg-white focus:outline-none focus:ring-2 focus:ring-[#C9A24D]/60 text-xs font-semibold text-slate-900"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    성별
                  </label>
                  <div className="grid grid-cols-2 gap-1 bg-[#EAE5D9] p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setPartnerGender('M')}
                      className={`py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                        partnerGender === 'M'
                          ? 'bg-[#0E1629] text-[#F5E6BE] shadow-xs'
                          : 'text-slate-600'
                      }`}
                    >
                      남성
                    </button>
                    <button
                      type="button"
                      onClick={() => setPartnerGender('F')}
                      className={`py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                        partnerGender === 'F'
                          ? 'bg-[#0E1629] text-[#F5E6BE] shadow-xs'
                          : 'text-slate-600'
                      }`}
                    >
                      여성
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    달력
                  </label>
                  <div className="grid grid-cols-2 gap-1 bg-[#EAE5D9] p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setPartnerSolar(true)}
                      className={`py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                        partnerSolar
                          ? 'bg-[#0E1629] text-[#F5E6BE] shadow-xs'
                          : 'text-slate-600'
                      }`}
                    >
                      양력
                    </button>
                    <button
                      type="button"
                      onClick={() => setPartnerSolar(false)}
                      className={`py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                        !partnerSolar
                          ? 'bg-[#0E1629] text-[#F5E6BE] shadow-xs'
                          : 'text-slate-600'
                      }`}
                    >
                      음력
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  상대방 생년월일
                </label>
                <input
                  type="date"
                  value={partnerBirth}
                  onChange={(e) => setPartnerBirth(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD7CA] bg-white focus:outline-none focus:ring-2 focus:ring-[#C9A24D]/60 text-xs font-semibold text-slate-900"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  태어난 시간 (선택)
                </label>
                <select
                  value={partnerTime}
                  onChange={(e) => setPartnerTime(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD7CA] bg-white focus:outline-none focus:ring-2 focus:ring-[#C9A24D]/60 text-xs font-semibold text-slate-900"
                >
                  <option value="unknown">시간 모름</option>
                  <option value="0">자시 (23:30 ~ 01:30)</option>
                  <option value="2">축시 (01:30 ~ 03:30)</option>
                  <option value="4">인시 (03:30 ~ 05:30)</option>
                  <option value="6">묘시 (05:30 ~ 07:30)</option>
                  <option value="8">진시 (07:30 ~ 09:30)</option>
                  <option value="10">사시 (09:30 ~ 11:30)</option>
                  <option value="12">오시 (11:30 ~ 13:30)</option>
                  <option value="14">미시 (13:30 ~ 15:30)</option>
                  <option value="16">신시 (15:30 ~ 17:30)</option>
                  <option value="18">유시 (17:30 ~ 19:30)</option>
                  <option value="20">술시 (19:30 ~ 21:30)</option>
                  <option value="22">해시 (21:30 ~ 23:30)</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={isAnalyzing}
                className="w-full py-3 bg-gradient-to-r from-[#D4AF5A] to-[#C9A24D] hover:brightness-105 text-[#0B1221] font-extrabold text-xs sm:text-sm rounded-xl transition-all shadow-md active:scale-[0.99] mt-1 cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" />
                <span>{isAnalyzing ? '오행 궁합 연산 중...' : '궁합 풀이 보기'}</span>
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              {/* 원형 스코어 링 결과 카드 */}
              <div className="bg-gradient-to-br from-[#0E1629] to-[#17233E] text-white p-5 rounded-2xl border border-[#C9A24D]/40 text-center space-y-2.5">
                <span className="text-xs font-semibold text-slate-300 block">
                  {matchResult.person1Name} &amp; {matchResult.person2Name}
                </span>

                <div className="relative w-24 h-24 mx-auto flex items-center justify-center">
                  <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
                    <circle
                      cx="48"
                      cy="48"
                      r={scoreRadius}
                      fill="none"
                      stroke="rgba(255,255,255,0.12)"
                      strokeWidth="7"
                    />
                    <circle
                      cx="48"
                      cy="48"
                      r={scoreRadius}
                      fill="none"
                      stroke="#E5C77B"
                      strokeWidth="7"
                      strokeLinecap="round"
                      strokeDasharray={scoreCircumference}
                      strokeDashoffset={scoreOffset}
                      className="transition-all duration-700"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-saju-serif text-2xl font-bold text-[#F5E6BE] tabular-nums">
                      {matchResult.totalScore}
                    </span>
                    <span className="text-[10px] text-slate-300">점</span>
                  </div>
                </div>

                <span className="inline-block px-3.5 py-1 bg-[#C9A24D]/20 text-[#F5E6BE] border border-[#C9A24D]/45 text-xs font-bold rounded-full">
                  {matchResult.tierTitle}
                </span>
              </div>

              {/* 상호 보완도 게이지 */}
              <div className="bg-white p-3.5 rounded-2xl border border-[#E6E2D8] space-y-2">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-slate-700">오행 상호 보완율</span>
                  <span className="text-[#0E1629] font-mono tabular-nums">
                    {matchResult.complementRate}%
                  </span>
                </div>
                <div className="w-full h-2 bg-[#ECE8DE] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#1E6B52] to-[#C9A24D] rounded-full transition-all duration-700"
                    style={{ width: `${matchResult.complementRate}%` }}
                  />
                </div>
              </div>

              {/* 상세 해설 */}
              <div className="p-3.5 bg-white rounded-2xl border border-[#E6E2D8] space-y-1.5 text-xs leading-relaxed text-slate-700">
                <strong className="text-[#0E1629] font-bold block">케미스트리 분석</strong>
                <p>{matchResult.chemistryAnalysis}</p>
              </div>

              <div className="p-3.5 bg-[#FBF6EA] rounded-2xl border border-[#C9A24D]/45 space-y-1.5 text-xs leading-relaxed text-[#6E5015]">
                <strong className="font-bold block">조화로운 관계를 위한 조언</strong>
                <p>{matchResult.conflictAdvice}</p>
              </div>

              <button
                type="button"
                onClick={() => setMatchResult(null)}
                className="w-full py-2.5 bg-[#EAE5D9] hover:bg-[#DFD9CA] text-[#0E1629] font-bold text-xs rounded-xl transition-colors cursor-pointer"
              >
                다른 사람과 다시 비교하기
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
