import { useState } from 'react';
import { Check, Copy, Share2, X } from 'lucide-react';
import type { SajuResult } from '../utils/sajuCalculator';

interface SajuShareModalProps {
  result?: SajuResult;
  saju?: SajuResult;
  isOpen: boolean;
  onClose: () => void;
}

export default function SajuShareModal({
  result,
  saju,
  isOpen,
  onClose,
}: SajuShareModalProps) {
  const mainSaju = result || saju;
  const [copied, setCopied] = useState(false);

  if (!isOpen || !mainSaju) return null;

  const shareUrl = window.location.href;
  const summaryText =
    `[베라 정통 만세력 & 사주 풀이]\n` +
    `• 이름: ${mainSaju.basic.name} 님\n` +
    `• 일주: ${mainSaju.pillars.day.gan}${mainSaju.pillars.day.ji} 일주 (${mainSaju.basic.zodiac})\n` +
    `• 오행 기운: ${mainSaju.elementsSummary.dominant} 주도 / ${mainSaju.elementsSummary.yongshin} 용신\n` +
    `• 직업 성향: ${mainSaju.businessWealth.typeTitle}\n` +
    `• 오늘의 행운 색상: ${mainSaju.microDaily.luckyColorName}\n` +
    `• 오늘의 행운 숫자: ${mainSaju.microDaily.luckyNumbers.join(', ')}\n\n` +
    `내 사주와 오행 확인하기: ${shareUrl}`;

  const handleCopy = () => {
    navigator.clipboard.writeText(summaryText).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0E1629]/70 backdrop-blur-sm animate-fade-in">
      <div className="bg-[#F8F7F4] rounded-3xl max-w-sm w-full p-5 shadow-2xl border border-[#C9A24D]/35">
        <div className="flex items-center justify-between pb-3 border-b border-[#E6E2D8] mb-4">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-[#9E7B2F]" />
            <h3 className="font-saju-serif text-base font-bold text-[#0E1629]">
              천문 사주 명함 공유
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="공유 모달 닫기"
            className="w-7 h-7 rounded-full bg-[#EAE5D9] hover:bg-[#DFD9CA] flex items-center justify-center text-slate-700 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 천문 사주 명함 카드 (Deep Celestial Navy + Gold) */}
        <div className="relative overflow-hidden p-5 bg-gradient-to-br from-[#0E1629] via-[#15213B] to-[#0B1221] text-white rounded-2xl border border-[#C9A24D]/45 mb-4 space-y-3.5 shadow-lg">
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <span className="text-[10px] font-bold tracking-widest text-[#E5C77B] uppercase">
              VERA MANSERYEOK
            </span>
            <span className="text-[11px] text-slate-300 font-semibold">
              {mainSaju.basic.zodiac}
            </span>
          </div>

          <div className="text-center py-0.5">
            <h4 className="font-saju-serif text-lg font-bold text-[#FCFBF7]">
              {mainSaju.basic.name} 님의 사주 명함
            </h4>
            <p className="text-xs text-[#E5C77B] font-semibold mt-0.5">
              {mainSaju.businessWealth.typeTitle}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 bg-white/[0.06] border border-white/10 p-3 rounded-xl text-xs">
            <div>
              <span className="text-slate-400 block text-[10px]">주도 오행</span>
              <strong className="text-white font-bold">
                {mainSaju.elementsSummary.dominant}
              </strong>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">용신 (도움 기운)</span>
              <strong className="text-[#F5E6BE] font-bold">
                {mainSaju.elementsSummary.yongshin}
              </strong>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">행운 색상</span>
              <strong className="text-white font-bold">
                {mainSaju.microDaily.luckyColorName}
              </strong>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">행운 숫자</span>
              <strong className="text-[#E5C77B] font-mono font-bold tabular-nums">
                {mainSaju.microDaily.luckyNumbers.join(', ')}
              </strong>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            onClick={handleCopy}
            className="w-full py-3 bg-gradient-to-r from-[#D4AF5A] to-[#C9A24D] hover:brightness-105 text-[#0B1221] font-extrabold text-xs rounded-xl shadow-sm transition-all cursor-pointer flex items-center justify-center gap-1.5"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>사주 요약이 복사되었습니다</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>공유 텍스트 복사하기</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 bg-[#EAE5D9] hover:bg-[#DFD9CA] text-[#0E1629] font-bold text-xs rounded-xl transition-colors cursor-pointer"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}
