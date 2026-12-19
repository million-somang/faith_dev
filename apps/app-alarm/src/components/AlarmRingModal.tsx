import { useEffect, useMemo, useState } from 'react';
import { BellRing, CheckCircle2, Clock3, ShieldAlert } from 'lucide-react';
import {
  createMissionChallenge,
  validateTypingAnswer,
  type RingPayload,
} from '@faithportal/alarm-core';

interface AlarmRingModalProps {
  readonly ring: RingPayload | null;
  readonly onDismiss: () => void;
  readonly onSnooze: () => void;
}

export default function AlarmRingModal({
  ring,
  onDismiss,
  onSnooze,
}: AlarmRingModalProps) {
  const challenge = useMemo(
    () => (ring ? createMissionChallenge(ring.missionType) : null),
    [ring]
  );

  const [mathInputs, setMathInputs] = useState<string[]>(['', '', '']);
  const [typedPhrase, setTypedPhrase] = useState<string>('');
  const [memoryStep, setMemoryStep] = useState<number>(0);
  const [previewIdx, setPreviewIdx] = useState<number | null>(null);
  const [isShowingSequence, setIsShowingSequence] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setMathInputs(['', '', '']);
    setTypedPhrase('');
    setMemoryStep(0);
    setErrorMsg(null);
    setPreviewIdx(null);

    if (challenge?.kind !== 'MEMORY') {
      setIsShowingSequence(false);
      return;
    }

    setIsShowingSequence(true);
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    challenge.sequence.forEach((cellIdx, i) => {
      timers.push(
        setTimeout(() => {
          setPreviewIdx(cellIdx);
        }, i * 550 + 200)
      );
      timers.push(
        setTimeout(() => {
          setPreviewIdx(null);
          if (i === challenge.sequence.length - 1) {
            setIsShowingSequence(false);
          }
        }, i * 550 + 500)
      );
    });

    return () => {
      timers.forEach((t) => clearTimeout(t));
    };
  }, [challenge]);

  if (!ring) return null;

  const canSnooze = ring.maxSnoozeCount > 0 && ring.snoozeUsedCount < ring.maxSnoozeCount;

  const handleSubmitDismiss = () => {
    setErrorMsg(null);
    if (!challenge) {
      onDismiss();
      return;
    }

    if (challenge.kind === 'MATH') {
      const allCorrect = challenge.questions.every((q, idx) => {
        const val = Number((mathInputs[idx] || '').trim());
        return Number.isFinite(val) && val === q.answer;
      });
      if (!allCorrect) {
        setErrorMsg('암산 3문제의 정답을 정확히 입력해야 알람이 해제됩니다.');
        return;
      }
      onDismiss();
      return;
    }

    if (challenge.kind === 'TYPE') {
      if (!validateTypingAnswer(challenge.targetPhrase, typedPhrase)) {
        setErrorMsg('제시된 문장을 띄어쓰기까지 정확히 따라 입력해 주세요.');
        return;
      }
      onDismiss();
      return;
    }

    if (challenge.kind === 'MEMORY') {
      if (memoryStep < challenge.sequence.length) {
        setErrorMsg('기억한 순서대로 모든 타일을 터치해 주세요.');
      }
    }
  };

  const handleMemoryCellClick = (cellIdx: number) => {
    if (challenge?.kind !== 'MEMORY' || isShowingSequence) return;
    setErrorMsg(null);
    const expected = challenge.sequence[memoryStep];
    if (cellIdx === expected) {
      const nextStep = memoryStep + 1;
      setMemoryStep(nextStep);
      if (nextStep >= challenge.sequence.length) {
        onDismiss();
      }
    } else {
      setMemoryStep(0);
      setErrorMsg('순서가 틀렸습니다. 첫 번째 타일부터 다시 터치하세요.');
    }
  };

  const replayMemorySequence = () => {
    if (challenge?.kind !== 'MEMORY' || isShowingSequence) return;
    setMemoryStep(0);
    setErrorMsg(null);
    setIsShowingSequence(true);
    challenge.sequence.forEach((cellIdx, i) => {
      setTimeout(() => setPreviewIdx(cellIdx), i * 520 + 120);
      setTimeout(() => {
        setPreviewIdx(null);
        if (i === challenge.sequence.length - 1) setIsShowingSequence(false);
      }, i * 520 + 420);
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2D2A26]/45 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="알람 울림 및 해제"
    >
      {/* 광고 배치 절대 금지 안전 구역 */}
      <div className="w-full max-w-md bg-white rounded-3xl border border-[#EBE6DD] shadow-2xl p-5 space-y-4 animate-fade-in">
        <div className="flex items-center gap-3">
          <div className="relative flex items-center justify-center shrink-0">
            <span
              aria-hidden="true"
              className="absolute inset-0 rounded-2xl bg-indigo-400/35 animate-ripple pointer-events-none"
            />
            <div className="relative w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
              <BellRing className="w-6 h-6 animate-bell-shake" />
            </div>
          </div>
          <div className="min-w-0">
            <span className="inline-block text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 mb-0.5">
              {ring.kind === 'wake_check' ? '기상 재확인 체크' : ring.kind === 'timer' ? '타이머 완료' : '알람 울림 중'}
            </span>
            <h3 className="text-base font-black text-[#2D2A26] truncate">{ring.label}</h3>
          </div>
        </div>

        {challenge?.kind === 'MATH' && (
          <div className="bg-[#FAF8F5] rounded-2xl p-3.5 border border-[#EBE6DD] space-y-2.5">
            <p className="text-xs font-black text-[#2D2A26] flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-indigo-600" />
              <span>해제 미션: 암산 3문제 풀기</span>
            </p>
            <div className="space-y-2">
              {challenge.questions.map((q, idx) => (
                <div key={q.prompt} className="flex items-center justify-between gap-2">
                  <span className="text-sm font-black text-[#2D2A26] tabular-nums">{q.prompt}</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={mathInputs[idx] || ''}
                    onChange={(e) => {
                      const next = [...mathInputs];
                      next[idx] = e.target.value;
                      setMathInputs(next);
                    }}
                    placeholder="정답"
                    className="w-24 px-3 py-1.5 rounded-xl bg-white border border-[#DFD9CE] text-sm font-bold text-center tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {challenge?.kind === 'TYPE' && (
          <div className="bg-[#FAF8F5] rounded-2xl p-3.5 border border-[#EBE6DD] space-y-2.5">
            <p className="text-xs font-black text-[#2D2A26]">
              해제 미션: 아래 문장을 정확히 따라 쓰세요
            </p>
            <div className="p-2.5 rounded-xl bg-white border border-indigo-200 text-xs font-extrabold text-indigo-700 select-none">
              {challenge.targetPhrase}
            </div>
            <input
              type="text"
              value={typedPhrase}
              onPaste={(e) => e.preventDefault()}
              onChange={(e) => setTypedPhrase(e.target.value)}
              placeholder="위 문장을 직접 입력하세요"
              className="w-full px-3 py-2 rounded-xl bg-white border border-[#DFD9CE] text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        )}

        {challenge?.kind === 'MEMORY' && (
          <div className="bg-[#FAF8F5] rounded-2xl p-3.5 border border-[#EBE6DD] space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-black text-[#2D2A26]">
                {isShowingSequence
                  ? '반짝이는 순서를 기억하세요...'
                  : `기억한 순서대로 터치 (${memoryStep}/${challenge.sequence.length})`}
              </p>
              <button
                type="button"
                onClick={replayMemorySequence}
                disabled={isShowingSequence}
                className="text-[11px] font-bold text-indigo-600 hover:underline disabled:opacity-40 cursor-pointer"
              >
                다시 보기
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {Array.from({ length: 9 }, (_, cellIdx) => {
                const isLit = previewIdx === cellIdx;
                return (
                  <button
                    key={cellIdx}
                    type="button"
                    disabled={isShowingSequence}
                    onClick={() => handleMemoryCellClick(cellIdx)}
                    className={`h-12 rounded-xl font-black text-sm border transition-all cursor-pointer touch-manipulation ${
                      isLit
                        ? 'bg-indigo-600 text-white border-indigo-700 scale-95 shadow-md'
                        : 'bg-white text-[#2D2A26] border-[#EBE6DD] hover:bg-indigo-50 active:scale-95'
                    }`}
                  >
                    {cellIdx + 1}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {errorMsg && (
          <p className="text-xs font-bold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
            {errorMsg}
          </p>
        )}

        <div className="flex gap-2 pt-1">
          {canSnooze && (
            <button
              type="button"
              onClick={onSnooze}
              className="flex-1 py-3 px-3 rounded-2xl bg-[#FAF8F5] hover:bg-[#F2EDE4] border border-[#EBE6DD] text-xs font-black text-[#2D2A26] flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
            >
              <Clock3 className="w-4 h-4 text-amber-600" />
              <span>{ring.snoozeMinutes}분 스누즈</span>
            </button>
          )}
          {challenge?.kind !== 'MEMORY' && (
            <button
              type="button"
              onClick={handleSubmitDismiss}
              className="flex-[1.5] py-3 px-4 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-black shadow-sm flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{challenge ? '미션 완료 · 알람 끄기' : '알람 해제하기'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
