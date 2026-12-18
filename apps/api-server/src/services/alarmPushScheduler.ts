import { AlarmService } from './alarm.service.js';

let isStarted = false;
let isTicking = false;
let startupTimer: ReturnType<typeof setTimeout> | null = null;
let tickInterval: ReturnType<typeof setInterval> | null = null;

async function runSchedulerTick(): Promise<void> {
  if (isTicking) return;
  isTicking = true;
  try {
    await AlarmService.processDueSchedules();
  } catch (err) {
    console.error('[AlarmPushScheduler] tick error:', err);
  } finally {
    isTicking = false;
  }
}

export function startAlarmPushScheduler(): void {
  if (isStarted) return;
  isStarted = true;

  // 서버 기동 10초 후 첫 틱 시작 (포트 4200 바인딩 및 헬스체크 블로킹 0)
  startupTimer = setTimeout(() => {
    startupTimer = null;
    void runSchedulerTick();
    tickInterval = setInterval(() => {
      void runSchedulerTick();
    }, 10_000);
  }, 10_000);
}

export function stopAlarmPushScheduler(): void {
  isStarted = false;
  if (startupTimer) {
    clearTimeout(startupTimer);
    startupTimer = null;
  }
  if (tickInterval) {
    clearInterval(tickInterval);
    tickInterval = null;
  }
}
