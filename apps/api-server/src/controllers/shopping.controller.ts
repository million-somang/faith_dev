import { isIP } from 'node:net';
import { getConnInfo } from '@hono/node-server/conninfo';
import type { Context } from 'hono';
import { CoupangApiError } from '../services/coupangClient.js';
import { shoppingService } from '../services/shopping.service.js';
import {
    ShoppingServiceError,
    type ShoppingClickInput,
    type ShoppingSortOption,
} from '../types/shopping.types.js';

const DEEPLINK_RATE_WINDOW_MS = 60 * 1000;
const DEEPLINK_MAX_PER_MIN = 20;
const deeplinkRateMap = new Map<string, { count: number; resetAt: number }>();
const CONTROL_CHAR_REGEX = /[\x00-\x1f\x7f]/;

const ALLOWED_SORTS = new Set<ShoppingSortOption>([
    'ranking',
    'discount',
    'price_asc',
    'price_desc',
    'rating',
]);

function normalizeValidIp(raw: string | undefined): string | null {
    if (typeof raw !== 'string') return null;
    const cleaned = raw.trim().replace(/^::ffff:/i, '');
    if (!cleaned || isIP(cleaned) === 0) return null;
    return cleaned;
}

function extractRightmostValidIp(headerValue: string | undefined): string | null {
    if (typeof headerValue !== 'string' || !headerValue.trim()) return null;
    const parts = headerValue.split(',');
    for (let i = parts.length - 1; i >= 0; i -= 1) {
        const valid = normalizeValidIp(parts[i]);
        if (valid) return valid;
    }
    return null;
}

/**
 * Trust model for /api/shopping/deeplink rate limiting (fail closed):
 * - TRUST_PROXY='true': trust the right-most valid proxy-appended IP in X-Forwarded-For
 *   (or valid X-Real-IP), preventing client-spoofed left-most XFF entries and empty tokens.
 * - Any other value (including unset or 'false', even over loopback 127.0.0.1 / ::1):
 *   never trust X-Forwarded-For / X-Real-IP; use socket IP or 'local-unknown'.
 */
function resolveDeeplinkClientIp(c: Context): string {
    let socketIp: string | null = null;
    try {
        const info = getConnInfo(c);
        socketIp = normalizeValidIp(info?.remote?.address);
    } catch {
        socketIp = null;
    }

    const trustProxyEnv = (process.env.TRUST_PROXY ?? '').trim().toLowerCase();
    const shouldTrustProxyHeaders = trustProxyEnv === 'true';

    if (shouldTrustProxyHeaders) {
        const forwardedIp = extractRightmostValidIp(c.req.header('x-forwarded-for'));
        if (forwardedIp) return forwardedIp;

        const realIp = normalizeValidIp(c.req.header('x-real-ip'));
        if (realIp) return realIp;
    }

    return socketIp ?? 'local-unknown';
}

function checkDeeplinkRateLimit(ip: string): boolean {
    const now = Date.now();
    if (deeplinkRateMap.size > 2000) {
        for (const [k, v] of deeplinkRateMap.entries()) {
            if (now > v.resetAt) deeplinkRateMap.delete(k);
        }
    }
    const entry = deeplinkRateMap.get(ip);
    if (!entry || now > entry.resetAt) {
        deeplinkRateMap.set(ip, { count: 1, resetAt: now + DEEPLINK_RATE_WINDOW_MS });
        return false;
    }
    if (entry.count >= DEEPLINK_MAX_PER_MIN) return true;
    entry.count += 1;
    return false;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isAllowedCoupangUrl(rawUrl: unknown): rawUrl is string {
    if (typeof rawUrl !== 'string' || CONTROL_CHAR_REGEX.test(rawUrl)) return false;
    const trimmed = rawUrl.trim();
    if (!trimmed || trimmed.length > 1000) return false;
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
        if (parsed.username !== '' || parsed.password !== '') return false;
        const host = parsed.hostname.toLowerCase();
        return host === 'coupang.com' || host.endsWith('.coupang.com');
    } catch {
        return false;
    }
}

function parsePositiveIntQuery(raw: string | undefined, defaultValue: number, fieldName: string): number {
    if (raw === undefined || raw.trim() === '') return defaultValue;
    const trimmed = raw.trim();
    if (!/^\d+$/.test(trimmed)) {
        throw new ShoppingServiceError('INVALID_INPUT', `유효한 ${fieldName} 값을 입력해 주세요.`, 400);
    }
    const parsed = Number(trimmed);
    if (!Number.isSafeInteger(parsed) || parsed < 1) {
        throw new ShoppingServiceError('INVALID_INPUT', `${fieldName} 값은 1 이상의 안전한 정수여야 합니다.`, 400);
    }
    return parsed;
}

function handleShoppingError(c: Context, err: unknown, logContext: string) {
    if (err instanceof CoupangApiError) {
        return c.json(
            {
                success: false,
                error: {
                    code: err.code,
                    message: err.message,
                },
            },
            err.httpStatus
        );
    }
    if (err instanceof ShoppingServiceError) {
        return c.json(
            {
                success: false,
                error: {
                    code: err.code,
                    message: err.message,
                },
            },
            err.httpStatus
        );
    }
    console.error(`[ShoppingController] ${logContext} error:`, err);
    return c.json(
        {
            success: false,
            error: {
                code: 'INTERNAL_ERROR',
                message: '쇼핑 요청을 처리하는 중 오류가 발생했습니다.',
            },
        },
        500
    );
}

export class ShoppingController {
    static getCategories(c: Context) {
        const categories = shoppingService.getCategories();
        return c.json({
            success: true,
            status: 'success',
            data: categories,
        });
    }

    static async getViral(c: Context) {
        try {
            const limit = Math.min(parsePositiveIntQuery(c.req.query('limit'), 4, 'limit'), 12);
            const result = await shoppingService.getViralCuratedProducts(limit);
            return c.json({
                success: true,
                status: 'success',
                data: result.items,
                meta: result.meta,
            });
        } catch (err) {
            return handleShoppingError(c, err, 'getViral');
        }
    }

    static async getGoldBox(c: Context) {
        try {
            const limit = Math.min(parsePositiveIntQuery(c.req.query('limit'), 20, 'limit'), 40);
            const result = await shoppingService.getGoldBoxProducts(limit);
            return c.json({
                success: true,
                status: 'success',
                data: result.items,
                meta: result.meta,
            });
        } catch (err) {
            return handleShoppingError(c, err, 'getGoldBox');
        }
    }

    static async getBest(c: Context) {
        try {
            const rawCategoryId = c.req.query('categoryId');
            let categoryId = 0;
            if (rawCategoryId !== undefined && rawCategoryId.trim() !== '') {
                const trimmed = rawCategoryId.trim();
                if (!/^\d+$/.test(trimmed)) {
                    throw new ShoppingServiceError('INVALID_INPUT', '유효한 카테고리 ID를 입력해 주세요.', 400);
                }
                categoryId = Number(trimmed);
                if (!shoppingService.isValidOfficialCategoryId(categoryId)) {
                    throw new ShoppingServiceError('INVALID_INPUT', '지원하지 않는 카테고리 ID입니다.', 400);
                }
            }

            const limit = Math.min(parsePositiveIntQuery(c.req.query('limit'), 8, 'limit'), 40);
            const result = await shoppingService.getBestProducts(categoryId, limit);
            return c.json({
                success: true,
                status: 'success',
                data: result.items,
                meta: result.meta,
            });
        } catch (err) {
            return handleShoppingError(c, err, 'getBest');
        }
    }

    static async getProducts(c: Context) {
        try {
            const rawKeyword = (c.req.query('keyword') ?? '').trim();
            if (rawKeyword.length > 80) {
                throw new ShoppingServiceError('INVALID_INPUT', '검색어는 80자 이하로 입력해 주세요.', 400);
            }

            const rawCategory = (c.req.query('category') ?? 'all').trim() || 'all';
            if (!shoppingService.isValidCategory(rawCategory)) {
                throw new ShoppingServiceError('INVALID_INPUT', '지원하지 않는 쇼핑 카테고리입니다.', 400);
            }

            const rawSort = (c.req.query('sort') ?? 'ranking').trim() || 'ranking';
            if (!ALLOWED_SORTS.has(rawSort as ShoppingSortOption)) {
                throw new ShoppingServiceError('INVALID_INPUT', '지원하지 않는 정렬 옵션입니다.', 400);
            }

            const rawRocket = (c.req.query('rocket') ?? '').trim().toLowerCase();
            let rocketOnly = false;
            if (rawRocket === 'true' || rawRocket === '1') {
                rocketOnly = true;
            } else if (rawRocket !== '' && rawRocket !== 'false' && rawRocket !== '0') {
                throw new ShoppingServiceError(
                    'INVALID_INPUT',
                    'rocket 파라미터는 true/false 또는 1/0 이어야 합니다.',
                    400
                );
            }

            const page = parsePositiveIntQuery(c.req.query('page'), 1, 'page');
            const limit = Math.min(parsePositiveIntQuery(c.req.query('limit'), 20, 'limit'), 40);

            const result = await shoppingService.getProducts({
                keyword: rawKeyword,
                category: rawCategory,
                sort: rawSort as ShoppingSortOption,
                rocketOnly,
                page,
                limit,
            });

            return c.json({
                success: true,
                status: 'success',
                data: result.items,
                meta: result.meta,
            });
        } catch (err) {
            return handleShoppingError(c, err, 'getProducts');
        }
    }

    static async trackClick(c: Context) {
        try {
            const body = (await c.req.json().catch(() => null)) as unknown;
            if (!isPlainObject(body)) {
                throw new ShoppingServiceError(
                    'INVALID_INPUT',
                    '유효한 상품 식별자(id 또는 productId)가 필요합니다.',
                    400
                );
            }

            const input: ShoppingClickInput = {};
            if (body.id !== undefined && body.id !== null) {
                if (typeof body.id !== 'number' || !Number.isInteger(body.id) || body.id <= 0) {
                    throw new ShoppingServiceError(
                        'INVALID_INPUT',
                        '유효한 상품 식별자(id 또는 productId)가 필요합니다.',
                        400
                    );
                }
                input.id = body.id;
            }

            if (body.productId !== undefined) {
                if (
                    typeof body.productId !== 'string' ||
                    !body.productId.trim() ||
                    body.productId.trim().length > 64
                ) {
                    throw new ShoppingServiceError(
                        'INVALID_INPUT',
                        '유효한 상품 식별자(id 또는 productId)가 필요합니다.',
                        400
                    );
                }
                input.productId = body.productId.trim();
            }

            if (input.id === undefined && input.productId === undefined) {
                throw new ShoppingServiceError(
                    'INVALID_INPUT',
                    '유효한 상품 식별자(id 또는 productId)가 필요합니다.',
                    400
                );
            }

            const result = await shoppingService.recordClick(input);
            return c.json({
                success: true,
                data: result,
            });
        } catch (err) {
            return handleShoppingError(c, err, 'trackClick');
        }
    }

    static async createDeepLink(c: Context) {
        try {
            const clientIp = resolveDeeplinkClientIp(c);
            if (checkDeeplinkRateLimit(clientIp)) {
                return c.json(
                    {
                        success: false,
                        error: {
                            code: 'RATE_LIMITED',
                            message: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.',
                        },
                    },
                    429
                );
            }

            const body = (await c.req.json().catch(() => null)) as unknown;
            if (!isPlainObject(body)) {
                throw new ShoppingServiceError('INVALID_INPUT', '올바른 요청 본문 형식이 아닙니다.', 400);
            }

            const rawUrls = body.urls;
            if (!Array.isArray(rawUrls) || rawUrls.length === 0 || rawUrls.length > 10) {
                throw new ShoppingServiceError(
                    'INVALID_INPUT',
                    'URL 목록은 1~10개까지 입력 가능합니다.',
                    400
                );
            }

            const validUrls = rawUrls
                .filter((u): u is string => isAllowedCoupangUrl(u))
                .map((u) => u.trim());
            if (validUrls.length !== rawUrls.length) {
                throw new ShoppingServiceError(
                    'INVALID_INPUT',
                    '허용된 쿠팡 도메인 URL만 변환할 수 있습니다.',
                    400
                );
            }

            const subId = typeof body.subId === 'string' ? body.subId.trim().slice(0, 64) : '';
            const deepLinks = await shoppingService.createDeepLink(validUrls, subId);
            return c.json({
                success: true,
                status: 'success',
                data: deepLinks,
            });
        } catch (err) {
            return handleShoppingError(c, err, 'createDeepLink');
        }
    }
}
