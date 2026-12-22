import { Hono } from 'hono';
import { optionalAuth, requireAuth, type SessionUser } from '../middleware/auth.js';
import { BibleController } from '../controllers/bible.controller.js';

type Variables = {
  user: SessionUser | null;
};

export const bibleRoutes = new Hono<{ Variables: Variables }>();

bibleRoutes.post('/commentary', optionalAuth, (c) => BibleController.postCommentary(c));
bibleRoutes.get('/state', requireAuth, (c) => BibleController.getState(c));
bibleRoutes.put('/state', requireAuth, (c) => BibleController.putState(c));
bibleRoutes.post('/state/reset', requireAuth, (c) => BibleController.resetState(c));
