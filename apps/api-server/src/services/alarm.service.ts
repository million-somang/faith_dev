import crypto from 'node:crypto';
import webpush from 'web-push';
import { pool } from '@faithportal/database';
import { PushService } from './push.service.js';
import type {
  AlarmDueJoinRow,
  AlarmMissionType,
  AlarmPushSubscribeRequest,
  AlarmScheduleDTO,
  AlarmScheduleMode,
  AlarmScheduleRow,
  AlarmScheduleUpsertRequest,
  AlarmSubscriptionRow,
  AlarmWakeCheckRequest,
} from '../types/alarm.types.js';

const MAX_ACTIVE_SCHEDULES_PER_GUEST = 30;
const TEST_PUSH_WINDOW_MS = 60_000;
const TEST_PUSH_MAX_PER_WINDOW = 3;

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export class AlarmServiceError extends Error {
  public readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

function resolveSafeTimeZone(timeZone?: string): string {
  const candidate = (timeZone || '').trim() || 'Asia/Seoul';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: candidate }).format(new Date());
    return candidate;
  } catch {
    return 'Asia/Seoul';
  }
}

function getLocalParts(epochMs: number, timeZone: string): {
  hour: number;
  minute: number;
  weekday: number;
} {
  const safeTz = resolveSafeTimeZone(timeZone);
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: safeTz,
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    hour12: false,
  });
  const parts = formatter.formatToParts(new Date(epochMs));
  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = part.value;
    }
  }
  const rawHour = Number(map.hour || 0);
  return {
    hour: rawHour === 24 ? 0 : rawHour,
    minute: Number(map.minute || 0),
    weekday: WEEKDAY_MAP[map.weekday || ''] ?? 0,
  };
}

function computeNextRepeatTriggerMs(
  localHhmm: string,
  repeatDays: readonly number[],
  timeZone: string,
  nowMs: number
): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(localHhmm);
  if (!match || repeatDays.length === 0) return null;

  const targetH = Number(match[1]);
  const targetM = Number(match[2]);
  const allowedDays = new Set(repeatDays.filter((d) => d >= 0 && d <= 6));
  if (allowedDays.size === 0) return null;

  const baseMs = Math.floor(nowMs / 60_000) * 60_000 + 60_000;
  for (let dayOffset = 0; dayOffset <= 8; dayOffset += 1) {
    const roughMs = baseMs + dayOffset * 86_400_000;
    const roughParts = getLocalParts(roughMs, timeZone);
    const candidateMinDiff = (targetH - roughParts.hour) * 60 + (targetM - roughParts.minute);
    let finalMs = roughMs + candidateMinDiff * 60_000;

    const verified = getLocalParts(finalMs, timeZone);
    if (verified.hour !== targetH || verified.minute !== targetM) {
      finalMs += ((targetH - verified.hour) * 60 + (targetM - verified.minute)) * 60_000;
    }
    if (finalMs <= nowMs) continue;

    const finalParts = getLocalParts(finalMs, timeZone);
    if (allowedDays.has(finalParts.weekday)) {
      return finalMs;
    }
  }
  return null;
}

function parseRepeatDaysJson(raw: string): number[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((n) => Number(n))
      .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
  } catch {
    return [];
  }
}

function toScheduleDto(row: AlarmScheduleRow): AlarmScheduleDTO {
  return {
    id: Number(row.id),
    subscriptionId: Number(row.subscription_id),
    clientAlarmId: row.client_alarm_id ? String(row.client_alarm_id) : null,
    label: String(row.label),
    mode: row.mode,
    triggerAtMs: Number(row.trigger_at_ms),
    localHhmm: row.local_hhmm ? String(row.local_hhmm) : null,
    repeatDays: parseRepeatDaysJson(row.repeat_days_json || '[]'),
    timezone: String(row.timezone || 'Asia/Seoul'),
    missionType: row.mission_type || 'NONE',
    ttsEnabled: Number(row.tts_enabled) === 1,
    isActive: Number(row.is_active) === 1,
    status: row.status,
  };
}

function getPushStatusCode(err: unknown): number | undefined {
  if (err && typeof err === 'object' && 'statusCode' in err) {
    const code = (err as { statusCode?: unknown }).statusCode;
    return typeof code === 'number' ? code : undefined;
  }
  return undefined;
}

export class AlarmService {
  private static ensurePromise: Promise<void> | null = null;
  private static testPushHits = new Map<string, number[]>();

  static hashGuestToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken, 'utf8').digest('hex');
  }

  static getVapidPublicKey(): string {
    return PushService.getVapidPublicKey();
  }

  static async ensureAlarmTables(): Promise<void> {
    if (!this.ensurePromise) {
      this.ensurePromise = this.ensureAlarmTablesInternal().catch((err) => {
        this.ensurePromise = null;
        throw err;
      });
    }
    return this.ensurePromise;
  }

  private static async ensureAlarmTablesInternal(): Promise<void> {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS alarm_subscriptions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        guest_token_hash TEXT NOT NULL,
        endpoint TEXT NOT NULL UNIQUE,
        p256dh TEXT NOT NULL,
        auth TEXT NOT NULL,
        user_agent TEXT,
        timezone TEXT NOT NULL DEFAULT 'Asia/Seoul',
        is_deleted INTEGER NOT NULL DEFAULT 0,
        deleted_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS alarm_schedules (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        subscription_id INTEGER NOT NULL,
        user_id INTEGER,
        guest_token_hash TEXT NOT NULL,
        client_alarm_id TEXT,
        label TEXT NOT NULL,
        mode TEXT NOT NULL DEFAULT 'ALARM',
        trigger_at_ms INTEGER NOT NULL,
        local_hhmm TEXT,
        repeat_days_json TEXT NOT NULL DEFAULT '[]',
        timezone TEXT NOT NULL DEFAULT 'Asia/Seoul',
        mission_type TEXT NOT NULL DEFAULT 'NONE',
        tts_enabled INTEGER NOT NULL DEFAULT 0,
        followup_count INTEGER NOT NULL DEFAULT 0,
        is_active INTEGER NOT NULL DEFAULT 1,
        status TEXT NOT NULL DEFAULT 'PENDING',
        is_deleted INTEGER NOT NULL DEFAULT 0,
        deleted_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 기존 테이블에 followup_count 컬럼이 없으면 안전하게 추가
    const colRes = await pool.query(`PRAGMA table_info(alarm_schedules)`);
    const existingCols = new Set(
      (colRes.rows as Array<{ name?: unknown }>).map((r) => String(r.name || ''))
    );
    if (!existingCols.has('followup_count')) {
      await pool.query(
        `ALTER TABLE alarm_schedules ADD COLUMN followup_count INTEGER NOT NULL DEFAULT 0;`
      );
    }

    await pool
      .query(
        `CREATE INDEX IF NOT EXISTS idx_alarm_schedules_due ON alarm_schedules(status, is_active, is_deleted, trigger_at_ms);`
      )
      .catch(() => {});

    await pool
      .query(
        `CREATE INDEX IF NOT EXISTS idx_alarm_subs_guest ON alarm_subscriptions(guest_token_hash, is_deleted);`
      )
      .catch(() => {});

    await pool
      .query(
        `CREATE INDEX IF NOT EXISTS idx_alarm_sched_guest_client ON alarm_schedules(guest_token_hash, client_alarm_id, is_deleted);`
      )
      .catch(() => {});
  }

  static async upsertSubscription(
    guestTokenHash: string,
    payload: AlarmPushSubscribeRequest,
    userId: number | null
  ): Promise<{ subscriptionId: number }> {
    await this.ensureAlarmTables();
    const safeTz = resolveSafeTimeZone(payload.timezone);
    const safeUa = payload.userAgent ? payload.userAgent.trim().slice(0, 255) : null;

    await pool.query(
      `INSERT INTO alarm_subscriptions (
        user_id, guest_token_hash, endpoint, p256dh, auth, user_agent, timezone, is_deleted, deleted_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, 0, NULL, CURRENT_TIMESTAMP)
      ON CONFLICT (endpoint) DO UPDATE SET
        user_id = COALESCE(excluded.user_id, alarm_subscriptions.user_id),
        guest_token_hash = excluded.guest_token_hash,
        p256dh = excluded.p256dh,
        auth = excluded.auth,
        user_agent = excluded.user_agent,
        timezone = excluded.timezone,
        is_deleted = 0,
        deleted_at = NULL,
        updated_at = CURRENT_TIMESTAMP`,
      [
        userId,
        guestTokenHash,
        payload.endpoint,
        payload.keys.p256dh,
        payload.keys.auth,
        safeUa,
        safeTz,
      ]
    );

    const rowRes = await pool.query(
      `SELECT id FROM alarm_subscriptions WHERE endpoint = $1 LIMIT 1`,
      [payload.endpoint]
    );
    const row = rowRes.rows[0] as { id?: number } | undefined;
    if (!row || typeof row.id !== 'number') {
      throw new AlarmServiceError(500, '푸시 구독 식별자를 확인하지 못했습니다.');
    }
    return { subscriptionId: row.id };
  }

  static async softDeleteSubscription(
    guestTokenHash: string,
    endpoint: string
  ): Promise<{ unsubscribed: boolean }> {
    await this.ensureAlarmTables();
    const subRes = await pool.query(
      `SELECT id FROM alarm_subscriptions
       WHERE endpoint = $1 AND guest_token_hash = $2 AND is_deleted = 0
       LIMIT 1`,
      [endpoint, guestTokenHash]
    );
    const sub = subRes.rows[0] as { id?: number } | undefined;
    if (!sub || typeof sub.id !== 'number') {
      return { unsubscribed: true };
    }

    await this.softDeleteSubscriptionById(sub.id);
    return { unsubscribed: true };
  }

  private static async softDeleteSubscriptionById(subscriptionId: number): Promise<void> {
    await pool.query(
      `UPDATE alarm_subscriptions
       SET is_deleted = 1,
           deleted_at = CURRENT_TIMESTAMP,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [subscriptionId]
    );
    await pool.query(
      `UPDATE alarm_schedules
       SET is_deleted = 1,
           is_active = 0,
           status = 'CANCELLED',
           deleted_at = CURRENT_TIMESTAMP,
           updated_at = CURRENT_TIMESTAMP
       WHERE subscription_id = $1 AND is_deleted = 0`,
      [subscriptionId]
    );
  }

  private static async assertOwnedSubscription(
    guestTokenHash: string,
    subscriptionId: number
  ): Promise<AlarmSubscriptionRow> {
    const res = await pool.query(
      `SELECT id, user_id, guest_token_hash, endpoint, p256dh, auth, user_agent, timezone, is_deleted
       FROM alarm_subscriptions
       WHERE id = $1 AND guest_token_hash = $2 AND is_deleted = 0
       LIMIT 1`,
      [subscriptionId, guestTokenHash]
    );
    const sub = res.rows[0] as AlarmSubscriptionRow | undefined;
    if (!sub) {
      throw new AlarmServiceError(404, '유효한 푸시 구독 기기를 찾을 수 없습니다. 알림을 다시 켜주세요.');
    }
    return sub;
  }

  private static async softCancelPendingFollowups(
    guestTokenHash: string,
    clientAlarmId: string
  ): Promise<number> {
    const res = await pool.query(
      `UPDATE alarm_schedules
       SET is_deleted = 1,
           is_active = 0,
           status = 'CANCELLED',
           deleted_at = CURRENT_TIMESTAMP,
           updated_at = CURRENT_TIMESTAMP
       WHERE guest_token_hash = $1
         AND client_alarm_id = $2
         AND mode = 'ALARM_FOLLOWUP'
         AND is_deleted = 0
         AND status IN ('PENDING', 'SENDING')`,
      [guestTokenHash, clientAlarmId]
    );
    return res.rowCount;
  }

  /**
   * 사용자가 알람을 확인하거나 스누즈할 때 대기 중인 추격 재알림을 Soft Cancel 처리한다.
   */
  static async acknowledgeAlarm(
    guestTokenHash: string,
    clientAlarmId: string
  ): Promise<{ acknowledged: boolean; cancelledCount: number }> {
    await this.ensureAlarmTables();
    const cancelledCount = await this.softCancelPendingFollowups(guestTokenHash, clientAlarmId);
    return { acknowledged: true, cancelledCount };
  }

  static async listActiveSchedules(guestTokenHash: string): Promise<AlarmScheduleDTO[]> {
    await this.ensureAlarmTables();
    const res = await pool.query(
      `SELECT id, subscription_id, user_id, guest_token_hash, client_alarm_id, label, mode,
              trigger_at_ms, local_hhmm, repeat_days_json, timezone, mission_type,
              tts_enabled, followup_count, is_active, status, is_deleted
       FROM alarm_schedules
       WHERE guest_token_hash = $1
         AND is_deleted = 0
         AND status != 'CANCELLED'
         AND mode != 'ALARM_FOLLOWUP'
       ORDER BY trigger_at_ms ASC
       LIMIT 100`,
      [guestTokenHash]
    );
    return (res.rows as AlarmScheduleRow[]).map(toScheduleDto);
  }

  static async upsertSchedule(
    guestTokenHash: string,
    payload: AlarmScheduleUpsertRequest,
    userId: number | null
  ): Promise<{ scheduleId: number }> {
    await this.ensureAlarmTables();
    await this.assertOwnedSubscription(guestTokenHash, payload.subscriptionId);

    const safeTz = resolveSafeTimeZone(payload.timezone);
    const repeatJson = JSON.stringify(
      [...new Set(payload.repeatDays)].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort((a, b) => a - b)
    );
    const ttsFlag = payload.ttsEnabled ? 1 : 0;
    const activeFlag = payload.isActive ? 1 : 0;
    const nextStatus = payload.isActive ? 'PENDING' : 'CANCELLED';

    const existingRes = await pool.query(
      `SELECT id FROM alarm_schedules
       WHERE guest_token_hash = $1
         AND client_alarm_id = $2
         AND mode != 'ALARM_FOLLOWUP'
         AND is_deleted = 0
       LIMIT 1`,
      [guestTokenHash, payload.clientAlarmId]
    );
    const existing = existingRes.rows[0] as { id?: number } | undefined;

    if (existing && typeof existing.id === 'number') {
      await pool.query(
        `UPDATE alarm_schedules
         SET subscription_id = $1,
             user_id = COALESCE($2, user_id),
             label = $3,
             mode = $4,
             trigger_at_ms = $5,
             local_hhmm = $6,
             repeat_days_json = $7,
             timezone = $8,
             mission_type = $9,
             tts_enabled = $10,
             is_active = $11,
             status = $12,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $13 AND guest_token_hash = $14`,
        [
          payload.subscriptionId,
          userId,
          payload.label,
          payload.mode,
          payload.triggerAtMs,
          payload.localHhmm,
          repeatJson,
          safeTz,
          payload.missionType,
          ttsFlag,
          activeFlag,
          nextStatus,
          existing.id,
          guestTokenHash,
        ]
      );
      await this.softCancelPendingFollowups(guestTokenHash, payload.clientAlarmId);
      return { scheduleId: existing.id };
    }

    const countRes = await pool.query(
      `SELECT COUNT(*) AS cnt FROM alarm_schedules
       WHERE guest_token_hash = $1
         AND is_deleted = 0
         AND status = 'PENDING'
         AND is_active = 1
         AND mode != 'ALARM_FOLLOWUP'`,
      [guestTokenHash]
    );
    const countRow = countRes.rows[0] as { cnt?: number } | undefined;
    if (Number(countRow?.cnt || 0) >= MAX_ACTIVE_SCHEDULES_PER_GUEST) {
      throw new AlarmServiceError(400, `기기당 활성 알람 예약은 최대 ${MAX_ACTIVE_SCHEDULES_PER_GUEST}개까지 등록할 수 있습니다.`);
    }

    const insertRes = await pool.query(
      `INSERT INTO alarm_schedules (
        subscription_id, user_id, guest_token_hash, client_alarm_id, label, mode,
        trigger_at_ms, local_hhmm, repeat_days_json, timezone, mission_type,
        tts_enabled, is_active, status, is_deleted
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, 0)`,
      [
        payload.subscriptionId,
        userId,
        guestTokenHash,
        payload.clientAlarmId,
        payload.label,
        payload.mode,
        payload.triggerAtMs,
        payload.localHhmm,
        repeatJson,
        safeTz,
        payload.missionType,
        ttsFlag,
        activeFlag,
        nextStatus,
      ]
    );

    await this.softCancelPendingFollowups(guestTokenHash, payload.clientAlarmId);
    return { scheduleId: Number(insertRes.lastInsertRowid) };
  }

  static async cancelSchedule(
    guestTokenHash: string,
    scheduleId: number
  ): Promise<{ cancelled: boolean }> {
    await this.ensureAlarmTables();
    const targetRes = await pool.query(
      `SELECT client_alarm_id FROM alarm_schedules
       WHERE id = $1 AND guest_token_hash = $2 AND is_deleted = 0
       LIMIT 1`,
      [scheduleId, guestTokenHash]
    );
    const targetRow = targetRes.rows[0] as { client_alarm_id?: string | null } | undefined;
    if (!targetRow) {
      throw new AlarmServiceError(404, '취소할 예약 알람을 찾을 수 없습니다.');
    }

    const res = await pool.query(
      `UPDATE alarm_schedules
       SET is_deleted = 1,
           is_active = 0,
           status = 'CANCELLED',
           deleted_at = CURRENT_TIMESTAMP,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND guest_token_hash = $2 AND is_deleted = 0`,
      [scheduleId, guestTokenHash]
    );
    if (res.rowCount === 0) {
      throw new AlarmServiceError(404, '취소할 예약 알람을 찾을 수 없습니다.');
    }
    if (targetRow.client_alarm_id) {
      await this.softCancelPendingFollowups(guestTokenHash, String(targetRow.client_alarm_id));
    }
    return { cancelled: true };
  }

  static async createWakeCheck(
    guestTokenHash: string,
    payload: AlarmWakeCheckRequest,
    userId: number | null
  ): Promise<{ scheduleId: number }> {
    await this.ensureAlarmTables();
    await this.assertOwnedSubscription(guestTokenHash, payload.subscriptionId);

    const safeTz = resolveSafeTimeZone(payload.timezone);
    const triggerAtMs = Date.now() + payload.delayMinutes * 60_000;
    const mission: AlarmMissionType = payload.missionType || 'NONE';

    const insertRes = await pool.query(
      `INSERT INTO alarm_schedules (
        subscription_id, user_id, guest_token_hash, client_alarm_id, label, mode,
        trigger_at_ms, local_hhmm, repeat_days_json, timezone, mission_type,
        tts_enabled, is_active, status, is_deleted
      ) VALUES ($1, $2, $3, $4, $5, 'WAKE_CHECK', $6, NULL, '[]', $7, $8, 0, 1, 'PENDING', 0)`,
      [
        payload.subscriptionId,
        userId,
        guestTokenHash,
        `wake-check-${Date.now()}`,
        payload.label,
        triggerAtMs,
        safeTz,
        mission,
      ]
    );
    return { scheduleId: Number(insertRes.lastInsertRowid) };
  }

  static async sendTestPush(
    guestTokenHash: string,
    subscriptionId: number
  ): Promise<{ sent: boolean }> {
    await this.ensureAlarmTables();
    const now = Date.now();
    const recent = (this.testPushHits.get(guestTokenHash) || []).filter(
      (ts) => now - ts < TEST_PUSH_WINDOW_MS
    );
    if (recent.length >= TEST_PUSH_MAX_PER_WINDOW) {
      throw new AlarmServiceError(429, '테스트 푸시 요청이 너무 많습니다. 1분 후 다시 시도해 주세요.');
    }
    recent.push(now);
    this.testPushHits.set(guestTokenHash, recent);

    const sub = await this.assertOwnedSubscription(guestTokenHash, subscriptionId);
    const payloadStr = JSON.stringify({
      title: '🔔 [베라 알람] 백그라운드 푸시 테스트',
      body: '브라우저를 닫은 상태에서도 이 알림이 정상 수신됩니다.',
      url: '/app/alarm/?quick=1',
      icon: '/logo-192.png',
      badge: '/logo-192.png',
      tag: `vera-alarm-test-${sub.id}`,
      silent: false,
      renotify: true,
      requireInteraction: false,
      vibrate: [200, 100, 200],
      category: 'alarm_test',
    });

    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        },
        payloadStr,
        { TTL: 60, urgency: 'high' }
      );
      return { sent: true };
    } catch (err: unknown) {
      const code = getPushStatusCode(err);
      if (code === 410 || code === 404) {
        await this.softDeleteSubscriptionById(sub.id);
        throw new AlarmServiceError(410, '만료된 푸시 구독입니다. 알림을 다시 켜주세요.');
      }
      throw new AlarmServiceError(502, '푸시 발송에 실패했습니다. 잠시 후 다시 시도해 주세요.');
    }
  }

  static async processDueSchedules(): Promise<void> {
    await this.ensureAlarmTables();
    const nowMs = Date.now();

    // 2분 이상 SENDING 상태에 고착된 스케줄을 PENDING으로 자동 복구
    await pool.query(
      `UPDATE alarm_schedules
       SET status = 'PENDING',
           updated_at = CURRENT_TIMESTAMP
       WHERE status = 'SENDING'
         AND is_deleted = 0
         AND (updated_at IS NULL OR updated_at <= datetime('now', '-2 minutes'))`
    );

    const dueRes = await pool.query(
      `SELECT s.id, s.subscription_id, s.user_id, s.guest_token_hash, s.client_alarm_id,
              s.label, s.mode, s.trigger_at_ms, s.local_hhmm, s.repeat_days_json,
              s.timezone, s.mission_type, s.tts_enabled, s.followup_count,
              sub.endpoint, sub.p256dh, sub.auth
       FROM alarm_schedules s
       JOIN alarm_subscriptions sub ON sub.id = s.subscription_id
       WHERE s.status = 'PENDING'
         AND s.is_active = 1
         AND s.is_deleted = 0
         AND sub.is_deleted = 0
         AND s.trigger_at_ms <= $1
       ORDER BY s.trigger_at_ms ASC
       LIMIT 50`,
      [nowMs]
    );

    const rows = dueRes.rows as AlarmDueJoinRow[];
    if (rows.length === 0) return;

    for (const row of rows) {
      const claimRes = await pool.query(
        `UPDATE alarm_schedules
         SET status = 'SENDING', updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 AND status = 'PENDING' AND is_deleted = 0`,
        [row.id]
      );
      if (claimRes.rowCount !== 1) continue;

      const modePrefix =
        row.mode === 'ALARM_FOLLOWUP'
          ? `🔔 [알람 재알림 ${Number(row.followup_count || 1)}/3]`
          : row.mode === 'WAKE_CHECK'
            ? '☀️ [기상 재확인 체크]'
            : row.mode === 'TIMER'
              ? '⏱️ [베라 타이머 종료]'
              : '⏰ [베라 알람]';

      const targetUrl = row.client_alarm_id
        ? `/app/alarm/?ring=${encodeURIComponent(row.client_alarm_id)}&quick=1`
        : '/app/alarm/?quick=1';

      const payloadStr = JSON.stringify({
        title: `${modePrefix} ${row.label}`,
        body:
          row.mode === 'WAKE_CHECK'
            ? '지금 완전히 깨어나셨나요? 눌러서 기상 확인을 완료하세요.'
            : row.mode === 'ALARM_FOLLOWUP'
              ? '아직 알람이 해제되지 않았습니다. 알림을 눌러 알람을 확인하세요.'
              : '알림을 눌러 베라 알람을 확인하거나 해제 미션을 진행하세요.',
        url: targetUrl,
        icon: '/logo-192.png',
        badge: '/logo-192.png',
        tag: `vera-alarm-ring-${row.client_alarm_id || row.id}`,
        silent: false,
        renotify: true,
        requireInteraction: true,
        vibrate: [500, 200, 500, 200, 500, 200, 700],
        actions: [
          { action: 'dismiss', title: '열기 / 해제' },
          { action: 'snooze', title: '5분 스누즈' },
        ],
        category: 'alarm',
        data: {
          scheduleId: row.id,
          clientAlarmId: row.client_alarm_id,
          mode: row.mode,
          followupCount: Number(row.followup_count || 0),
        },
      });

      const repeatDays = parseRepeatDaysJson(row.repeat_days_json || '[]');

      try {
        await webpush.sendNotification(
          {
            endpoint: row.endpoint,
            keys: { p256dh: row.p256dh, auth: row.auth },
          },
          payloadStr,
          { TTL: 300, urgency: 'high' }
        );

        if (row.mode === 'ALARM') {
          const nextTriggerMs =
            row.local_hhmm && repeatDays.length > 0
              ? computeNextRepeatTriggerMs(row.local_hhmm, repeatDays, row.timezone, Date.now())
              : null;

          const updateRes =
            nextTriggerMs !== null
              ? await pool.query(
                  `UPDATE alarm_schedules
                   SET status = 'PENDING',
                       trigger_at_ms = $1,
                       updated_at = CURRENT_TIMESTAMP
                   WHERE id = $2 AND status = 'SENDING' AND is_deleted = 0`,
                  [nextTriggerMs, row.id]
                )
              : await pool.query(
                  `UPDATE alarm_schedules
                   SET status = 'SENT',
                       is_active = 0,
                       updated_at = CURRENT_TIMESTAMP
                   WHERE id = $1 AND status = 'SENDING' AND is_deleted = 0`,
                  [row.id]
                );

          // 발송 중 상태가 유지된 경우에만 기존 추격 행 정리 후 1분 뒤 1차 추격 재알림 예약
          if (updateRes.rowCount === 1 && row.client_alarm_id) {
            await this.softCancelPendingFollowups(row.guest_token_hash, row.client_alarm_id);
            await pool.query(
              `INSERT INTO alarm_schedules (
                subscription_id, user_id, guest_token_hash, client_alarm_id, label, mode,
                trigger_at_ms, local_hhmm, repeat_days_json, timezone, mission_type,
                tts_enabled, followup_count, is_active, status, is_deleted
              ) VALUES ($1, $2, $3, $4, $5, 'ALARM_FOLLOWUP', $6, NULL, '[]', $7, $8, $9, 1, 1, 'PENDING', 0)`,
              [
                row.subscription_id,
                row.user_id,
                row.guest_token_hash,
                row.client_alarm_id,
                row.label,
                Date.now() + 60_000,
                resolveSafeTimeZone(row.timezone),
                row.mission_type || 'NONE',
                row.tts_enabled,
              ]
            );
          }
        } else if (row.mode === 'ALARM_FOLLOWUP') {
          const count = Number(row.followup_count || 1);
          if (count < 3) {
            await pool.query(
              `UPDATE alarm_schedules
               SET status = 'PENDING',
                   followup_count = $1,
                   trigger_at_ms = $2,
                   updated_at = CURRENT_TIMESTAMP
               WHERE id = $3 AND status = 'SENDING' AND is_deleted = 0`,
              [count + 1, Date.now() + 60_000, row.id]
            );
          } else {
            await pool.query(
              `UPDATE alarm_schedules
               SET status = 'SENT',
                   is_active = 0,
                   updated_at = CURRENT_TIMESTAMP
               WHERE id = $1 AND status = 'SENDING' AND is_deleted = 0`,
              [row.id]
            );
          }
        } else {
          await pool.query(
            `UPDATE alarm_schedules
             SET status = 'SENT',
                 is_active = 0,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $1 AND status = 'SENDING' AND is_deleted = 0`,
            [row.id]
          );
        }
      } catch (err: unknown) {
        const statusCode = getPushStatusCode(err);
        if (statusCode === 410 || statusCode === 404) {
          await this.softDeleteSubscriptionById(row.subscription_id);
        } else {
          const nextTriggerMs =
            row.mode === 'ALARM' && row.local_hhmm && repeatDays.length > 0
              ? computeNextRepeatTriggerMs(row.local_hhmm, repeatDays, row.timezone, Date.now())
              : null;

          if (nextTriggerMs !== null) {
            await pool.query(
              `UPDATE alarm_schedules
               SET status = 'PENDING',
                   trigger_at_ms = $1,
                   updated_at = CURRENT_TIMESTAMP
               WHERE id = $2 AND status = 'SENDING' AND is_deleted = 0`,
              [nextTriggerMs, row.id]
            );
          } else {
            await pool.query(
              `UPDATE alarm_schedules
               SET status = 'FAILED', updated_at = CURRENT_TIMESTAMP
               WHERE id = $1 AND status = 'SENDING' AND is_deleted = 0`,
              [row.id]
            );
          }
        }
      }
    }
  }
}
