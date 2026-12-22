export type AlarmScheduleMode = 'ALARM' | 'TIMER' | 'WAKE_CHECK' | 'ALARM_FOLLOWUP';
export type AlarmMissionType = 'NONE' | 'MATH' | 'TYPE' | 'MEMORY';
export type AlarmScheduleStatus = 'PENDING' | 'SENDING' | 'SENT' | 'FAILED' | 'CANCELLED';

export interface AlarmPushSubscribeRequest {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  timezone: string;
  userAgent?: string;
}

export interface AlarmUnsubscribeRequest {
  endpoint: string;
}

export interface AlarmScheduleUpsertRequest {
  subscriptionId: number;
  clientAlarmId: string;
  label: string;
  mode: AlarmScheduleMode;
  triggerAtMs: number;
  localHhmm: string | null;
  repeatDays: number[];
  timezone: string;
  missionType: AlarmMissionType;
  ttsEnabled: boolean;
  isActive: boolean;
}

export interface AlarmWakeCheckRequest {
  subscriptionId: number;
  label: string;
  delayMinutes: 3 | 5;
  timezone: string;
  missionType?: AlarmMissionType;
}

export interface AlarmTestPushRequest {
  subscriptionId: number;
}

export interface AlarmAckRequest {
  clientAlarmId: string;
}

export interface AlarmSubscriptionRow {
  id: number;
  user_id: number | null;
  guest_token_hash: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  user_agent: string | null;
  timezone: string;
  is_deleted: number;
}

export interface AlarmScheduleRow {
  id: number;
  subscription_id: number;
  user_id: number | null;
  guest_token_hash: string;
  client_alarm_id: string | null;
  label: string;
  mode: AlarmScheduleMode;
  trigger_at_ms: number;
  local_hhmm: string | null;
  repeat_days_json: string;
  timezone: string;
  mission_type: AlarmMissionType;
  tts_enabled: number;
  followup_count?: number;
  is_active: number;
  status: AlarmScheduleStatus;
  is_deleted: number;
  created_at?: string;
  updated_at?: string;
}

export interface AlarmDueJoinRow {
  id: number;
  subscription_id: number;
  user_id: number | null;
  guest_token_hash: string;
  client_alarm_id: string | null;
  label: string;
  mode: AlarmScheduleMode;
  trigger_at_ms: number;
  local_hhmm: string | null;
  repeat_days_json: string;
  timezone: string;
  mission_type: AlarmMissionType;
  tts_enabled: number;
  followup_count?: number;
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface AlarmScheduleDTO {
  id: number;
  subscriptionId: number;
  clientAlarmId: string | null;
  label: string;
  mode: AlarmScheduleMode;
  triggerAtMs: number;
  localHhmm: string | null;
  repeatDays: number[];
  timezone: string;
  missionType: AlarmMissionType;
  ttsEnabled: boolean;
  isActive: boolean;
  status: AlarmScheduleStatus;
}

export type AlarmApiResponse<T> =
  | { success: true; data: T }
  | { success: false; error: { code: number; message: string } };
