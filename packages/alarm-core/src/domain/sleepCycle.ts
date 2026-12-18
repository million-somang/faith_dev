import { getLocalTimeParts, pad2 } from '../time/timezone';
import type { SleepCycleSuggestion } from '../types/alarm.types';

function formatHm(epochMs: number, timeZone: string): string {
  const parts = getLocalTimeParts(new Date(epochMs), timeZone);
  return `${pad2(parts.hour)}:${pad2(parts.minute)}`;
}

export function calculateWakeTimesFromNow(
  nowMs = Date.now(),
  fallAsleepMinutes = 14,
  timeZone = 'Asia/Seoul'
): SleepCycleSuggestion[] {
  const suggestions: SleepCycleSuggestion[] = [];

  // 20분 파워냅 (입면 시간 제외 즉시 낮잠 모드)
  const napMs = nowMs + 20 * 60_000;
  suggestions.push({
    cycles: 0,
    label: '파워냅 20분 (단기 회복)',
    durationMinutes: 20,
    targetTimeLabel: formatHm(napMs, timeZone),
    targetEpochMs: napMs,
    isPowerNap: true,
  });

  // 90분 수면 사이클 1~6주기
  const cycleCounts = [1, 3, 4, 5, 6];
  for (const cycles of cycleCounts) {
    const durationMinutes = cycles * 90 + Math.max(0, fallAsleepMinutes);
    const targetMs = nowMs + durationMinutes * 60_000;
    suggestions.push({
      cycles,
      label: `${cycles}사이클 (${Math.floor((cycles * 90) / 60)}시간 ${(cycles * 90) % 60}분 수면)`,
      durationMinutes,
      targetTimeLabel: formatHm(targetMs, timeZone),
      targetEpochMs: targetMs,
      isPowerNap: false,
    });
  }

  return suggestions;
}

export function calculateBedTimesForWake(
  wakeEpochMs: number,
  fallAsleepMinutes = 14,
  timeZone = 'Asia/Seoul'
): SleepCycleSuggestion[] {
  const cycleCounts = [6, 5, 4, 3];
  return cycleCounts.map((cycles) => {
    const durationMinutes = cycles * 90 + Math.max(0, fallAsleepMinutes);
    const bedMs = wakeEpochMs - durationMinutes * 60_000;
    return {
      cycles,
      label: `${cycles}사이클 취침 추천`,
      durationMinutes,
      targetTimeLabel: formatHm(bedMs, timeZone),
      targetEpochMs: bedMs,
      isPowerNap: false,
    };
  });
}
