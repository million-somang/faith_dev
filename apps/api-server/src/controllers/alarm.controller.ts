import type { Context } from 'hono';
import { checkSession } from '../middleware/auth.js';
import { AlarmService, AlarmServiceError } from '../services/alarm.service.js';
import type {
  AlarmAckRequest,
  AlarmMissionType,
  AlarmPushSubscribeRequest,
  AlarmScheduleMode,
  AlarmScheduleUpsertRequest,
  AlarmWakeCheckRequest,
} from '../types/alarm.types.js';

const VALID_MODES = new Set<AlarmScheduleMode>(['ALARM', 'TIMER', 'WAKE_CHECK']);
const VALID_MISSIONS = new Set<AlarmMissionType>(['NONE', 'MATH', 'TYPE', 'MEMORY']);
const HTML_TAG_REGEX = /<[^>]*>/g;
const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F]/g;

function sanitizeLabel(raw: unknown, fallback = '베라 알람'): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .replace(HTML_TAG_REGEX, '')
    .replace(CONTROL_CHAR_REGEX, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return (cleaned || fallback).slice(0, 80);
}

function readGuestToken(c: Context): string | null {
  const raw = (c.req.header('x-alarm-guest-token') || c.req.header('X-Alarm-Guest-Token') || '').trim();
  if (raw.length < 16 || raw.length > 128) return null;
  if (!/^[a-zA-Z0-9._:-]+$/.test(raw)) return null;
  return raw;
}

function isValidHttpsEndpoint(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== 'string' || endpoint.length < 12 || endpoint.length > 1000) {
    return false;
  }
  try {
    const parsed = new URL(endpoint);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function handleError(c: Context, err: unknown) {
  if (err instanceof AlarmServiceError) {
    const status = err.statusCode as 400 | 401 | 403 | 404 | 410 | 429 | 500 | 502;
    return c.json(
      { success: false, error: { code: err.statusCode, message: err.message } },
      status
    );
  }
  console.error('[AlarmController] Unexpected error:', err);
  return c.json(
    { success: false, error: { code: 500, message: '서버 내부 오류가 발생했습니다.' } },
    500
  );
}

export class AlarmController {
  static async getVapidPublicKey(c: Context) {
    try {
      const publicKey = AlarmService.getVapidPublicKey();
      if (!publicKey) {
        return c.json(
          { success: false, error: { code: 503, message: '웹 푸시 키가 아직 초기화되지 않았습니다.' } },
          503
        );
      }
      return c.json({ success: true, data: { publicKey } });
    } catch (err) {
      return handleError(c, err);
    }
  }

  static async upsertSubscription(c: Context) {
    try {
      const rawToken = readGuestToken(c);
      if (!rawToken) {
        return c.json(
          { success: false, error: { code: 400, message: '유효한 기기 식별 토큰(X-Alarm-Guest-Token)이 필요합니다.' } },
          400
        );
      }

      const body = (await c.req.json().catch(() => null)) as Partial<AlarmPushSubscribeRequest> | null;
      if (
        !body ||
        !isValidHttpsEndpoint(body.endpoint) ||
        !body.keys ||
        typeof body.keys.p256dh !== 'string' ||
        body.keys.p256dh.length < 10 ||
        typeof body.keys.auth !== 'string' ||
        body.keys.auth.length < 6
      ) {
        return c.json(
          { success: false, error: { code: 400, message: '올바른 Web Push 구독 정보가 아닙니다.' } },
          400
        );
      }

      const sessionUser = await checkSession(c);
      const guestHash = AlarmService.hashGuestToken(rawToken);
      const data = await AlarmService.upsertSubscription(
        guestHash,
        {
          endpoint: body.endpoint,
          keys: { p256dh: body.keys.p256dh, auth: body.keys.auth },
          timezone: typeof body.timezone === 'string' ? body.timezone : 'Asia/Seoul',
          userAgent: typeof body.userAgent === 'string' ? body.userAgent : undefined,
        },
        sessionUser ? sessionUser.id : null
      );

      return c.json({ success: true, data });
    } catch (err) {
      return handleError(c, err);
    }
  }

  static async unsubscribe(c: Context) {
    try {
      const rawToken = readGuestToken(c);
      if (!rawToken) {
        return c.json(
          { success: false, error: { code: 400, message: '유효한 기기 식별 토큰이 필요합니다.' } },
          400
        );
      }
      const body = (await c.req.json().catch(() => null)) as { endpoint?: unknown } | null;
      if (!body || !isValidHttpsEndpoint(body.endpoint)) {
        return c.json(
          { success: false, error: { code: 400, message: '해제할 유효한 endpoint가 필요합니다.' } },
          400
        );
      }

      const guestHash = AlarmService.hashGuestToken(rawToken);
      const data = await AlarmService.softDeleteSubscription(guestHash, body.endpoint);
      return c.json({ success: true, data });
    } catch (err) {
      return handleError(c, err);
    }
  }

  static async listSchedules(c: Context) {
    try {
      const rawToken = readGuestToken(c);
      if (!rawToken) {
        return c.json(
          { success: false, error: { code: 400, message: '유효한 기기 식별 토큰이 필요합니다.' } },
          400
        );
      }
      const guestHash = AlarmService.hashGuestToken(rawToken);
      const schedules = await AlarmService.listActiveSchedules(guestHash);
      return c.json({ success: true, data: { schedules } });
    } catch (err) {
      return handleError(c, err);
    }
  }

  static async upsertSchedule(c: Context) {
    try {
      const rawToken = readGuestToken(c);
      if (!rawToken) {
        return c.json(
          { success: false, error: { code: 400, message: '유효한 기기 식별 토큰이 필요합니다.' } },
          400
        );
      }

      const body = (await c.req.json().catch(() => null)) as Partial<AlarmScheduleUpsertRequest> | null;
      if (!body) {
        return c.json(
          { success: false, error: { code: 400, message: '요청 본문이 비어 있습니다.' } },
          400
        );
      }

      const subscriptionId = Number(body.subscriptionId);
      const triggerAtMs = Number(body.triggerAtMs);
      const clientAlarmId = typeof body.clientAlarmId === 'string' ? body.clientAlarmId.trim().slice(0, 80) : '';
      const mode = body.mode as AlarmScheduleMode;
      const missionType = (body.missionType || 'NONE') as AlarmMissionType;

      if (
        !Number.isInteger(subscriptionId) ||
        subscriptionId <= 0 ||
        !clientAlarmId ||
        !Number.isFinite(triggerAtMs) ||
        triggerAtMs <= 0 ||
        !VALID_MODES.has(mode) ||
        !VALID_MISSIONS.has(missionType)
      ) {
        return c.json(
          { success: false, error: { code: 400, message: '알람 예약 필수 파라미터가 올바르지 않습니다.' } },
          400
        );
      }

      const repeatDays = Array.isArray(body.repeatDays)
        ? body.repeatDays.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)
        : [];

      const localHhmm =
        typeof body.localHhmm === 'string' && /^([01]\d|2[0-3]):([0-5]\d)$/.test(body.localHhmm)
          ? body.localHhmm
          : null;

      const sessionUser = await checkSession(c);
      const guestHash = AlarmService.hashGuestToken(rawToken);
      const data = await AlarmService.upsertSchedule(
        guestHash,
        {
          subscriptionId,
          clientAlarmId,
          label: sanitizeLabel(body.label, '베라 알람'),
          mode,
          triggerAtMs: Math.round(triggerAtMs),
          localHhmm,
          repeatDays,
          timezone: typeof body.timezone === 'string' ? body.timezone : 'Asia/Seoul',
          missionType,
          ttsEnabled: Boolean(body.ttsEnabled),
          isActive: body.isActive !== false,
        },
        sessionUser ? sessionUser.id : null
      );

      return c.json({ success: true, data });
    } catch (err) {
      return handleError(c, err);
    }
  }

  static async cancelSchedule(c: Context) {
    try {
      const rawToken = readGuestToken(c);
      if (!rawToken) {
        return c.json(
          { success: false, error: { code: 400, message: '유효한 기기 식별 토큰이 필요합니다.' } },
          400
        );
      }
      const scheduleId = Number(c.req.param('id'));
      if (!Number.isInteger(scheduleId) || scheduleId <= 0) {
        return c.json(
          { success: false, error: { code: 400, message: '유효한 예약 ID가 아닙니다.' } },
          400
        );
      }
      const guestHash = AlarmService.hashGuestToken(rawToken);
      const data = await AlarmService.cancelSchedule(guestHash, scheduleId);
      return c.json({ success: true, data });
    } catch (err) {
      return handleError(c, err);
    }
  }

  /**
   * 알람 울림 확인/스누즈 시 대기 중인 추격 재알림(ALARM_FOLLOWUP)을 중단한다.
   */
  static async acknowledgeSchedule(c: Context) {
    try {
      const rawToken = readGuestToken(c);
      if (!rawToken) {
        return c.json(
          { success: false, error: { code: 400, message: '유효한 기기 식별 토큰이 필요합니다.' } },
          400
        );
      }

      const body = (await c.req.json().catch(() => null)) as Partial<AlarmAckRequest> | null;
      const clientAlarmId =
        typeof body?.clientAlarmId === 'string' ? body.clientAlarmId.trim() : '';

      if (!clientAlarmId || clientAlarmId.length > 80) {
        return c.json(
          { success: false, error: { code: 400, message: '유효한 clientAlarmId가 필요합니다.' } },
          400
        );
      }

      const guestHash = AlarmService.hashGuestToken(rawToken);
      const data = await AlarmService.acknowledgeAlarm(guestHash, clientAlarmId);
      return c.json({ success: true, data });
    } catch (err) {
      return handleError(c, err);
    }
  }

  static async wakeCheck(c: Context) {
    try {
      const rawToken = readGuestToken(c);
      if (!rawToken) {
        return c.json(
          { success: false, error: { code: 400, message: '유효한 기기 식별 토큰이 필요합니다.' } },
          400
        );
      }
      const body = (await c.req.json().catch(() => null)) as Partial<AlarmWakeCheckRequest> | null;
      const subscriptionId = Number(body?.subscriptionId);
      const delayMinutes = Number(body?.delayMinutes);

      if (
        !body ||
        !Number.isInteger(subscriptionId) ||
        subscriptionId <= 0 ||
        (delayMinutes !== 3 && delayMinutes !== 5)
      ) {
        return c.json(
          { success: false, error: { code: 400, message: 'Wake Up Check 파라미터(3분 또는 5분)가 올바르지 않습니다.' } },
          400
        );
      }

      const missionType = VALID_MISSIONS.has(body.missionType as AlarmMissionType)
        ? (body.missionType as AlarmMissionType)
        : 'NONE';

      const sessionUser = await checkSession(c);
      const guestHash = AlarmService.hashGuestToken(rawToken);
      const data = await AlarmService.createWakeCheck(
        guestHash,
        {
          subscriptionId,
          label: sanitizeLabel(body.label, '기상 재확인 체크'),
          delayMinutes,
          timezone: typeof body.timezone === 'string' ? body.timezone : 'Asia/Seoul',
          missionType,
        },
        sessionUser ? sessionUser.id : null
      );

      return c.json({ success: true, data });
    } catch (err) {
      return handleError(c, err);
    }
  }

  static async testPush(c: Context) {
    try {
      const rawToken = readGuestToken(c);
      if (!rawToken) {
        return c.json(
          { success: false, error: { code: 400, message: '유효한 기기 식별 토큰이 필요합니다.' } },
          400
        );
      }
      const body = (await c.req.json().catch(() => null)) as { subscriptionId?: unknown } | null;
      const subscriptionId = Number(body?.subscriptionId);
      if (!Number.isInteger(subscriptionId) || subscriptionId <= 0) {
        return c.json(
          { success: false, error: { code: 400, message: '유효한 subscriptionId가 필요합니다.' } },
          400
        );
      }

      const guestHash = AlarmService.hashGuestToken(rawToken);
      const data = await AlarmService.sendTestPush(guestHash, subscriptionId);
      return c.json({ success: true, data });
    } catch (err) {
      return handleError(c, err);
    }
  }
}
