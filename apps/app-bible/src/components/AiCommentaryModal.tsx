import { AlertCircle, BookOpen, RefreshCw, Sparkles, X } from 'lucide-react';
import type { BibleCommentaryData } from '../types/bible';

interface AiCommentaryModalProps {
  readonly open: boolean;
  readonly krRef: string;
  readonly enRef: string;
  readonly krText: string;
  readonly loading: boolean;
  readonly error: string | null;
  readonly data: BibleCommentaryData | null;
  readonly onRetry: () => void;
  readonly onClose: () => void;
}

export default function AiCommentaryModal({
  open,
  krRef,
  enRef,
  krText,
  loading,
  error,
  data,
  onRetry,
  onClose,
}: AiCommentaryModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2D2A26]/35 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="AI 성경 원어 해설"
    >
      <div className="w-full max-w-lg bg-white rounded-2xl border border-[#EBE6DD] shadow-xl overflow-hidden flex flex-col max-h-[86vh]">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#EBE6DD] bg-[#FAF8F5] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-center shrink-0">
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#2D2A26] truncate">
                AI 성경 원어 해설
              </h3>
              <p className="text-[10.5px] font-semibold text-[#6C655B] tabular-nums truncate">
                {krRef} · {enRef}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {data && (
              <span
                className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${
                  data.cached
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-indigo-50 border-indigo-200 text-indigo-700'
                }`}
              >
                {data.cached ? '캐시됨' : 'AI 분석'}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              className="p-1.5 rounded-lg hover:bg-white text-[#6C655B] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {/* 원문 요약 인용 */}
          <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#EBE6DD]">
            <p className="text-xs font-semibold text-[#2D2A26] leading-relaxed">{krText}</p>
          </div>

          {loading && (
            <div className="space-y-2.5 py-2" aria-busy="true">
              {[1, 2, 3, 4].map((idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl border border-[#EBE6DD] bg-white space-y-2 animate-pulse"
                >
                  <div className="h-3 w-28 bg-[#EBE6DD] rounded" />
                  <div className="h-3 w-full bg-[#F7F4EE] rounded" />
                  <div className="h-3 w-4/5 bg-[#F7F4EE] rounded" />
                </div>
              ))}
              <p className="text-center text-[11px] font-semibold text-[#6C655B]">
                정본 구절의 역사적 배경과 히브리어·헬라어 원어를 분석하고 있습니다...
              </p>
            </div>
          )}

          {!loading && error && (
            <div className="p-4 rounded-xl bg-rose-50/70 border border-rose-200 space-y-3 text-center">
              <div className="w-10 h-10 mx-auto rounded-full bg-white border border-rose-200 flex items-center justify-center text-rose-600">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-bold text-[#2D2A26]">
                  AI 해설을 불러오지 못했습니다
                </p>
                <p className="text-[11px] text-[#6C655B] leading-relaxed">{error}</p>
              </div>
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>다시 시도하기</span>
              </button>
            </div>
          )}

          {!loading && !error && data && (
            <div className="space-y-2.5">
              <section className="p-3.5 rounded-xl border border-[#EBE6DD] bg-white space-y-1">
                <h4 className="text-[11px] font-bold text-indigo-600 flex items-center gap-1">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>1. 쉬운 해설</span>
                </h4>
                <p className="text-xs text-[#2D2A26] leading-relaxed whitespace-pre-line">
                  {data.easyExplanation}
                </p>
              </section>

              <section className="p-3.5 rounded-xl border border-[#EBE6DD] bg-white space-y-1">
                <h4 className="text-[11px] font-bold text-[#2D2A26]">
                  2. 역사·문화적 배경
                </h4>
                <p className="text-xs text-[#6C655B] leading-relaxed whitespace-pre-line">
                  {data.historicalBackground}
                </p>
              </section>

              <section className="p-3.5 rounded-xl border border-[#EBE6DD] bg-[#FAF8F5] space-y-1">
                <h4 className="text-[11px] font-bold text-indigo-700">
                  3. 히브리어 / 헬라어 원어 의미
                </h4>
                <p className="text-xs text-[#2D2A26] leading-relaxed whitespace-pre-line">
                  {data.originalMeaning}
                </p>
              </section>

              <section className="p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/50 space-y-1">
                <h4 className="text-[11px] font-bold text-indigo-700">
                  4. 오늘의 삶 적용
                </h4>
                <p className="text-xs text-[#2D2A26] leading-relaxed whitespace-pre-line">
                  {data.application}
                </p>
              </section>

              <p className="text-[10px] text-[#6C655B] text-right tabular-nums">
                참고용 AI 학습 해설 · 모델 {data.model}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
