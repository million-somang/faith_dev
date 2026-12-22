import { Hono } from 'hono';
import { AlarmController } from '../controllers/alarm.controller.js';

export const alarmRoutes = new Hono();

alarmRoutes.get('/vapid-public-key', (c) => AlarmController.getVapidPublicKey(c));
alarmRoutes.post('/subscriptions', (c) => AlarmController.upsertSubscription(c));
alarmRoutes.post('/subscriptions/unsubscribe', (c) => AlarmController.unsubscribe(c));
alarmRoutes.get('/schedules', (c) => AlarmController.listSchedules(c));
alarmRoutes.post('/schedules', (c) => AlarmController.upsertSchedule(c));
alarmRoutes.post('/schedules/ack', (c) => AlarmController.acknowledgeSchedule(c));
alarmRoutes.patch('/schedules/:id/cancel', (c) => AlarmController.cancelSchedule(c));
alarmRoutes.post('/wake-check', (c) => AlarmController.wakeCheck(c));
alarmRoutes.post('/test-push', (c) => AlarmController.testPush(c));
