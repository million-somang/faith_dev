import type { AlarmSyncMessage, SurfaceRole } from '../types/alarm.types';
import { createUid } from '../utils/sanitize';
import { ALARM_STORAGE_KEYS } from '../storage/alarmStorage';

const CHANNEL_NAME = 'vera_alarm_sync_v1';

export interface AlarmSyncCallbacks {
  onStateUpdated?: () => void;
  onRingDismissed?: (alarmOrTimerId?: string) => void;
  onRingSnoozed?: (alarmOrTimerId?: string) => void;
}

export class AlarmSyncBus {
  private readonly senderId = createUid();
  private readonly surface: SurfaceRole;
  private channel: BroadcastChannel | null = null;
  private callbacks: AlarmSyncCallbacks;
  private activeClaims = new Map<string, { surface: SurfaceRole; senderId: string; atMs: number }>();
  private disposed = false;

  constructor(surface: SurfaceRole, callbacks: AlarmSyncCallbacks = {}) {
    this.surface = surface;
    this.callbacks = callbacks;

    if (typeof window !== 'undefined') {
      if (typeof BroadcastChannel !== 'undefined') {
        try {
          this.channel = new BroadcastChannel(CHANNEL_NAME);
          this.channel.onmessage = (event: MessageEvent<AlarmSyncMessage>) => {
            this.handleMessage(event.data);
          };
        } catch {
          this.channel = null;
        }
      }
      window.addEventListener('storage', this.handleStorageEvent);
    }
  }

  public updateCallbacks(callbacks: AlarmSyncCallbacks): void {
    this.callbacks = callbacks;
  }

  private handleStorageEvent = (event: StorageEvent) => {
    if (this.disposed) return;
    if (
      event.key === ALARM_STORAGE_KEYS.ALARMS ||
      event.key === ALARM_STORAGE_KEYS.TIMERS ||
      event.key === ALARM_STORAGE_KEYS.POMO_TODOS ||
      event.key === ALARM_STORAGE_KEYS.FOCUS_HISTORY
    ) {
      this.callbacks.onStateUpdated?.();
    }
  };

  private handleMessage(msg: AlarmSyncMessage | undefined): void {
    if (this.disposed || !msg || msg.senderId === this.senderId) return;

    if (msg.type === 'STATE_UPDATED') {
      this.callbacks.onStateUpdated?.();
    } else if (msg.type === 'RING_CLAIM' && msg.alarmOrTimerId) {
      this.activeClaims.set(msg.alarmOrTimerId, {
        surface: msg.surface,
        senderId: msg.senderId,
        atMs: Date.now(),
      });
    } else if (msg.type === 'RING_DISMISSED') {
      if (msg.alarmOrTimerId) {
        this.activeClaims.delete(msg.alarmOrTimerId);
      }
      this.callbacks.onRingDismissed?.(msg.alarmOrTimerId);
    } else if (msg.type === 'RING_SNOOZED') {
      if (msg.alarmOrTimerId) {
        this.activeClaims.delete(msg.alarmOrTimerId);
      }
      this.callbacks.onRingSnoozed?.(msg.alarmOrTimerId);
    }
  }

  private post(message: Omit<AlarmSyncMessage, 'senderId' | 'surface' | 'sentAtMs'>): void {
    if (this.disposed || !this.channel) return;
    try {
      this.channel.postMessage({
        ...message,
        senderId: this.senderId,
        surface: this.surface,
        sentAtMs: Date.now(),
      } satisfies AlarmSyncMessage);
    } catch {
      // ignore closed channel
    }
  }

  /**
   * 동일 오리진의 메인(/apps/alarm)과 팝업(/apps/alarm/popup)이 동시에 열려 있을 때
   * popup/standalone에 우선권을 부여해 오디오/모달 이중 울림을 방지한다.
   */
  public async claimRing(alarmOrTimerId: string): Promise<boolean> {
    const claimKey = alarmOrTimerId;
    const now = Date.now();
    const existing = this.activeClaims.get(claimKey);
    if (existing && now - existing.atMs < 5000) {
      if (this.surface === 'main' && existing.surface !== 'main') {
        return false;
      }
      if (existing.surface === this.surface && existing.senderId < this.senderId) {
        return false;
      }
    }

    this.post({ type: 'RING_CLAIM', alarmOrTimerId: claimKey });

    if (this.surface === 'main') {
      // 팝업 창이 동일 알람을 동시에 선점할 수 있도록 140ms 대기 후 우선권 재확인
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 140);
      });
      if (this.disposed) return false;
      const contender = this.activeClaims.get(claimKey);
      if (contender && Date.now() - contender.atMs < 3000) {
        if (contender.surface !== 'main' || contender.senderId < this.senderId) {
          return false;
        }
      }
    }

    return true;
  }

  public broadcastStateUpdated(): void {
    this.post({ type: 'STATE_UPDATED' });
  }

  public broadcastDismissed(alarmOrTimerId?: string): void {
    if (alarmOrTimerId) {
      this.activeClaims.delete(alarmOrTimerId);
    }
    this.post({ type: 'RING_DISMISSED', alarmOrTimerId });
  }

  public broadcastSnoozed(alarmOrTimerId?: string): void {
    if (alarmOrTimerId) {
      this.activeClaims.delete(alarmOrTimerId);
    }
    this.post({ type: 'RING_SNOOZED', alarmOrTimerId });
  }

  public dispose(): void {
    this.disposed = true;
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', this.handleStorageEvent);
    }
    if (this.channel) {
      try {
        this.channel.close();
      } catch {
        // ignore
      }
      this.channel = null;
    }
    this.activeClaims.clear();
  }
}
