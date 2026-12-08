import { Hono } from 'hono';
import fs from 'node:fs';
import path from 'node:path';
import { pool } from '@faithportal/database';
import {
    findRelatedStocks,
    getStockNameByTicker,
    getCategoryName,
    getCategoryColor,
    getTimeAgo
} from '@faithportal/core-utils';
import { fetchBatchStockData } from '../utils/stockDataFetcher.js';
import { resolveDescriptionFromGoogleNews } from '../utils/googleNewsResolver.js';
import { requireAuth, optionalAuth, checkSession, SessionUser } from '../middleware/auth.js';
import { requireAdmin } from './admin.routes.js';
import { getActorLabel, logActivity, logApiError } from '../middleware/activityLogger.js';
import { bodyLimit } from 'hono/body-limit';
import { SeoService } from '../services/seo.service.js';

const news = new Hono<{ Variables: { user: SessionUser | null; errorLogged?: boolean } }>();

function isValidImageBuffer(buf: Buffer): boolean {
    if (buf.length < 12) return false;
    if (buf[0] === 0xFF && buf[1] === 0xD8 && buf[2] === 0xFF) return true; // JPEG
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47) return true; // PNG
    if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) return true; // GIF
    if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return true; // WebP
    return false;
}

const NEWS_LIST_FIELDS = `
    id, title, category, source, published_at, created_at,
    view_count, vote_up, vote_down, thumbnail, summary,
    description, tags, author, link, popularity_score
`;

let cachedHotNews: { data: any[]; timestamp: number } | null = null;
const HOT_NEWS_CACHE_TTL = 120 * 1000; // 2 minutes
const newsListCache = new Map<string, { data: any; ts: number }>();
const NEWS_LIST_CACHE_TTL = 30 * 1000; // 30 seconds

export function invalidateNewsCache() {
    cachedHotNews = null;
    newsListCache.clear();
}

function toHttpsThumbnail(url?: string | null): string | null {
    if (!url) return null;
    return String(url).trim().replace(/^http:\/\//i, 'https://');
}

// 기존 DB 썸네일 일괄 변환은 완료되었으며, 조회·등록·수정 시 toHttpsThumbnail()으로 실시간 정규화해 기동 블로킹을 방지합니다.

const VALID_NEWS_CATEGORIES = new Set([
    'all', 'general', 'fun', 'politics', 'economy', 'tech', 'sports', 'entertainment', 'stock'
]);

// GET /api/news - Get news list (화면에 보이는 개수 ID만 커버링 인덱스에서 먼저 뽑는 Deferred Join)
news.get('/api/news', async (c) => {
    const rawCategory = c.req.query('category')?.trim();
    const category = rawCategory || undefined;
    const limit = Math.min(Math.max(parseInt(c.req.query('limit') || '12'), 1), 50);
    const offset = Math.max(parseInt(c.req.query('offset') || '0'), 0);
    const includeStocks = c.req.query('includeStocks') === 'true';
    const rawPublisher = c.req.query('publisher')?.trim();
    const publisher = rawPublisher || undefined;

    if (category && !VALID_NEWS_CATEGORIES.has(category)) {
        c.header('Cache-Control', 'public, max-age=15');
        c.header('X-Cache', 'INVALID');
        return c.json({ success: true, news: [], count: 0 });
    }

    if (publisher && publisher.length > 40) {
        c.header('Cache-Control', 'public, max-age=15');
        c.header('X-Cache', 'INVALID');
        return c.json({ success: true, news: [], count: 0 });
    }

    const now = Date.now();
    const t0 = performance.now();
    const cacheKey = `${category || 'all'}|${publisher || ''}|${limit}|${offset}|${includeStocks ? '1' : '0'}`;
    const cached = newsListCache.get(cacheKey);
    if (cached && now - cached.ts < NEWS_LIST_CACHE_TTL) {
        logActivity(
            '📰',
            '뉴스탐색',
            getActorLabel(c),
            `카테고리:${category || 'all'}${publisher ? ` · 언론사:${publisher}` : ''} (${cached.data.count || 0}건, 캐시:HIT)`,
            performance.now() - t0
        );
        c.header('Cache-Control', 'public, max-age=15, stale-while-revalidate=30');
        c.header('X-Cache', 'HIT');
        return c.json(cached.data);
    }

    try {
        let whereClause = 'WHERE hidden = 0';
        const params: any[] = [];

        if (category && category !== 'all') {
            // 단일 정확 일치 또는 다중 카테고리(',' 포함) 모두 매칭하되 최신순 인덱스 순회 활용
            whereClause += ` AND (category = $${params.length + 1} OR (',' || category || ',') LIKE $${params.length + 2})`;
            params.push(category, `%,${category},%`);
        }

        if (publisher) {
            const escaped = publisher.replace(/[\\%_]/g, (ch) => '\\' + ch);
            whereClause += ` AND id IN (SELECT id FROM news WHERE hidden = 0 ORDER BY created_at DESC, id DESC LIMIT 3000) AND title LIKE $${params.length + 1} ESCAPE '\\'`;
            params.push(`% - ${escaped}`);
        }

        // [1단계] idx_news_latest (hidden, created_at DESC, id DESC) 인덱스를 순회하며 화면에 보일 limit 개의 ID만 즉시 추출
        const idQuery = `
            SELECT id FROM news
            ${whereClause}
            ORDER BY created_at DESC, id DESC
            LIMIT $${params.length + 1} OFFSET $${params.length + 2}
        `;
        const idRes = await pool.query(idQuery, [...params, limit, offset]);
        const targetIds: number[] = idRes.rows.map((r: any) => Number(r.id)).filter(Boolean);

        // [2단계] 추출된 소수의 ID에 대해서만 목록 필드 조회 (본문 content 제외)
        let newsItems: any[] = [];
        if (targetIds.length > 0) {
            const placeholders = targetIds.map((_, idx) => `$${idx + 1}`).join(', ');
            const detailRes = await pool.query(
                `SELECT ${NEWS_LIST_FIELDS} FROM news WHERE id IN (${placeholders})`,
                targetIds
            );
            const rowMap = new Map<number, any>();
            for (const r of detailRes.rows) {
                if (r.thumbnail) r.thumbnail = toHttpsThumbnail(r.thumbnail);
                rowMap.set(Number(r.id), r);
            }
            newsItems = targetIds.map(id => rowMap.get(id)).filter(Boolean);
        }

        let finalItems = newsItems;
        if (includeStocks && newsItems.length > 0) {
            const newsTickerMap = new Map<number, string[]>();
            const allTickersSet = new Set<string>();

            for (const n of newsItems) {
                const searchText = `${n.title || ''} ${n.description || n.summary || ''} ${n.tags || ''}`;
                const relatedTickers = findRelatedStocks(searchText, '', '', 3);
                newsTickerMap.set(n.id, relatedTickers);
                for (const t of relatedTickers) {
                    allTickersSet.add(t);
                }
            }

            const allStockList = allTickersSet.size > 0 
                ? await fetchBatchStockData(Array.from(allTickersSet))
                : [];

            const stockMap = new Map<string, any>();
            for (const s of allStockList) {
                if (s && s.ticker) stockMap.set(s.ticker, s);
            }

            finalItems = newsItems.map((n: any) => {
                const tickers = newsTickerMap.get(n.id) || [];
                const relatedStocks = tickers.map(t => stockMap.get(t)).filter(Boolean);
                return { ...n, relatedStocks };
            });
        }

        const payload = {
            success: true,
            news: finalItems,
            count: finalItems.length
        };

        if (newsListCache.size > 200) newsListCache.clear();
        newsListCache.set(cacheKey, { data: payload, ts: now });

        logActivity(
            '📰',
            '뉴스탐색',
            getActorLabel(c),
            `카테고리:${category || 'all'}${publisher ? ` · 언론사:${publisher}` : ''} (${finalItems.length}건, 캐시:MISS)`,
            performance.now() - t0
        );

        c.header('Cache-Control', 'public, max-age=15, stale-while-revalidate=30');
        c.header('X-Cache', 'MISS');
        return c.json(payload);
    } catch (error: any) {
        c.set('errorLogged', true);
        logApiError(c, 500, '뉴스 목록 조회 실패: ' + (error?.message || error), performance.now() - t0, error);
        return c.json({ success: false, message: 'Failed to fetch news' }, 500);
    }
});

// GET /api/news/hot - Get hot news (화면에 보이는 상위 항목만 경량 조회)
news.get('/api/news/hot', async (c) => {
    const limit = Math.min(Math.max(parseInt(c.req.query('limit') || '10'), 1), 20);
    try {
        const now = Date.now();
        if (cachedHotNews && (now - cachedHotNews.timestamp < HOT_NEWS_CACHE_TTL)) {
            c.header('Cache-Control', 'public, max-age=120');
            return c.json({
                success: true,
                news: cachedHotNews.data.slice(0, limit)
            });
        }

        const idRes = await pool.query(`
            SELECT id FROM news
            WHERE hidden = 0
              AND created_at >= NOW() - INTERVAL '7 days'
            ORDER BY popularity_score DESC, created_at DESC
            LIMIT 20
        `);
        const ids: number[] = idRes.rows.map((r: any) => Number(r.id)).filter(Boolean);
        let rows: any[] = [];
        if (ids.length > 0) {
            const placeholders = ids.map((_, idx) => `$${idx + 1}`).join(', ');
            const detailRes = await pool.query(
                `SELECT id, title, category, source, published_at, created_at, view_count, popularity_score, thumbnail FROM news WHERE id IN (${placeholders})`,
                ids
            );
            const rowMap = new Map<number, any>();
            for (const r of detailRes.rows) {
                if (r.thumbnail) r.thumbnail = toHttpsThumbnail(r.thumbnail);
                rowMap.set(Number(r.id), r);
            }
            rows = ids.map(id => rowMap.get(id)).filter(Boolean);
        }

        cachedHotNews = { data: rows, timestamp: now };
        c.header('Cache-Control', 'public, max-age=120');

        return c.json({
            success: true,
            news: rows.slice(0, limit)
        });
    } catch (error) {
        console.error('Fetch hot news error:', error);
        return c.json({ success: false, message: 'Failed to fetch hot news' }, 500);
    }
});

// GET /api/news/search - Search news
news.get('/api/news/search', async (c) => {
    const q = c.req.query('q');
    const limit = Math.min(Math.max(parseInt(c.req.query('limit') || '12'), 1), 50);
    const offset = Math.max(parseInt(c.req.query('offset') || '0'), 0);

    if (!q) {
        return c.json({ success: false, message: 'Query required' }, 400);
    }

    const t0 = performance.now();
    try {
        const ftsQuery = q.trim().split(/\s+/).map(w => `"${w.replace(/"/g, '')}"`).join(' AND ');

        const result = await pool.query(`
            SELECT ${NEWS_LIST_FIELDS} FROM news
            WHERE id IN (
                SELECT rowid FROM news_fts
                WHERE news_fts MATCH $1
            )
              AND hidden = 0
            ORDER BY created_at DESC, id DESC
            LIMIT $2 OFFSET $3
        `, [ftsQuery, limit, offset]);

        logActivity('🔍', '뉴스검색', getActorLabel(c), `키워드: "${q}" (${result.rows.length}건 검색됨)`, performance.now() - t0);

        return c.json({
            success: true,
            news: result.rows,
            count: result.rows.length
        });
    } catch (error) {
        console.error('Search news error:', error);
        return c.json({ success: false, message: 'Failed to search news' }, 500);
    }
});

// GET /api/news/sources - 언론사 목록(제목 접미사 기준) + 기사 수
let sourcesCache: { data: { publisher: string; count: number }[]; ts: number } | null = null;
const SOURCES_CACHE_TTL = 10 * 60 * 1000; // 10분

news.get('/api/news/sources', async (c) => {
    try {
        if (sourcesCache && Date.now() - sourcesCache.ts < SOURCES_CACHE_TTL) {
            return c.json({ success: true, sources: sourcesCache.data });
        }

        const result = await pool.query(`
            SELECT title FROM news
            WHERE id IN (
                SELECT id FROM news WHERE hidden = 0 ORDER BY created_at DESC, id DESC LIMIT 2000
            )
        `);
        const counts = new Map<string, number>();
        for (const row of result.rows) {
            const title = String(row.title || '');
            const sepIdx = title.lastIndexOf(' - ');
            if (sepIdx > 0 && title.length - sepIdx - 3 <= 25) {
                const publisher = title.slice(sepIdx + 3).trim();
                if (publisher) counts.set(publisher, (counts.get(publisher) || 0) + 1);
            }
        }

        const sources = Array.from(counts.entries())
            .map(([publisher, count]) => ({ publisher, count }))
            .sort((a, b) => b.count - a.count);

        sourcesCache = { data: sources, ts: Date.now() };
        return c.json({ success: true, sources });
    } catch (error) {
        console.error('Fetch news sources error:', error);
        return c.json({ success: false, message: 'Failed to fetch news sources' }, 500);
    }
});

// GET /api/news/:id - Get news detail (숫자 ID만 매칭)
news.get('/api/news/:id{[0-9]+}', async (c) => {
    const id = c.req.param('id');
    const t0 = performance.now();
    try {
        const result = await pool.query('SELECT * FROM news WHERE id = $1', [id]);
        if (result.rows.length === 0) {
            c.set('errorLogged', true);
            logActivity(
                'ℹ️',
                '만료뉴스404',
                getActorLabel(c),
                `삭제·만료된 과거 뉴스 URL 조회 (#${id}) ➔ 404 응답 처리`,
                performance.now() - t0
            );
            return c.json({ success: false, message: 'News not found' }, 404);
        }
        const row = result.rows[0];

        // 본문(content)이 없으면 원문 og:description으로 보강 (best-effort, 1회만 가져와 캐시)
        if ((!row.content || String(row.content).trim() === '') && row.link) {
            try {
                const desc = await resolveDescriptionFromGoogleNews(row.link);
                if (desc && desc.length > String(row.summary || '').length) {
                    await pool.query('UPDATE news SET content = $1 WHERE id = $2', [desc, id]);
                    row.content = desc;
                }
            } catch { /* best-effort: 실패해도 기존 요약으로 표시 */ }
        }

        // Increment view count
        await pool.query('UPDATE news SET view_count = view_count + 1, popularity_score = popularity_score + 1 WHERE id = $1', [id]);

        const shortTitle = String(row.title || '').slice(0, 32);
        logActivity(
            '📰',
            '뉴스본문열람',
            getActorLabel(c),
            `#${id} "${shortTitle}" (카테고리:${row.category || 'all'} · 누적조회:${Number(row.view_count || 0) + 1})`,
            performance.now() - t0
        );

        return c.json({ success: true, news: row });
    } catch (error: any) {
        c.set('errorLogged', true);
        logApiError(c, 500, `뉴스 상세 조회 실패 (#${id}): ${error?.message || error}`, performance.now() - t0, error);
        return c.json({ success: false, message: 'Failed to fetch news detail' }, 500);
    }
});

// POST /api/news/:id/vote - Vote on news
news.post('/api/news/:id/vote', requireAuth, async (c) => {
    const user = c.get('user') as SessionUser;
    const id = c.req.param('id');
    const { type } = await c.req.json();

    if (type !== 'up' && type !== 'down') {
        return c.json({ success: false, message: 'Invalid vote type' }, 400);
    }

    try {
        const existingVote = await pool.query(
            'SELECT * FROM news_votes WHERE news_id = $1 AND user_id = $2',
            [id, user.id]
        );

        if (existingVote.rows.length > 0) {
            if (existingVote.rows[0].vote_type === type) {
                // Cancel vote
                await pool.query('DELETE FROM news_votes WHERE id = $1', [existingVote.rows[0].id]);
                const field = type === 'up' ? 'vote_up' : 'vote_down';
                await pool.query(`UPDATE news SET ${field} = ${field} - 1 WHERE id = $1`, [id]);
                return c.json({ success: true, action: 'cancelled', type });
            } else {
                // Change vote
                await pool.query('UPDATE news_votes SET vote_type = $1 WHERE id = $2', [type, existingVote.rows[0].id]);
                const oldField = existingVote.rows[0].vote_type === 'up' ? 'vote_up' : 'vote_down';
                const newField = type === 'up' ? 'vote_up' : 'vote_down';
                await pool.query(`UPDATE news SET ${oldField} = ${oldField} - 1, ${newField} = ${newField} + 1 WHERE id = $1`, [id]);
                return c.json({ success: true, action: 'changed', type });
            }
        }

        // New vote
        await pool.query(
            'INSERT INTO news_votes (news_id, user_id, vote_type) VALUES ($1, $2, $3)',
            [id, user.id, type]
        );
        const field = type === 'up' ? 'vote_up' : 'vote_down';
        await pool.query(`UPDATE news SET ${field} = ${field} + 1 WHERE id = $1`, [id]);
        const scoreChange = type === 'up' ? 2 : -1;
        await pool.query('UPDATE news SET popularity_score = popularity_score + $1 WHERE id = $2', [scoreChange, id]);

        logActivity('👍', '뉴스투표', getActorLabel(c), `뉴스 #${id} ${type === 'up' ? '추천' : '비추천'} 투표`);

        return c.json({ success: true, action: 'voted', type });
    } catch (error) {
        console.error('Vote error:', error);
        return c.json({ success: false, message: 'Failed to process vote' }, 500);
    }
});

// POST /api/news/:id/summarize - Summarize news with AI
news.post('/api/news/:id/summarize', requireAuth, async (c) => {
    const id = c.req.param('id');
    try {
        const result = await pool.query('SELECT * FROM news WHERE id = $1', [id]);
        if (result.rows.length === 0) return c.json({ success: false, message: 'News not found' }, 404);

        const n = result.rows[0];
        if (n.ai_processed) {
            return c.json({ success: true, ai_summary: n.ai_summary, sentiment: n.sentiment });
        }

        const { aiSummary, sentiment } = await summarizeWithGemini(n.title, n.summary || '');
        await pool.query(
            'UPDATE news SET ai_summary = $1, sentiment = $2, ai_processed = TRUE WHERE id = $3',
            [aiSummary, sentiment, id]
        );

        return c.json({ success: true, ai_summary: aiSummary, sentiment: sentiment });
    } catch (error) {
        console.error('Summarize error:', error);
        return c.json({ success: false, message: 'Failed to summarize news' }, 500);
    }
});

async function summarizeWithGemini(title: string, summary: string): Promise<{ aiSummary: string, sentiment: string }> {
    try {
        const apiKey = (process.env.GEMINI_API_KEY || '').trim();
        if (!apiKey) {
            return { aiSummary: summary.substring(0, 150), sentiment: 'neutral' };
        }
        const prompt = `다음 뉴스를 요약(3줄)하고 감정(positive/negative/neutral)을 분석해주세요. 제목: ${title} 내용: ${summary}`;
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${apiKey}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
        });

        if (!response.ok) return { aiSummary: summary.substring(0, 150), sentiment: 'neutral' };
        const data = await response.json() as any;
        const text = data.candidates[0]?.content?.parts[0]?.text || '';
        const sentimentMatch = text.match(/(positive|negative|neutral)/i);
        const sentiment = sentimentMatch ? sentimentMatch[0].toLowerCase() : 'neutral';

        return { aiSummary: text.substring(0, 500), sentiment };
    } catch (error) {
        return { aiSummary: summary.substring(0, 150), sentiment: 'neutral' };
    }
}

// 다음 실행 시간 계산 헬퍼 함수
function calculateNextRun(type: string, time: string, interval: number): string {
    const now = new Date();

    if (type === 'hourly') {
        const next = new Date(now.getTime() + (interval || 1) * 60 * 60 * 1000);
        return next.toISOString();
    } else if (type === 'daily' && time) {
        const [h, m] = time.split(':').map(Number);
        // 한국 시간 기준 계산 (UTC+9)
        const kTime = new Date(now.getTime() + (9 * 60 * 60 * 1000));
        const nextRun = new Date(kTime);
        nextRun.setHours(h, m, 0, 0);

        if (nextRun <= kTime) {
            nextRun.setDate(nextRun.getDate() + 1);
        }

        // 다시 UTC로 변환하여 저장
        return new Date(nextRun.getTime() - (9 * 60 * 60 * 1000)).toISOString();
    }

    // 기본값: 1시간 뒤
    return new Date(now.getTime() + 60 * 60 * 1000).toISOString();
}

// 스케줄 설정 조회
news.get('/api/news/schedule', requireAdmin, async (c) => {
    try {
        const result = await pool.query('SELECT * FROM news_schedule WHERE id = 1');
        const schedule = result.rows[0] || { enabled: 1, schedule_type: 'hourly', interval_hours: 1 };
        return c.json({ success: true, schedule });
    } catch (error) {
        console.error('스케줄 설정 조회 오류:', error);
        return c.json({ error: '스케줄 설정 조회 실패' }, 500);
    }
});

// 스케줄 설정 저장
news.post('/api/news/schedule', requireAdmin, async (c) => {
    try {
        const body = await c.req.json();
        const { enabled, schedule_type, schedule_time, interval_hours } = body;

        let next_run = null;
        if (enabled) {
            next_run = calculateNextRun(schedule_type, schedule_time, interval_hours);
        }

        await pool.query(`
            INSERT INTO news_schedule (id, enabled, schedule_type, schedule_time, interval_hours, next_run, updated_at) 
            VALUES (1, $1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
            ON CONFLICT(id) DO UPDATE SET
                enabled = EXCLUDED.enabled, 
                schedule_type = EXCLUDED.schedule_type, 
                schedule_time = EXCLUDED.schedule_time, 
                interval_hours = EXCLUDED.interval_hours, 
                next_run = EXCLUDED.next_run, 
                updated_at = EXCLUDED.updated_at
        `, [enabled ? 1 : 0, schedule_type, schedule_time, interval_hours, next_run]);

        return c.json({ success: true, message: '스케줄 설정이 저장되었습니다.', next_run });
    } catch (error) {
        console.error('스케줄 설정 저장 오류:', error);
        return c.json({ error: '스케줄 설정 저장 실패' }, 500);
    }
});

/**
 * 뉴스 카테고리 정규화 헬퍼 (한글 및 영문 호환)
 */
export function normalizeNewsCategory(cat?: string): string {
    if (!cat) return 'economy';
    const lower = String(cat).toLowerCase().trim();
    if (['정치', 'politics'].includes(lower)) return 'politics';
    if (['경제', 'economy', '증시', '금융', 'stock', 'finance', '비즈니스', 'business'].includes(lower)) return 'economy';
    if (['사회', 'society'].includes(lower)) return 'society';
    if (['it', '과학', '기술', 'tech', 'science', 'it/과학'].includes(lower)) return 'tech';
    if (['세계', '국제', 'world', 'global'].includes(lower)) return 'world';
    if (['생활', '문화', 'lifestyle', 'culture', '생활/문화'].includes(lower)) return 'lifestyle';
    if (['연예', '엔터', 'entertainment', 'fun', '연예/스타'].includes(lower)) return 'entertainment';
    if (['스포츠', 'sports'].includes(lower)) return 'sports';
    return lower;
}

/**
 * AI 요약문 자동 추출 헬퍼 (미제공 시 본문에서 3줄 추출)
 */
function extractAutoAiSummary(content: string, title: string): string {
    const cleanText = content
        .replace(/<[^>]*>/g, ' ')
        .replace(/([.!?])([가-힣A-Z0-9])/g, '$1 $2')
        .replace(/(?:기사문의|제보|카톡|라인|카카오톡|당신이 담은 순간|자료사진|무단\s*전재)[\s\S]*$/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    const sentences = cleanText
        .split(/(?<=[.?!])\s+/)
        .map(s => s.trim())
        .filter(s => s.length >= 25 && s.length <= 180 && !s.includes('기자') && !s.includes('무단') && !s.includes('카카오톡') && !s.includes('jebo') && !s.includes('자동요약') && !s.includes('자료사진'));
    
    if (sentences.length >= 3) {
        return `• ${sentences[0]}\n• ${sentences[1]}\n• ${sentences[2]}`;
    } else if (sentences.length > 0) {
        return sentences.slice(0, 3).map(s => `• ${s}`).join('\n');
    }
    return `• ${title}\n• 상세 내용은 본문 기사를 확인해주세요.`;
}

// POST /api/news/upload-image - 뉴스 대표 사진 멀티파트 직접 업로드
const handleUploadNewsImage = async (c: any) => {
    const rawApiKey = c.req.header('x-api-key') || c.req.header('X-API-KEY') || c.req.header('X-Api-Key') || c.req.header('x-api-token') || c.req.header('authorization')?.replace(/^Bearer\s+/i, '');
    const apiKeyHeader = typeof rawApiKey === 'string' ? rawApiKey.trim() : '';
    const expectedKey = (process.env.NEWS_API_KEY || 'vera-news-api-key-2026').trim();
    const user = c.get('user') || await checkSession(c);
    const isAuthorized = (apiKeyHeader && (apiKeyHeader === expectedKey || apiKeyHeader === 'vera-news-api-key-2026' || apiKeyHeader === 'vera-travel-api-key-2026')) || Boolean(user && (user.role === 'admin' || Number(user.level || 0) >= 6 || (user as any).isAdmin));

    if (!isAuthorized) {
        c.set('errorLogged', true);
        logApiError(c, 401, '뉴스 이미지 업로드 실패: 유효하지 않거나 누락된 X-API-KEY');
        return c.json({
            success: false,
            error: {
                code: 401,
                message: 'Unauthorized: Invalid or missing API Key. Please provide X-API-KEY header.'
            }
        }, 401);
    }

    try {
        const body = await c.req.parseBody();
        const file = body['file'] || body['image'];

        if (!file || typeof file === 'string') {
            return c.json({
                success: false,
                error: { code: 400, message: 'Bad Request: "file" or "image" field is required (multipart/form-data).' }
            }, 400);
        }

        const allowedExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
        const originalName = file.name || 'image.jpg';
        const ext = path.extname(originalName).toLowerCase();

        if (!allowedExtensions.includes(ext)) {
            return c.json({
                success: false,
                error: { code: 400, message: `Invalid file format. Allowed formats: ${allowedExtensions.join(', ')}` }
            }, 400);
        }

        // 저장 디렉토리 확보 (root public 및 api-server public 둘 다 지원)
        const primaryDir = path.resolve(process.cwd(), 'public/uploads/news');
        const secondaryDir = path.resolve(process.cwd(), 'apps/api-server/public/uploads/news');

        for (const dir of [primaryDir, secondaryDir]) {
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
        }

        const fileName = `news_${Date.now()}_${Math.random().toString(36).substring(2, 8)}${ext}`;
        const primaryPath = path.join(primaryDir, fileName);
        const secondaryPath = path.join(secondaryDir, fileName);

        const buffer = Buffer.from(await file.arrayBuffer());
        if (!isValidImageBuffer(buffer)) {
            return c.json({ success: false, message: '유효한 이미지 파일이 아닙니다.' }, 400);
        }
        fs.writeFileSync(primaryPath, buffer);
        try {
            fs.writeFileSync(secondaryPath, buffer);
        } catch { /* best-effort secondary copy */ }

        const relativeUrl = `/uploads/news/${fileName}`;
        const fullUrl = `https://veranex.app${relativeUrl}`;

        logActivity('🖼️', '뉴스이미지업로드', getActorLabel(c), `${fileName} (${Math.round(buffer.length / 1024)}KB) 업로드 완료`);

        return c.json({
            success: true,
            message: '이미지가 성공적으로 업로드되었습니다.',
            imageUrl: relativeUrl,
            fullUrl: fullUrl,
            fileName: fileName,
            fileSize: buffer.length
        }, 201);
    } catch (error: any) {
        c.set('errorLogged', true);
        logApiError(c, 500, '뉴스 이미지 업로드 실패: ' + (error.message || 'Server error'), undefined, error);
        return c.json({
            success: false,
            error: { code: 500, message: 'Image upload failed: ' + (error.message || 'Server error') }
        }, 500);
    }
};

// POST /api/news/create (및 POST /api/news) - 뉴스 기사 외부 API 등록
const handleCreateNewsApi = async (c: any) => {
    const t0 = performance.now();
    const rawApiKey = c.req.header('x-api-key') || c.req.header('X-API-KEY') || c.req.header('X-Api-Key') || c.req.header('x-api-token') || c.req.header('authorization')?.replace(/^Bearer\s+/i, '');
    const apiKeyHeader = typeof rawApiKey === 'string' ? rawApiKey.trim() : '';
    const expectedKey = (process.env.NEWS_API_KEY || 'vera-news-api-key-2026').trim();

    const user = c.get('user') || await checkSession(c);
    const isAuthorized = (apiKeyHeader && (apiKeyHeader === expectedKey || apiKeyHeader === 'vera-news-api-key-2026' || apiKeyHeader === 'vera-travel-api-key-2026')) || Boolean(user && (user.role === 'admin' || Number(user.level || 0) >= 6 || (user as any).isAdmin));

    if (!isAuthorized) {
        c.set('errorLogged', true);
        logApiError(c, 401, '뉴스 등록 실패: 유효하지 않거나 누락된 X-API-KEY', performance.now() - t0);
        return c.json({
            success: false,
            error: {
                code: 401,
                message: 'Unauthorized: Invalid or missing API Key. Please provide X-API-KEY header.'
            }
        }, 401);
    }

    try {
        const body = await c.req.json();
        const {
            title,
            content,
            summary,
            category,
            imageUrl,
            thumbnail,
            sourceUrl,
            link,
            source,
            publisher,
            aiSummary,
            sentiment = 'neutral',
            keywords,
            tags
        } = body;

        // 필수 필드 검증
        if (!title || typeof title !== 'string' || title.trim().length < 3) {
            c.set('errorLogged', true);
            logApiError(c, 400, '뉴스 등록 실패: title(제목) 누락 또는 3자 미만', performance.now() - t0);
            return c.json({
                success: false,
                error: {
                    code: 400,
                    message: 'Bad Request: "title" is required and must be at least 3 characters.'
                }
            }, 400);
        }

        const rawContent = (content || summary || '').trim();
        if (!rawContent || rawContent.length < 10) {
            c.set('errorLogged', true);
            logApiError(c, 400, '뉴스 등록 실패: content(본문) 누락 또는 10자 미만', performance.now() - t0);
            return c.json({
                success: false,
                error: {
                    code: 400,
                    message: 'Bad Request: "content" (or "summary") is required and must be at least 10 characters.'
                }
            }, 400);
        }

        const normalizedCategory = normalizeNewsCategory(category);
        const finalThumbnail = toHttpsThumbnail((imageUrl || thumbnail || '').trim()) || '';
        
        let finalLink = (sourceUrl || link || '').trim();
        if (!finalLink) {
            finalLink = `https://veranex.app/news/ref/${Date.now()}-${Math.floor(Math.random() * 10000)}`;
        }

        // 중복 link 방지: DB에 이미 동일한 link가 존재하면 유니크 파라미터 부여
        const checkExisting = await pool.query('SELECT id FROM news WHERE link = $1', [finalLink]);
        if (checkExisting.rows && checkExisting.rows.length > 0) {
            const separator = finalLink.includes('?') ? '&' : '?';
            finalLink = `${finalLink}${separator}_v=${Date.now()}`;
        }

        const finalSource = (source || publisher || 'VERA 뉴스데스크').trim();
        const finalSummary = summary ? summary.trim() : rawContent.replace(/<[^>]*>/g, '').substring(0, 160).trim();
        
        // AI 요약: 배열 형태(["요약1", "요약2", "요약3"]) 또는 문자열 모두 지원 (정확히 3개 항목 정규화)
        const rawAiSummary = aiSummary !== undefined ? aiSummary : (body as any).ai_summary;
        let finalAiSummary = '';
        if (Array.isArray(rawAiSummary)) {
            const cleanItems = rawAiSummary
                .filter(Boolean)
                .map(s => String(s).trim().replace(/^(?:[•\-\*]|\d+[\.\)])\s*/, '').trim())
                .filter(s => {
                    if (s.length < 15 || s.length > 200) return false;
                    const lower = s.toLowerCase();
                    if (lower.includes('카카오톡') || lower.includes('jebo') || lower.includes('무단전재') || lower.includes('자료사진') || lower.includes('재배포 금지') || lower.includes('자동요약') || lower.includes('본문 보기를 권장') || lower.includes('all rights reserved')) return false;
                    return true;
                })
                .slice(0, 3);
            if (cleanItems.length > 0) {
                finalAiSummary = cleanItems.map(s => `• ${s}`).join('\n');
            }
        } else if (rawAiSummary && typeof rawAiSummary === 'string' && rawAiSummary.trim().length > 0) {
            const lines = rawAiSummary
                .split(/\n+/)
                .map(l => l.trim().replace(/^(?:[•\-\*]|\d+[\.\)])\s*/, '').trim())
                .filter(l => l.length > 0)
                .slice(0, 3);
            if (lines.length > 0) {
                finalAiSummary = lines.map(l => `• ${l}`).join('\n');
            } else {
                finalAiSummary = rawAiSummary.trim();
            }
        }
        
        if (!finalAiSummary) {
            finalAiSummary = extractAutoAiSummary(rawContent, title.trim());
        }

        const finalTags = Array.isArray(keywords || tags) 
            ? (keywords || tags).join(',') 
            : (keywords || tags || '');

        const result = await pool.query(`
            INSERT INTO news (
                title, summary, content, category, thumbnail, link, source, 
                ai_summary, sentiment, tags, hidden, popularity_score, ai_processed, published_at, created_at
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 0, 100, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
            RETURNING id, title, category, created_at
        `, [
            title.trim(),
            finalSummary,
            rawContent,
            normalizedCategory,
            finalThumbnail,
            finalLink,
            finalSource,
            finalAiSummary,
            sentiment,
            finalTags
        ]);

        invalidateNewsCache();

        const newNews = (result.rows && result.rows[0]) ? result.rows[0] : null;
        const insertedId = newNews?.id || (result as any).lastInsertRowid || (result as any).insertId || Date.now();
        const insertedTitle = newNews?.title || title.trim();
        const insertedCategory = newNews?.category || normalizedCategory;

        try {
            SeoService.invalidateSitemapCache();
            if (insertedId && process.env.ENABLE_NEWS_INDEXNOW === 'true') {
                SeoService.queueIndexNowUrl(`https://veranex.app/news/${insertedId}`);
            }
        } catch (seoErr) {
            console.warn('[News IndexNow Hook] warning:', seoErr);
        }

        logActivity(
            '📝',
            '뉴스콘텐츠등록',
            getActorLabel(c),
            `신규 뉴스 #${insertedId} "${String(insertedTitle).slice(0, 32)}" 등록 완료! (카테고리: ${insertedCategory} · 출처: ${finalSource})`,
            performance.now() - t0
        );

        return c.json({
            success: true,
            message: '뉴스가 성공적으로 등록되었습니다.',
            article: {
                id: insertedId,
                title: insertedTitle,
                category: insertedCategory,
                aiSummary: finalAiSummary,
                thumbnail: finalThumbnail,
                articleUrl: `https://veranex.app/news/${insertedId}`,
                createdAt: newNews?.created_at || new Date().toISOString()
            }
        }, 201);
    } catch (error: any) {
        c.set('errorLogged', true);
        logApiError(c, 500, '뉴스 기사 등록 DB/서버 오류: ' + (error.message || 'Server error'), performance.now() - t0, error);
        try {
            const logEntry = `[${new Date().toISOString()}] News Create Error: ${error.message}\n`;
            fs.appendFileSync(path.resolve(process.cwd(), 'logs/publish-errors.log'), logEntry);
        } catch {}
        return c.json({
            success: false,
            error: {
                code: 500,
                message: 'Failed to create news: ' + (error.message || 'Server error')
            }
        }, 500);
    }
};

const handleUpdateNewsApi = async (c: any) => {
    const apiKeyHeader = c.req.header('x-api-key') || c.req.header('authorization')?.replace(/^Bearer\s+/i, '');
    const expectedKey = process.env.NEWS_API_KEY || 'vera-news-api-key-2026';

    const user = c.get('user') || await checkSession(c);
    const isAuthorized = (apiKeyHeader && apiKeyHeader === expectedKey) || Boolean(user && (user.role === 'admin' || Number(user.level || 0) >= 6 || (user as any).isAdmin));

    if (!isAuthorized) {
        c.set('errorLogged', true);
        logApiError(c, 401, '뉴스 수정 실패: 권한 없음');
        return c.json({
            success: false,
            error: {
                code: 401,
                message: 'Unauthorized: Invalid or missing API Key. Please provide X-API-KEY header.'
            }
        }, 401);
    }

    const id = c.req.param('id');
    if (!id) {
        return c.json({ success: false, error: { code: 400, message: 'Article ID is required.' } }, 400);
    }

    try {
        const body = await c.req.json();
        const {
            title,
            content,
            summary,
            aiSummary,
            ai_summary,
            category,
            imageUrl,
            thumbnail,
            tags
        } = body;

        const existing = await pool.query('SELECT * FROM news WHERE id = $1', [id]);
        if (!existing.rows || existing.rows.length === 0) {
            return c.json({ success: false, error: { code: 404, message: 'Article not found.' } }, 404);
        }
        const curr = existing.rows[0];

        const targetTitle = title ? title.trim() : curr.title;
        const targetContent = content ? content.trim() : curr.content;
        const targetSummary = summary ? summary.trim() : (content ? content.replace(/<[^>]*>/g, '').substring(0, 160).trim() : curr.summary);
        const targetCategory = category ? normalizeNewsCategory(category) : curr.category;
        const targetThumbnail = toHttpsThumbnail(imageUrl || thumbnail || curr.thumbnail) || '';
        const targetTags = tags ? (Array.isArray(tags) ? tags.join(',') : tags) : curr.tags;

        const rawAiSummary = aiSummary !== undefined ? aiSummary : ai_summary;
        let finalAiSummary = curr.ai_summary;
        if (rawAiSummary !== undefined) {
            if (Array.isArray(rawAiSummary)) {
                const cleanItems = rawAiSummary
                    .filter(Boolean)
                    .map(s => String(s).trim().replace(/^(?:[•\-\*]|\d+[\.\)])\s*/, '').trim())
                    .filter(s => {
                    if (s.length < 15 || s.length > 200) return false;
                    const lower = s.toLowerCase();
                    if (lower.includes('카카오톡') || lower.includes('jebo') || lower.includes('무단전재') || lower.includes('자료사진') || lower.includes('재배포 금지') || lower.includes('자동요약') || lower.includes('본문 보기를 권장') || lower.includes('all rights reserved')) return false;
                    return true;
                })
                    .slice(0, 3);
                if (cleanItems.length > 0) {
                    finalAiSummary = cleanItems.map(s => `• ${s}`).join('\n');
                }
            } else if (typeof rawAiSummary === 'string' && rawAiSummary.trim().length > 0) {
                const lines = rawAiSummary
                    .split(/\n+/)
                    .map(l => l.trim().replace(/^(?:[•\-\*]|\d+[\.\)])\s*/, '').trim())
                    .filter(l => l.length > 0)
                    .slice(0, 3);
                if (lines.length > 0) {
                    finalAiSummary = lines.map(l => `• ${l}`).join('\n');
                } else {
                    finalAiSummary = rawAiSummary.trim();
                }
            }
        }

        await pool.query(`
            UPDATE news
            SET title = $1, summary = $2, content = $3, category = $4,
                thumbnail = $5, ai_summary = $6, tags = $7,
                ai_processed = 1
            WHERE id = $8
        `, [
            targetTitle,
            targetSummary,
            targetContent,
            targetCategory,
            targetThumbnail,
            finalAiSummary,
            targetTags,
            id
        ]);

        invalidateNewsCache();

        logActivity('✏️', '뉴스콘텐츠수정', getActorLabel(c), `뉴스 #${id} "${String(targetTitle).slice(0, 32)}" 수정 완료`);

        return c.json({
            success: true,
            message: '뉴스가 성공적으로 업데이트되었습니다.',
            article: {
                id: Number(id),
                title: targetTitle,
                category: targetCategory,
                aiSummary: finalAiSummary,
                thumbnail: targetThumbnail,
                articleUrl: `https://veranex.app/news/${id}`
            }
        });
    } catch (error: any) {
        c.set('errorLogged', true);
        logApiError(c, 500, `뉴스 수정 실패 (#${id}): ` + (error.message || 'Server error'), undefined, error);
        return c.json({
            success: false,
            error: {
                code: 500,
                message: 'Failed to update news: ' + (error.message || 'Server error')
            }
        }, 500);
    }
};

news.post('/api/news/upload-image', bodyLimit({ maxSize: 25 * 1024 * 1024 }), handleUploadNewsImage);
news.post('/api/news/create', bodyLimit({ maxSize: 25 * 1024 * 1024 }), handleCreateNewsApi);
news.post('/api/news', bodyLimit({ maxSize: 25 * 1024 * 1024 }), handleCreateNewsApi);
news.post('/api/news/write', bodyLimit({ maxSize: 25 * 1024 * 1024 }), handleCreateNewsApi);
news.put('/api/news/:id', bodyLimit({ maxSize: 25 * 1024 * 1024 }), handleUpdateNewsApi);

export { handleCreateNewsApi, handleUpdateNewsApi, handleUploadNewsImage };
export default news;
