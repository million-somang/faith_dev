import type {
  AlarmMissionType,
  AlarmScheduleSyncPayload,
  PushSubscriptionMeta,
} from '../types/alarm.types';
import { loadPushMeta, savePushMeta } from '../storage/alarmStorage';

interface NavigatorWithStandalone extends Navigator {
  standalone?: boolean;
}

export function isWebPushSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window
  );
}

export function isIosSafari(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
  return isIos && isSafari;
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as NavigatorWithStandalone;
  const displayStandalone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  return Boolean(nav.standalone) || displayStandalone;
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  error?: { code?: number; message?: string };
}

async function alarmApiFetch<T>(
  path: string,
  guestToken: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Content-Type', 'application/json');
  headers.set('X-Alarm-Guest-Token', guestToken);

  const res = await fetch(path, {
    ...init,
    headers,
    credentials: 'include',
  });
  const json = (await res.json().catch(() => null)) as ApiEnvelope<T> | null;
  if (!res.ok || !json || !json.success) {
    throw new Error(json?.error?.message || `요청 처리 중 오류가 발생했습니다 (${res.status}).`);
  }
  return json.data as T;
}

export async function subscribeAlarmWebPush(
  guestToken: string,
  timezone: string
): Promise<PushSubscriptionMeta> {
  if (!isWebPushSupported()) {
    throw new Error('현재 브라우저는 웹 푸시 알림을 지원하지 않습니다.');
  }

  let permission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }
  if (permission !== 'granted') {
    throw new Error('브라우저 알림 권한이 허용되지 않았습니다.');
  }

  const keyData = await alarmApiFetch<{ publicKey: string }>(
    '/api/alarm/vapid-public-key',
    guestToken,
    { method: 'GET' }
  );

  // SW가 아직 등록되지 않았다면 /sw.js 등록 시도
  let registration = await navigator.serviceWorker.getRegistration('/');
  if (!registration) {
    registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  }
  const readyReg = await navigator.serviceWorker.ready;

  let subscription = await readyReg.pushManager.getSubscription();
  if (!subscription) {
    const appServerKey = urlBase64ToUint8Array(keyData.publicKey);
    subscription = await readyReg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: appServerKey.buffer as ArrayBuffer,
    });
  }

  const subJson = subscription.toJSON();
  const endpoint = subJson.endpoint || subscription.endpoint;
  const p256dh = subJson.keys?.p256dh || '';
  const auth = subJson.keys?.auth || '';
  if (!endpoint || !p256dh || !auth) {
    throw new Error('푸시 구독 키 정보를 읽지 못했습니다.');
  }

  const saved = await alarmApiFetch<{ subscriptionId: number }>(
    '/api/alarm/subscriptions',
    guestToken,
    {
      method: 'POST',
      body: JSON.stringify({
        endpoint,
        keys: { p256dh, auth },
        timezone,
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
      }),
    }
  );

  const meta: PushSubscriptionMeta = {
    subscriptionId: saved.subscriptionId,
    endpoint,
    timezone,
    updatedAtMs: Date.now(),
  };
  savePushMeta(meta);
  return meta;
}

export async function unsubscribeAlarmWebPush(guestToken: string): Promise<void> {
  const meta = loadPushMeta();
  let endpoint = meta?.endpoint || '';

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const readyReg = await navigator.serviceWorker.ready;
      const sub = await readyReg.pushManager.getSubscription();
      if (sub) {
        if (!endpoint) endpoint = sub.endpoint;
        await sub.unsubscribe();
      }
    } catch {
      // ignore SW unsubscribe failure
    }
  }

  if (endpoint) {
    await alarmApiFetch<{ unsubscribed: boolean }>(
      '/api/alarm/subscriptions/unsubscribe',
      guestToken,
      {
        method: 'POST',
        body: JSON.stringify({ endpoint }),
      }
    ).catch(() => {});
  }
  savePushMeta(null);
}

export async function syncScheduleToServer(
  guestToken: string,
  payload: AlarmScheduleSyncPayload
): Promise<number> {
  const data = await alarmApiFetch<{ scheduleId: number }>(
    '/api/alarm/schedules',
    guestToken,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
  return data.scheduleId;
}

export async function cancelServerSchedule(
  guestToken: string,
  scheduleId: number
): Promise<void> {
  await alarmApiFetch<{ cancelled: boolean }>(
    `/api/alarm/schedules/${scheduleId}/cancel`,
    guestToken,
    { method: 'PATCH' }
  );
}

export async function scheduleWakeCheckPush(
  guestToken: string,
  subscriptionId: number,
  label: string,
  delayMinutes: 3 | 5,
  timezone: string,
  missionType: AlarmMissionType = 'NONE'
): Promise<number> {
  const data = await alarmApiFetch<{ scheduleId: number }>(
    '/api/alarm/wake-check',
    guestToken,
    {
      method: 'POST',
      body: JSON.stringify({
        subscriptionId,
        label,
        delayMinutes,
        timezone,
        missionType,
      }),
    }
  );
  return data.scheduleId;
}

export async function sendAlarmTestPush(
  guestToken: string,
  subscriptionId: number
): Promise<void> {
  await alarmApiFetch<{ sent: boolean }>(
    '/api/alarm/test-push',
    guestToken,
    {
      method: 'POST',
      body: JSON.stringify({ subscriptionId }),
    }
  );
}

// 서버에 알람 수신/해제/스누즈 확인(ACK)을 전송해 대기 중인 추격 재알림을 중단한다.
export async function ackAlarmSchedulePush(
  guestToken: string,
  clientAlarmId: string
): Promise<{ acknowledged: boolean; cancelledCount: number }> {
  return alarmApiFetch<{ acknowledged: boolean; cancelledCount: number }>(
    '/api/alarm/schedules/ack',
    guestToken,
    {
      method: 'POST',
      body: JSON.stringify({ clientAlarmId }),
    }
  );
}
