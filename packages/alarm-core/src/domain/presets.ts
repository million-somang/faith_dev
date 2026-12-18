import type { AlarmPresetDefinition, AlarmPresetQuery } from '../types/alarm.types';
import { clampNumber, sanitizeText } from '../utils/sanitize';

export const QUICK_TIMER_PRESETS: readonly AlarmPresetDefinition[] = [
  // 업무·집중
  {
    key: 'meeting_5m',
    category: 'work',
    label: '회의 5분 전',
    shortLabel: '회의 5분 전',
    mode: 'timer',
    seconds: 300,
    badge: '5분',
  },
  {
    key: 'pitch_10m',
    category: 'work',
    label: '발표 10분 타이머',
    shortLabel: '발표 10분',
    mode: 'timer',
    seconds: 600,
    badge: '10분',
  },
  {
    key: 'stretch_50m',
    category: 'work',
    label: '거북목 스트레칭 50분',
    shortLabel: '거북목 50분',
    mode: 'timer',
    seconds: 3000,
    badge: '50분',
  },
  {
    key: 'offwork_1755',
    category: 'work',
    label: '퇴근 5분 전 알람',
    shortLabel: '퇴근 5분 전',
    mode: 'alarm',
    alarmTime: '17:55',
    badge: '17:55',
  },
  // 생활·수면
  {
    key: 'ramen_3m',
    category: 'life',
    label: '컵라면 3분',
    shortLabel: '컵라면 3분',
    mode: 'timer',
    seconds: 180,
    badge: '3분',
  },
  {
    key: 'egg_7m',
    category: 'life',
    label: '달걀 반숙 7분',
    shortLabel: '달걀 반숙 7분',
    mode: 'timer',
    seconds: 420,
    badge: '7분',
  },
  {
    key: 'powernap_20m',
    category: 'life',
    label: '파워냅 낮잠 20분',
    shortLabel: '낮잠 20분',
    mode: 'timer',
    seconds: 1200,
    badge: '20분',
  },
  {
    key: 'sleep_90m',
    category: 'life',
    label: '수면 1사이클 90분',
    shortLabel: '90분 수면',
    mode: 'timer',
    seconds: 5400,
    badge: '90분',
  },
];

const PRESET_ALIAS_MAP: Record<string, string> = {
  meeting: 'meeting_5m',
  meeting_5m: 'meeting_5m',
  pitch: 'pitch_10m',
  pitch_10m: 'pitch_10m',
  stretch: 'stretch_50m',
  stretch_50m: 'stretch_50m',
  offwork: 'offwork_1755',
  offwork_1755: 'offwork_1755',
  ramen: 'ramen_3m',
  ramen_3m: 'ramen_3m',
  egg: 'egg_7m',
  egg_7m: 'egg_7m',
  powernap: 'powernap_20m',
  powernap_20m: 'powernap_20m',
  nap: 'powernap_20m',
  sleep90: 'sleep_90m',
  sleep_90m: 'sleep_90m',
};

export function findPresetByKey(rawKey?: string | null): AlarmPresetDefinition | null {
  if (!rawKey) return null;
  const normalized = rawKey.trim().toLowerCase();
  const mappedKey = PRESET_ALIAS_MAP[normalized] || normalized;
  return QUICK_TIMER_PRESETS.find((item) => item.key === mappedKey) || null;
}

export function parseAlarmQuery(search: string): AlarmPresetQuery | null {
  if (!search) return null;
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);

  const rawMode = (params.get('mode') || '').trim().toLowerCase();
  const rawPreset = (params.get('preset') || '').trim();
  const rawSec = params.get('sec');
  const rawTime = (params.get('time') || '').trim();
  const rawLabel = params.get('label');
  const rawRing = (params.get('ring') || '').trim();
  const rawAction = (params.get('action') || '').trim().toLowerCase();
  const quick = params.get('quick') === '1';

  const hasMeaningfulParam =
    Boolean(rawMode) ||
    Boolean(rawPreset) ||
    Boolean(rawSec) ||
    Boolean(rawTime) ||
    Boolean(rawRing) ||
    quick;

  if (!hasMeaningfulParam) return null;

  let mode: AlarmPresetQuery['mode'] = 'alarm';
  if (rawMode === 'timer' || rawMode === 'focus' || rawMode === 'clock' || rawMode === 'alarm') {
    mode = rawMode;
  }

  let sec: number | undefined;
  if (rawSec !== null) {
    const parsed = Number(rawSec);
    if (Number.isFinite(parsed) && parsed > 0) {
      sec = Math.round(clampNumber(parsed, 10, 86400));
      if (!rawMode) mode = 'timer';
    }
  }

  const matchedPreset = findPresetByKey(rawPreset);
  if (matchedPreset) {
    if (!rawMode) mode = matchedPreset.mode;
    if (sec === undefined && matchedPreset.seconds) {
      sec = matchedPreset.seconds;
    }
  } else if (rawPreset.toLowerCase() === 'focus25') {
    mode = 'focus';
    sec = 1500;
  }

  const time = /^([01]\d|2[0-3]):([0-5]\d)$/.test(rawTime)
    ? rawTime
    : matchedPreset?.alarmTime;

  const label = rawLabel
    ? sanitizeText(rawLabel, 60)
    : matchedPreset?.label;

  const autoStartParam = params.get('autostart');
  const autoStart = autoStartParam === '1' || autoStartParam === 'true' || Boolean(matchedPreset && matchedPreset.mode === 'timer');

  const action: AlarmPresetQuery['action'] =
    rawAction === 'snooze' ? 'snooze' : rawAction === 'dismiss' ? 'dismiss' : undefined;

  return {
    mode,
    preset: matchedPreset?.key || (rawPreset || undefined),
    sec,
    time,
    label,
    autoStart,
    ringId: rawRing ? sanitizeText(rawRing, 80) : undefined,
    quick: quick || Boolean(rawRing) || Boolean(matchedPreset) || Boolean(sec),
    action,
  };
}

export function buildAlarmPresetUrl(origin: string, query: AlarmPresetQuery): string {
  const safeOrigin = (origin || 'https://veranex.app').replace(/\/$/, '');
  const params = new URLSearchParams();
  params.set('mode', query.mode);
  if (query.preset) params.set('preset', query.preset);
  if (typeof query.sec === 'number' && Number.isFinite(query.sec)) {
    params.set('sec', String(Math.round(clampNumber(query.sec, 10, 86400))));
  }
  if (query.time) params.set('time', query.time);
  if (query.label) params.set('label', sanitizeText(query.label, 60));
  if (query.autoStart) params.set('autostart', '1');
  return `${safeOrigin}/apps/alarm?${params.toString()}`;
}
