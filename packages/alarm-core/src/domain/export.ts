import { pad2 } from '../time/timezone';
import type { FocusSessionRecord } from '../types/alarm.types';
import { escapeCsvCell, sanitizeText } from '../utils/sanitize';

const PHASE_LABEL_KO: Record<FocusSessionRecord['phase'], string> = {
  focus: '집중 세션',
  short_break: '짧은 휴식',
  long_break: '긴 휴식',
};

export function buildFocusHistoryCsv(records: readonly FocusSessionRecord[]): string {
  const header = ['날짜', '구분', '시간(분)', '연결 할 일', '탭 이탈 횟수', '완료 시각']
    .map(escapeCsvCell)
    .join(',');

  const rows = records.map((rec) => {
    const dt = new Date(rec.completedAtMs);
    const timeStr = `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())} ${pad2(dt.getHours())}:${pad2(dt.getMinutes())}`;
    return [
      escapeCsvCell(rec.dateIso),
      escapeCsvCell(PHASE_LABEL_KO[rec.phase]),
      escapeCsvCell(String(rec.durationMinutes)),
      escapeCsvCell(rec.todoLabel || '지정 없음'),
      escapeCsvCell(String(rec.tabLeaveCount)),
      escapeCsvCell(timeStr),
    ].join(',');
  });

  // UTF-8 BOM 포함하여 Excel 한글 깨짐 방지
  return `\uFEFF${[header, ...rows].join('\r\n')}`;
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const ICS_DAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const;

function toUtcIcsStamp(epochMs: number): string {
  const d = new Date(epochMs);
  return `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}T${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}${pad2(d.getUTCSeconds())}Z`;
}

export function buildAlarmIcs(alarm: {
  id: string;
  label: string;
  triggerAtMs: number;
  repeatDays: readonly number[];
  timezone: string;
}): string {
  const safeSummary = sanitizeText(alarm.label || '베라 알람', 80).replace(/[,;\\]/g, '\\$&');
  const startUtc = toUtcIcsStamp(alarm.triggerAtMs);
  const endUtc = toUtcIcsStamp(alarm.triggerAtMs + 5 * 60_000);
  const stampUtc = toUtcIcsStamp(Date.now());
  const uid = `${alarm.id.replace(/[^a-zA-Z0-9_-]/g, '')}@veranex.app`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//VeraNex//Vera Alarm//KO',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stampUtc}`,
    `DTSTART:${startUtc}`,
    `DTEND:${endUtc}`,
    `SUMMARY:[베라 알람] ${safeSummary}`,
    `DESCRIPTION:VeraNex 베라 알람에서 생성된 일정 알림 (${alarm.timezone})`,
  ];

  const validDays = [...new Set(alarm.repeatDays)]
    .filter((d) => d >= 0 && d <= 6)
    .sort((a, b) => a - b);

  if (validDays.length > 0) {
    lines.push(`RRULE:FREQ=WEEKLY;BYDAY=${validDays.map((d) => ICS_DAY_CODES[d]).join(',')}`);
  }

  lines.push(
    'BEGIN:VALARM',
    'TRIGGER:-PT0M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${safeSummary}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  );

  return `${lines.join('\r\n')}\r\n`;
}
