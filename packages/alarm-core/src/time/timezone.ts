export interface LocalTimeParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number; // 0(일)~6(토)
  dateIso: string; // YYYY-MM-DD
  hhmm: string;    // HH:mm
  minuteKey: string; // YYYY-MM-DD HH:mm
  koreanDateLabel: string;
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const WEEKDAY_KO = ['일', '월', '화', '수', '목', '금', '토'] as const;

export function pad2(num: number): string {
  return String(Math.floor(Math.max(0, num))).padStart(2, '0');
}

export function resolveSafeTimeZone(timeZone?: string): string {
  const candidate = (timeZone || '').trim() || 'Asia/Seoul';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: candidate }).format(new Date());
    return candidate;
  } catch {
    return 'Asia/Seoul';
  }
}

export function getLocalTimeParts(date: Date, timeZone = 'Asia/Seoul'): LocalTimeParts {
  const safeTz = resolveSafeTimeZone(timeZone);
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    weekday: 'short',
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = part.value;
    }
  }

  const year = Number(map.year || date.getFullYear());
  const month = Number(map.month || date.getMonth() + 1);
  const day = Number(map.day || date.getDate());
  const rawHour = Number(map.hour || 0);
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(map.minute || 0);
  const second = Number(map.second || 0);
  const weekday = WEEKDAY_MAP[map.weekday || ''] ?? date.getDay();

  const dateIso = `${year}-${pad2(month)}-${pad2(day)}`;
  const hhmm = `${pad2(hour)}:${pad2(minute)}`;
  const minuteKey = `${dateIso} ${hhmm}`;
  const koreanDateLabel = `${year}. ${pad2(month)}. ${pad2(day)} (${WEEKDAY_KO[weekday]})`;

  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    weekday,
    dateIso,
    hhmm,
    minuteKey,
    koreanDateLabel,
  };
}

export function formatClockDigital(date: Date, timeZone = 'Asia/Seoul'): {
  time24: string;
  time12: string;
  ampm: 'AM' | 'PM';
  seconds: string;
  dateLabel: string;
  tzShort: string;
} {
  const parts = getLocalTimeParts(date, timeZone);
  const ampm: 'AM' | 'PM' = parts.hour >= 12 ? 'PM' : 'AM';
  const hour12 = parts.hour % 12 === 0 ? 12 : parts.hour % 12;
  const safeTz = resolveSafeTimeZone(timeZone);
  const tzShort = safeTz === 'Asia/Seoul' ? 'KST' : safeTz;

  return {
    time24: `${pad2(parts.hour)}:${pad2(parts.minute)}:${pad2(parts.second)}`,
    time12: `${pad2(hour12)}:${pad2(parts.minute)}:${pad2(parts.second)}`,
    ampm,
    seconds: pad2(parts.second),
    dateLabel: `${parts.koreanDateLabel} · ${tzShort}`,
    tzShort,
  };
}

export function formatRemainingMs(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  if (hours > 0) {
    return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
  }
  return `${pad2(minutes)}:${pad2(seconds)}`;
}

export function formatRepeatDaysLabel(repeatDays: readonly number[]): string {
  if (repeatDays.length === 0) return '1회성';
  const sorted = [...new Set(repeatDays)].filter((d) => d >= 0 && d <= 6).sort((a, b) => a - b);
  if (sorted.length === 7) return '매일';
  if (sorted.length === 5 && sorted.join(',') === '1,2,3,4,5') return '평일';
  if (sorted.length === 2 && sorted.join(',') === '0,6') return '주말';
  return sorted.map((d) => WEEKDAY_KO[d]).join('·');
}

export function computeNextAlarmTriggerMs(
  hour: number,
  minute: number,
  repeatDays: readonly number[],
  timeZone = 'Asia/Seoul',
  nowMs = Date.now()
): number {
  const safeTz = resolveSafeTimeZone(timeZone);
  const targetH = Math.max(0, Math.min(23, Math.floor(hour)));
  const targetM = Math.max(0, Math.min(59, Math.floor(minute)));
  const allowedDays = new Set(repeatDays.filter((d) => d >= 0 && d <= 6));

  // 시작 기준: 다음 분 경계부터 최대 8일간 분 단위가 아닌 일/시간 단위로 탐색
  const baseMs = Math.floor(nowMs / 60_000) * 60_000 + 60_000;
  const nowParts = getLocalTimeParts(new Date(nowMs), safeTz);

  // 현재 로컬 시각과 목표 시각의 분 차이 계산 후 후보일별 보정 (DST 안전)
  for (let dayOffset = 0; dayOffset <= 8; dayOffset += 1) {
    const roughMs = baseMs + dayOffset * 86_400_000;
    const roughParts = getLocalTimeParts(new Date(roughMs), safeTz);

    const candidateMinDiff =
      (targetH - roughParts.hour) * 60 + (targetM - roughParts.minute);
    const candidateMs = roughMs + candidateMinDiff * 60_000;
    const verified = getLocalTimeParts(new Date(candidateMs), safeTz);

    // DST 경계 보정
    let finalMs = candidateMs;
    if (verified.hour !== targetH || verified.minute !== targetM) {
      const fixDiff = (targetH - verified.hour) * 60 + (targetM - verified.minute);
      finalMs = candidateMs + fixDiff * 60_000;
    }

    if (finalMs <= nowMs) {
      continue;
    }

    const finalParts = getLocalTimeParts(new Date(finalMs), safeTz);
    if (allowedDays.size === 0 || allowedDays.has(finalParts.weekday)) {
      return finalMs;
    }
  }

  // 안전 폴백 (도달하지 않아야 함)
  const fallbackMinutes =
    ((targetH - nowParts.hour) * 60 + (targetM - nowParts.minute) + 1440) % 1440 || 1440;
  return nowMs + fallbackMinutes * 60_000;
}
