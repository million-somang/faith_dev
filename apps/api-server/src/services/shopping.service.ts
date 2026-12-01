import { pool } from '@faithportal/database';
import {
    CoupangApiError,
    createCoupangClient,
    type CoupangProduct,
} from './coupangClient.js';
import {
    ShoppingAdminService,
    type ResolvedCoupangCredentials,
} from './shopping-admin.service.js';
import {
    ALLOWED_MALL_CATEGORIES,
    COUPANG_OFFICIAL_CATEGORIES,
    MALL_CATEGORIES,
    type DisplaySectionId,
    type MallCategoryId,
} from '../types/shopping-admin.types.js';
import type {
    PublicShoppingCategory,
    ShoppingClickInput,
    ShoppingClickResult,
    ShoppingDeepLinkDTO,
    ShoppingListResult,
    ShoppingProductDTO,
    ShoppingProductsQuery,
    ShoppingProductsResult,
    ShoppingResponseMeta,
    ShoppingSortOption,
} from '../types/shopping.types.js';

interface DbShoppingProductRow {
    id: number;
    coupang_product_id: string;
    source_type: string;
    coupang_category_id: number | null;
    coupang_category_name: string | null;
    mall_category: string;
    display_section: string;
    product_name: string;
    product_price: number;
    original_price: number | null;
    discount_rate: number | null;
    product_image: string | null;
    product_url: string;
    original_url: string | null;
    is_rocket: number;
    is_free_shipping: number;
    rating: number | null;
    review_count: number | null;
    curation_point: string | null;
    badge_tag: string | null;
    is_pinned: number;
    sort_order: number;
    status: string;
    click_count: number;
}

interface CacheEntry<T> {
    data: T;
    expiresAt: number;
    staleUntil: number;
}

const MAX_CACHE_ENTRIES = 200;
const MAX_LIVE_FETCH_LIMIT = 40;
const memoryCache = new Map<string, CacheEntry<unknown>>();

function getFromCache<T>(key: string): { data: T; isStale: boolean } | null {
    const entry = memoryCache.get(key);
    if (!entry) return null;

    const now = Date.now();
    if (now <= entry.expiresAt) {
        return { data: entry.data as T, isStale: false };
    }
    if (now <= entry.staleUntil) {
        return { data: entry.data as T, isStale: true };
    }

    memoryCache.delete(key);
    return null;
}

function setToCache<T>(key: string, data: T, ttlMinutes = 15, staleGraceMinutes = 60): void {
    if (memoryCache.size >= MAX_CACHE_ENTRIES && !memoryCache.has(key)) {
        const oldestKey = memoryCache.keys().next().value;
        if (oldestKey !== undefined) {
            memoryCache.delete(oldestKey);
        }
    }
    const now = Date.now();
    memoryCache.set(key, {
        data,
        expiresAt: now + ttlMinutes * 60_000,
        staleUntil: now + (ttlMinutes + staleGraceMinutes) * 60_000,
    });
}

export function invalidateShoppingCache(): void {
    memoryCache.clear();
}

export const PUBLIC_SHOPPING_CATEGORIES: PublicShoppingCategory[] = [
    { id: 'curation', name: '신박 꿀템', icon: 'fas fa-wand-magic-sparkles', coupangCategoryId: 1016 },
    { id: 'all', name: '전체 핫딜', icon: 'fas fa-fire', coupangCategoryId: 0 },
    { id: 'digital', name: '가전 · 디지털', icon: 'fas fa-laptop', coupangCategoryId: 1016 },
    { id: 'food', name: '식품 · 건강', icon: 'fas fa-utensils', coupangCategoryId: 1012 },
    { id: 'living', name: '생활 · 주방', icon: 'fas fa-blender', coupangCategoryId: 1014 },
    { id: 'fashion', name: '패션 · 잡화', icon: 'fas fa-tshirt', coupangCategoryId: 1001 },
    { id: 'beauty', name: '뷰티 · 케어', icon: 'fas fa-spa', coupangCategoryId: 1010 },
    { id: 'home', name: '홈 · 인테리어', icon: 'fas fa-couch', coupangCategoryId: 1015 },
    { id: 'sports', name: '스포츠 · 레저', icon: 'fas fa-running', coupangCategoryId: 1017 },
    { id: 'pets', name: '반려동물', icon: 'fas fa-paw', coupangCategoryId: 1029 },
    { id: 'etc', name: '기타', icon: 'fas fa-box', coupangCategoryId: 1019 },
];

const MALL_CATEGORY_LABEL_MAP: Record<string, string> = Object.fromEntries(
    MALL_CATEGORIES.map((c) => [c.id, c.label.replace(/^[^\p{L}\p{N}]+\s*/u, '').trim()])
);

const MALL_CATEGORY_TO_OFFICIAL_ID: Record<MallCategoryId, number> = {
    curation: 1016,
    digital: 1016,
    food: 1012,
    living: 1014,
    fashion: 1001,
    beauty: 1010,
    home: 1015,
    sports: 1017,
    pets: 1029,
    etc: 1019,
};

const OFFICIAL_CATEGORY_MAP = new Map<number, { id: number; name: string; defaultMallCategory: MallCategoryId }>(
    COUPANG_OFFICIAL_CATEGORIES.map((cat) => [cat.id, cat])
);

function normalizeCategoryToken(raw: string): string {
    return raw.toLowerCase().replace(/[\s·/_-]+/g, '').trim();
}

const CATEGORY_NAME_TO_MALL = new Map<string, MallCategoryId>();
for (const cat of COUPANG_OFFICIAL_CATEGORIES) {
    CATEGORY_NAME_TO_MALL.set(normalizeCategoryToken(cat.name), cat.defaultMallCategory);
}
for (const cat of MALL_CATEGORIES) {
    const clean = cat.label.replace(/^[^\p{L}\p{N}]+\s*/u, '').trim();
    CATEGORY_NAME_TO_MALL.set(normalizeCategoryToken(clean), cat.id);
}
CATEGORY_NAME_TO_MALL.set(normalizeCategoryToken('로켓프레시'), 'food');
CATEGORY_NAME_TO_MALL.set(normalizeCategoryToken('패션'), 'fashion');
CATEGORY_NAME_TO_MALL.set(normalizeCategoryToken('뷰티'), 'beauty');
CATEGORY_NAME_TO_MALL.set(normalizeCategoryToken('반려동물'), 'pets');
CATEGORY_NAME_TO_MALL.set(normalizeCategoryToken('가전'), 'digital');

function inferMallCategoryFromCategoryName(categoryName: string | undefined): MallCategoryId | null {
    if (!categoryName || !categoryName.trim()) return null;
    const token = normalizeCategoryToken(categoryName);
    if (!token) return null;
    const exact = CATEGORY_NAME_TO_MALL.get(token);
    if (exact) return exact;
    for (const [knownToken, mallCat] of CATEGORY_NAME_TO_MALL.entries()) {
        if (knownToken.length >= 2 && (token.includes(knownToken) || knownToken.includes(token))) {
            return mallCat;
        }
    }
    return null;
}

function clampDiscountRate(rawDiscount: number | null | undefined, price: number, originalPrice: number | null): number {
    let rate = 0;
    if (typeof rawDiscount === 'number' && Number.isFinite(rawDiscount) && rawDiscount > 0) {
        rate = Math.round(rawDiscount);
    } else if (originalPrice !== null && originalPrice > price && originalPrice > 0) {
        rate = Math.round(((originalPrice - price) / originalPrice) * 100);
    }
    return Math.min(99, Math.max(0, rate));
}

function sanitizeRating(rawRating: unknown): number | null {
    if (rawRating === null || rawRating === undefined || rawRating === '') return null;
    const num = typeof rawRating === 'number' ? rawRating : Number(rawRating);
    if (!Number.isFinite(num) || num <= 0) {
        return null;
    }
    return Math.min(5, Math.round(num * 10) / 10);
}

function escapeLikePattern(raw: string): string {
    return raw.replace(/[\\%_]/g, '\\$&');
}

function mapDbRowToDto(row: DbShoppingProductRow, rank: number): ShoppingProductDTO {
    const productPrice = Math.max(0, Math.round(Number(row.product_price) || 0));
    const originalPrice =
        row.original_price !== null && Number(row.original_price) > 0
            ? Math.round(Number(row.original_price))
            : null;
    const mallCategory = String(row.mall_category || 'etc');

    return {
        id: Number(row.id),
        productId: String(row.coupang_product_id),
        productName: String(row.product_name),
        productPrice,
        originalPrice,
        discountRate: clampDiscountRate(row.discount_rate, productPrice, originalPrice),
        productImage: String(row.product_image || ''),
        productUrl: String(row.product_url),
        categoryName: String(
            row.coupang_category_name || MALL_CATEGORY_LABEL_MAP[mallCategory] || '기타'
        ),
        mallCategory,
        displaySection: String(row.display_section || 'general'),
        isRocket: Boolean(row.is_rocket),
        isFreeShipping: Boolean(row.is_free_shipping),
        rating: sanitizeRating(row.rating),
        reviewCount: Math.max(0, Math.round(Number(row.review_count) || 0)),
        curationPoint: row.curation_point && row.curation_point.trim() ? row.curation_point.trim() : null,
        badgeTag: row.badge_tag && row.badge_tag.trim() ? row.badge_tag.trim() : null,
        isPinned: Boolean(row.is_pinned),
        rank,
    };
}

function mapCoupangProductToDto(
    item: CoupangProduct,
    resolvedMallCategory: MallCategoryId | string,
    resolvedSection: DisplaySectionId | string,
    fallbackCategoryName: string,
    rank: number
): ShoppingProductDTO {
    const productPrice = Math.max(0, Math.round(Number(item.productPrice) || 0));
    const originalPrice =
        typeof item.originalPrice === 'number' && Number.isFinite(item.originalPrice) && item.originalPrice > 0
            ? Math.round(item.originalPrice)
            : null;

    return {
        id: null,
        productId: String(item.productId),
        productName: item.productName,
        productPrice,
        originalPrice,
        discountRate: clampDiscountRate(item.discountRate, productPrice, originalPrice),
        productImage: item.productImage || '',
        productUrl: item.productUrl || '',
        categoryName: item.categoryName || fallbackCategoryName,
        mallCategory: resolvedMallCategory,
        displaySection: resolvedSection,
        isRocket: Boolean(item.isRocket),
        isFreeShipping: Boolean(item.isFreeShipping),
        rating: sanitizeRating(item.rating),
        reviewCount: typeof item.reviewCount === 'number' && Number.isFinite(item.reviewCount) && item.reviewCount >= 0 ? Math.round(item.reviewCount) : 0,
        curationPoint: item.curationPoint && item.curationPoint.trim() ? item.curationPoint.trim() : null,
        badgeTag: resolvedSection === 'goldbox' ? '골드박스' : null,
        isPinned: false,
        rank,
    };
}

function dedupeAndRankProducts(items: ShoppingProductDTO[], startRank = 1): ShoppingProductDTO[] {
    const seen = new Set<string>();
    const result: ShoppingProductDTO[] = [];
    for (const item of items) {
        if (!item.productId || seen.has(item.productId)) {
            continue;
        }
        seen.add(item.productId);
        result.push({
            ...item,
            rank: startRank + result.length,
        });
    }
    return result;
}

function getCredentialCacheTag(creds: ResolvedCoupangCredentials): string {
    const keyTail = creds.accessKey ? creds.accessKey.slice(-6) : 'none';
    return `${creds.source}:${keyTail}:${creds.defaultSubId}`;
}

function extractErrorReason(err: unknown): string {
    if (err instanceof CoupangApiError) {
        return err.code;
    }
    if (err instanceof Error && err.name) {
        return err.name;
    }
    return 'COUPANG_UPSTREAM_ERROR';
}

interface NormalizedCategoryFilter {
    mode: 'all' | 'curation' | 'mall' | 'official';
    mallCategory: MallCategoryId | 'all';
    officialCatId: number;
    categoryLabel: string;
}

export class ShoppingService {
    public getCategories(): PublicShoppingCategory[] {
        return PUBLIC_SHOPPING_CATEGORIES;
    }

    public isValidOfficialCategoryId(categoryId: number): boolean {
        return categoryId === 0 || OFFICIAL_CATEGORY_MAP.has(categoryId);
    }

    public isValidCategory(rawCategory: string): boolean {
        const trimmed = rawCategory.trim();
        if (!trimmed || trimmed === 'all' || trimmed === '0') {
            return true;
        }
        if (ALLOWED_MALL_CATEGORIES.has(trimmed as MallCategoryId)) {
            return true;
        }
        if (/^\d+$/.test(trimmed)) {
            return OFFICIAL_CATEGORY_MAP.has(Number(trimmed));
        }
        return false;
    }

    private normalizeCategoryFilter(rawCategory: string): NormalizedCategoryFilter {
        const trimmed = rawCategory.trim();
        if (!trimmed || trimmed === 'all' || trimmed === '0') {
            return {
                mode: 'all',
                mallCategory: 'all',
                officialCatId: 1016,
                categoryLabel: '전체 핫딜',
            };
        }
        if (trimmed === 'curation') {
            return {
                mode: 'curation',
                mallCategory: 'curation',
                officialCatId: 1016,
                categoryLabel: '신박 꿀템',
            };
        }
        if (ALLOWED_MALL_CATEGORIES.has(trimmed as MallCategoryId)) {
            const mallCat = trimmed as MallCategoryId;
            return {
                mode: 'mall',
                mallCategory: mallCat,
                officialCatId: MALL_CATEGORY_TO_OFFICIAL_ID[mallCat],
                categoryLabel: MALL_CATEGORY_LABEL_MAP[mallCat] || '기타',
            };
        }
        const numericId = Number(trimmed);
        const official = OFFICIAL_CATEGORY_MAP.get(numericId);
        if (official) {
            return {
                mode: 'official',
                mallCategory: official.defaultMallCategory,
                officialCatId: official.id,
                categoryLabel: official.name,
            };
        }
        return {
            mode: 'all',
            mallCategory: 'all',
            officialCatId: 1016,
            categoryLabel: '전체 핫딜',
        };
    }

    /**
     * 상단 화제의 신박템 & 아이디어 상품 조회 (DB 우선 + Live 보충)
     */
    public async getViralCuratedProducts(limit = 4): Promise<ShoppingListResult> {
        const safeLimit = Number.isSafeInteger(limit) && limit >= 1 ? Math.min(limit, 12) : 4;
        await ShoppingAdminService.ensureTables();
        const creds = await ShoppingAdminService.resolveCredentials();
        const isConfigured = Boolean(creds.accessKey && creds.secretKey);
        const cacheKey = `viral:${safeLimit}:${getCredentialCacheTag(creds)}`;

        const cached = getFromCache<ShoppingListResult>(cacheKey);
        if (cached && !cached.isStale) {
            return {
                items: cached.data.items,
                meta: {
                    ...cached.data.meta,
                    source: 'cache',
                    cached: true,
                },
            };
        }

        const primaryRes = await pool.query(
            `SELECT * FROM shopping_products
             WHERE status = 'active' AND COALESCE(is_deleted, 0) = 0
               AND (display_section = 'viral' OR mall_category = 'curation')
             ORDER BY is_pinned DESC, sort_order ASC, click_count DESC, id DESC
             LIMIT $1`,
            [safeLimit]
        );
        let dbItems = (primaryRes.rows as DbShoppingProductRow[]).map((row, idx) =>
            mapDbRowToDto(row, idx + 1)
        );

        if (dbItems.length < safeLimit) {
            const featuredRes = await pool.query(
                `SELECT * FROM shopping_products
                 WHERE status = 'active' AND COALESCE(is_deleted, 0) = 0
                   AND display_section = 'featured'
                 ORDER BY is_pinned DESC, sort_order ASC, click_count DESC, id DESC
                 LIMIT $1`,
                [safeLimit]
            );
            const featuredItems = (featuredRes.rows as DbShoppingProductRow[]).map((row, idx) =>
                mapDbRowToDto(row, idx + 1)
            );
            dbItems = dedupeAndRankProducts([...dbItems, ...featuredItems]).slice(0, safeLimit);
        }

        if (dbItems.length >= safeLimit) {
            const result: ShoppingListResult = {
                items: dbItems,
                meta: {
                    source: 'db',
                    isConfigured,
                    isLiveApi: false,
                    cached: false,
                    total: dbItems.length,
                },
            };
            setToCache(cacheKey, result, 15);
            return result;
        }

        if (isConfigured) {
            try {
                const client = createCoupangClient(creds.accessKey, creds.secretKey, creds.defaultSubId);
                const liveRaw = await client.getBestCategories(1016, Math.max(safeLimit, 8), creds.defaultSubId);
                const liveDtos = liveRaw.map((item, idx) =>
                    mapCoupangProductToDto(item, 'curation', 'viral', '신박 꿀템', idx + 1)
                );
                const merged = dedupeAndRankProducts([...dbItems, ...liveDtos]).slice(0, safeLimit);
                const source = dbItems.length > 0 ? 'hybrid' : 'coupang_api';
                const result: ShoppingListResult = {
                    items: merged,
                    meta: {
                        source,
                        isConfigured: true,
                        isLiveApi: true,
                        cached: false,
                        total: merged.length,
                    },
                };
                setToCache(cacheKey, result, 15);
                return result;
            } catch (err) {
                const reason = extractErrorReason(err);
                if (dbItems.length > 0) {
                    return {
                        items: dbItems,
                        meta: {
                            source: 'db',
                            isConfigured: true,
                            isLiveApi: false,
                            cached: false,
                            total: dbItems.length,
                            reason,
                        },
                    };
                }
                if (cached && cached.isStale) {
                    return {
                        items: cached.data.items,
                        meta: {
                            ...cached.data.meta,
                            source: 'cache',
                            cached: true,
                            reason,
                        },
                    };
                }
                throw err;
            }
        }

        if (dbItems.length > 0) {
            const result: ShoppingListResult = {
                items: dbItems,
                meta: {
                    source: 'db',
                    isConfigured: false,
                    isLiveApi: false,
                    cached: false,
                    total: dbItems.length,
                },
            };
            setToCache(cacheKey, result, 15);
            return result;
        }

        return {
            items: [],
            meta: {
                source: 'empty',
                isConfigured: false,
                isLiveApi: false,
                cached: false,
                total: 0,
                reason: 'COUPANG_NOT_CONFIGURED',
            },
        };
    }

    /**
     * 오늘의 골드박스 타임세일 상품 조회
     */
    public async getGoldBoxProducts(limit = 20): Promise<ShoppingListResult> {
        const safeLimit = Number.isSafeInteger(limit) && limit >= 1 ? Math.min(limit, MAX_LIVE_FETCH_LIMIT) : 20;
        await ShoppingAdminService.ensureTables();
        const creds = await ShoppingAdminService.resolveCredentials();
        const isConfigured = Boolean(creds.accessKey && creds.secretKey);
        const cacheKey = `goldbox:${safeLimit}:${getCredentialCacheTag(creds)}`;

        const cached = getFromCache<ShoppingListResult>(cacheKey);
        if (cached && !cached.isStale) {
            return {
                items: cached.data.items,
                meta: {
                    ...cached.data.meta,
                    source: 'cache',
                    cached: true,
                },
            };
        }

        const dbRes = await pool.query(
            `SELECT * FROM shopping_products
             WHERE status = 'active' AND COALESCE(is_deleted, 0) = 0
               AND display_section = 'goldbox'
             ORDER BY is_pinned DESC, sort_order ASC, click_count DESC, id DESC
             LIMIT $1`,
            [safeLimit]
        );
        const dbItems = (dbRes.rows as DbShoppingProductRow[]).map((row, idx) =>
            mapDbRowToDto(row, idx + 1)
        );

        if (isConfigured) {
            try {
                const client = createCoupangClient(creds.accessKey, creds.secretKey, creds.defaultSubId);
                const liveRaw = await client.getGoldBoxProducts(creds.defaultSubId);
                const liveDtos = liveRaw.map((item, idx) =>
                    mapCoupangProductToDto(item, 'etc', 'goldbox', '골드박스 특가', idx + 1)
                );
                const merged = dedupeAndRankProducts([...dbItems, ...liveDtos]).slice(0, safeLimit);
                const source = dbItems.length > 0 ? 'hybrid' : 'coupang_api';
                const result: ShoppingListResult = {
                    items: merged,
                    meta: {
                        source,
                        isConfigured: true,
                        isLiveApi: true,
                        cached: false,
                        total: merged.length,
                    },
                };
                setToCache(cacheKey, result, 15);
                return result;
            } catch (err) {
                const reason = extractErrorReason(err);
                if (dbItems.length > 0) {
                    return {
                        items: dbItems,
                        meta: {
                            source: 'db',
                            isConfigured: true,
                            isLiveApi: false,
                            cached: false,
                            total: dbItems.length,
                            reason,
                        },
                    };
                }
                if (cached && cached.isStale) {
                    return {
                        items: cached.data.items,
                        meta: {
                            ...cached.data.meta,
                            source: 'cache',
                            cached: true,
                            reason,
                        },
                    };
                }
                throw err;
            }
        }

        if (dbItems.length > 0) {
            const result: ShoppingListResult = {
                items: dbItems,
                meta: {
                    source: 'db',
                    isConfigured: false,
                    isLiveApi: false,
                    cached: false,
                    total: dbItems.length,
                },
            };
            setToCache(cacheKey, result, 15);
            return result;
        }

        return {
            items: [],
            meta: {
                source: 'empty',
                isConfigured: false,
                isLiveApi: false,
                cached: false,
                total: 0,
                reason: 'COUPANG_NOT_CONFIGURED',
            },
        };
    }

    /**
     * 카테고리별 베스트 랭킹 상품 조회
     */
    public async getBestProducts(categoryId = 0, limit = 8): Promise<ShoppingListResult> {
        const safeLimit = Number.isSafeInteger(limit) && limit >= 1 ? Math.min(limit, MAX_LIVE_FETCH_LIMIT) : 8;
        await ShoppingAdminService.ensureTables();
        const creds = await ShoppingAdminService.resolveCredentials();
        const isConfigured = Boolean(creds.accessKey && creds.secretKey);
        const cacheKey = `best:${categoryId}:${safeLimit}:${getCredentialCacheTag(creds)}`;

        const cached = getFromCache<ShoppingListResult>(cacheKey);
        if (cached && !cached.isStale) {
            return {
                items: cached.data.items,
                meta: {
                    ...cached.data.meta,
                    source: 'cache',
                    cached: true,
                },
            };
        }

        const official = categoryId === 0 ? undefined : OFFICIAL_CATEGORY_MAP.get(categoryId);
        const officialCatId = official ? official.id : 1016;
        const mallCategory = official ? official.defaultMallCategory : 'digital';
        const fallbackLabel = official ? official.name : '베스트 상품';

        const dbRes =
            categoryId === 0
                ? await pool.query(
                      `SELECT * FROM shopping_products
                       WHERE status = 'active' AND COALESCE(is_deleted, 0) = 0
                       ORDER BY is_pinned DESC, sort_order ASC, click_count DESC, id DESC
                       LIMIT $1`,
                      [safeLimit]
                  )
                : await pool.query(
                      `SELECT * FROM shopping_products
                       WHERE status = 'active' AND COALESCE(is_deleted, 0) = 0
                         AND (coupang_category_id = $1 OR mall_category = $2)
                       ORDER BY is_pinned DESC, sort_order ASC, click_count DESC, id DESC
                       LIMIT $3`,
                      [officialCatId, mallCategory, safeLimit]
                  );

        const dbItems = (dbRes.rows as DbShoppingProductRow[]).map((row, idx) =>
            mapDbRowToDto(row, idx + 1)
        );

        if (isConfigured) {
            try {
                const client = createCoupangClient(creds.accessKey, creds.secretKey, creds.defaultSubId);
                const liveRaw = await client.getBestCategories(
                    officialCatId,
                    Math.max(safeLimit, 20),
                    creds.defaultSubId
                );
                const liveDtos = liveRaw.map((item, idx) =>
                    mapCoupangProductToDto(item, mallCategory, 'general', fallbackLabel, idx + 1)
                );
                const merged = dedupeAndRankProducts([...dbItems, ...liveDtos]).slice(0, safeLimit);
                const source = dbItems.length > 0 ? 'hybrid' : 'coupang_api';
                const result: ShoppingListResult = {
                    items: merged,
                    meta: {
                        source,
                        isConfigured: true,
                        isLiveApi: true,
                        cached: false,
                        total: merged.length,
                    },
                };
                setToCache(cacheKey, result, 15);
                return result;
            } catch (err) {
                const reason = extractErrorReason(err);
                if (dbItems.length > 0) {
                    return {
                        items: dbItems,
                        meta: {
                            source: 'db',
                            isConfigured: true,
                            isLiveApi: false,
                            cached: false,
                            total: dbItems.length,
                            reason,
                        },
                    };
                }
                if (cached && cached.isStale) {
                    return {
                        items: cached.data.items,
                        meta: {
                            ...cached.data.meta,
                            source: 'cache',
                            cached: true,
                            reason,
                        },
                    };
                }
                throw err;
            }
        }

        if (dbItems.length > 0) {
            const result: ShoppingListResult = {
                items: dbItems,
                meta: {
                    source: 'db',
                    isConfigured: false,
                    isLiveApi: false,
                    cached: false,
                    total: dbItems.length,
                },
            };
            setToCache(cacheKey, result, 15);
            return result;
        }

        return {
            items: [],
            meta: {
                source: 'empty',
                isConfigured: false,
                isLiveApi: false,
                cached: false,
                total: 0,
                reason: 'COUPANG_NOT_CONFIGURED',
            },
        };
    }

    /**
     * 상품 목록 검색, 카테고리/로켓 필터링, 정렬 및 페이지네이션
     */
    public async getProducts(query: ShoppingProductsQuery): Promise<ShoppingProductsResult> {
        await ShoppingAdminService.ensureTables();
        const creds = await ShoppingAdminService.resolveCredentials();
        const isConfigured = Boolean(creds.accessKey && creds.secretKey);
        const keyword = query.keyword.trim();
        const normalizedCategory = this.normalizeCategoryFilter(query.category);
        const credTag = getCredentialCacheTag(creds);
        const cacheKey = `products:${keyword}:${query.category}:${query.sort}:${query.rocketOnly ? 1 : 0}:${query.page}:${query.limit}:${credTag}`;

        const cached = getFromCache<ShoppingProductsResult>(cacheKey);
        if (cached && !cached.isStale) {
            return {
                items: cached.data.items,
                meta: {
                    ...cached.data.meta,
                    source: 'cache',
                    cached: true,
                },
            };
        }

        const conditions: string[] = [`status = 'active'`, `COALESCE(is_deleted, 0) = 0`];
        const params: Array<string | number> = [];

        if (normalizedCategory.mode === 'curation') {
            conditions.push(`(mall_category = 'curation' OR display_section IN ('viral', 'featured'))`);
        } else if (normalizedCategory.mode === 'mall') {
            params.push(normalizedCategory.mallCategory);
            conditions.push(`mall_category = $${params.length}`);
        } else if (normalizedCategory.mode === 'official') {
            params.push(normalizedCategory.officialCatId);
            const catIdIdx = params.length;
            params.push(normalizedCategory.mallCategory);
            const mallIdx = params.length;
            conditions.push(`(coupang_category_id = $${catIdIdx} OR mall_category = $${mallIdx})`);
        }

        if (query.rocketOnly) {
            conditions.push(`is_rocket = 1`);
        }

        if (keyword) {
            const escaped = `%${escapeLikePattern(keyword.toLowerCase())}%`;
            params.push(escaped);
            const idx1 = params.length;
            params.push(escaped);
            const idx2 = params.length;
            params.push(escaped);
            const idx3 = params.length;
            conditions.push(
                `(LOWER(product_name) LIKE $${idx1} ESCAPE '\\' OR LOWER(COALESCE(curation_point, '')) LIKE $${idx2} ESCAPE '\\' OR LOWER(COALESCE(badge_tag, '')) LIKE $${idx3} ESCAPE '\\')`
            );
        }

        const dbOrderBy = this.getDbOrderByClause(query.sort);
        const safePage = Number.isSafeInteger(query.page) && query.page >= 1 ? query.page : 1;
        const safeLimit = Number.isSafeInteger(query.limit) && query.limit >= 1 ? Math.min(query.limit, MAX_LIVE_FETCH_LIMIT) : 20;
        const rawRequestedLimit = safePage * safeLimit;
        const dbFetchLimit =
            Number.isFinite(rawRequestedLimit) && rawRequestedLimit <= Number.MAX_SAFE_INTEGER
                ? Math.min(100_000, Math.max(1000, rawRequestedLimit))
                : 100_000;
        params.push(dbFetchLimit);
        const limitIdx = params.length;

        const dbRes = await pool.query(
            `SELECT * FROM shopping_products
             WHERE ${conditions.join(' AND ')}
             ORDER BY ${dbOrderBy}
             LIMIT $${limitIdx}`,
            params
        );
        const dbItems = (dbRes.rows as DbShoppingProductRow[]).map((row, idx) =>
            mapDbRowToDto(row, idx + 1)
        );

        let liveItems: ShoppingProductDTO[] = [];
        let usedLiveApi = false;
        let liveErrorReason: string | undefined;

        const shouldFetchLive =
            isConfigured && (keyword.length > 0 || dbItems.length < MAX_LIVE_FETCH_LIMIT);

        if (shouldFetchLive) {
            const rawLiveKey = keyword
                ? `raw:search:${keyword}:${credTag}`
                : `raw:best:${normalizedCategory.officialCatId}:${credTag}`;
            const cachedRawLive = getFromCache<CoupangProduct[]>(rawLiveKey);

            try {
                let rawProducts: CoupangProduct[];
                if (cachedRawLive && !cachedRawLive.isStale) {
                    rawProducts = cachedRawLive.data;
                } else {
                    const client = createCoupangClient(creds.accessKey, creds.secretKey, creds.defaultSubId);
                    rawProducts = keyword
                        ? await client.searchProducts(keyword, MAX_LIVE_FETCH_LIMIT, creds.defaultSubId)
                        : await client.getBestCategories(normalizedCategory.officialCatId, MAX_LIVE_FETCH_LIMIT, creds.defaultSubId);
                    setToCache(rawLiveKey, rawProducts, keyword ? 10 : 15);
                }

                const targetMallCategory =
                    normalizedCategory.mallCategory === 'all' ? 'etc' : normalizedCategory.mallCategory;
                const targetSection = normalizedCategory.mode === 'curation' ? 'viral' : 'general';

                const mappedLiveItems: ShoppingProductDTO[] = [];
                for (let idx = 0; idx < rawProducts.length; idx += 1) {
                    const item = rawProducts[idx]!;
                    const inferredCategory = keyword
                        ? inferMallCategoryFromCategoryName(item.categoryName)
                        : null;
                    if (
                        keyword &&
                        (normalizedCategory.mode === 'mall' || normalizedCategory.mode === 'official') &&
                        inferredCategory !== null &&
                        inferredCategory !== normalizedCategory.mallCategory
                    ) {
                        continue;
                    }
                    const resolvedMallCategory =
                        normalizedCategory.mode === 'curation'
                            ? 'curation'
                            : inferredCategory ?? targetMallCategory;
                    mappedLiveItems.push(
                        mapCoupangProductToDto(
                            item,
                            resolvedMallCategory,
                            targetSection,
                            normalizedCategory.categoryLabel,
                            idx + 1
                        )
                    );
                }
                liveItems = mappedLiveItems;
                usedLiveApi = true;
            } catch (err) {
                liveErrorReason = extractErrorReason(err);
                if (dbItems.length === 0) {
                    if (cached && cached.isStale) {
                        return {
                            items: cached.data.items,
                            meta: {
                                ...cached.data.meta,
                                source: 'cache',
                                cached: true,
                                reason: liveErrorReason,
                            },
                        };
                    }
                    throw err;
                }
            }
        }

        let merged = dedupeAndRankProducts([...dbItems, ...liveItems]);
        if (query.rocketOnly) {
            merged = merged.filter((item) => item.isRocket);
        }

        merged = this.sortProducts(merged, query.sort);

        const total = merged.length;
        const start = (query.page - 1) * query.limit;
        const paged = merged.slice(start, start + query.limit).map((item, idx) => ({
            ...item,
            rank: start + idx + 1,
        }));
        const hasMore = start + paged.length < total;

        let source: ShoppingResponseMeta['source'];
        let reason: string | undefined = liveErrorReason;
        if (total === 0 && !isConfigured && !usedLiveApi) {
            source = 'empty';
            reason = 'COUPANG_NOT_CONFIGURED';
        } else if (usedLiveApi && dbItems.length > 0) {
            source = 'hybrid';
        } else if (usedLiveApi) {
            source = 'coupang_api';
        } else if (dbItems.length > 0) {
            source = 'db';
        } else {
            source = 'empty';
        }

        const result: ShoppingProductsResult = {
            items: paged,
            meta: {
                source,
                isConfigured,
                isLiveApi: usedLiveApi,
                cached: false,
                total,
                page: query.page,
                limit: query.limit,
                hasMore,
                ...(reason ? { reason } : {}),
            },
        };

        if (!liveErrorReason && (source !== 'empty' || isConfigured)) {
            setToCache(cacheKey, result, 10);
        }

        return result;
    }

    private getDbOrderByClause(sort: ShoppingSortOption): string {
        if (sort === 'price_asc') {
            return 'product_price ASC, id DESC';
        }
        if (sort === 'price_desc') {
            return 'product_price DESC, id DESC';
        }
        if (sort === 'discount') {
            return `CASE
                WHEN discount_rate IS NOT NULL AND discount_rate > 0 THEN discount_rate
                WHEN original_price IS NOT NULL AND original_price > product_price AND original_price > 0
                    THEN ROUND(((original_price - product_price) * 100.0) / original_price)
                ELSE 0
            END DESC, product_price ASC, id DESC`;
        }
        if (sort === 'rating') {
            return 'COALESCE(rating, 0) DESC, COALESCE(review_count, 0) DESC, id DESC';
        }
        return 'is_pinned DESC, sort_order ASC, click_count DESC, id DESC';
    }

    private sortProducts(items: ShoppingProductDTO[], sort: ShoppingSortOption): ShoppingProductDTO[] {
        const copy = [...items];
        if (sort === 'discount') {
            copy.sort((a, b) => b.discountRate - a.discountRate || a.productPrice - b.productPrice);
            return copy;
        }
        if (sort === 'price_asc') {
            copy.sort((a, b) => a.productPrice - b.productPrice);
            return copy;
        }
        if (sort === 'price_desc') {
            copy.sort((a, b) => b.productPrice - a.productPrice);
            return copy;
        }
        if (sort === 'rating') {
            copy.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || b.reviewCount - a.reviewCount);
            return copy;
        }
        // 'ranking': keep pinned DB items first, then preserve DB order or higher reviewCount
        copy.sort((a, b) => {
            if (a.isPinned !== b.isPinned) {
                return a.isPinned ? -1 : 1;
            }
            if (a.id !== null && b.id === null) return -1;
            if (a.id === null && b.id !== null) return 1;
            if (a.id !== null && b.id !== null) {
                return a.rank - b.rank;
            }
            return b.reviewCount - a.reviewCount || a.rank - b.rank;
        });
        return copy;
    }

    /**
     * 상품 클릭 수 추적 (Soft Delete / hidden 상품 제외)
     */
    public async recordClick(input: ShoppingClickInput): Promise<ShoppingClickResult> {
        await ShoppingAdminService.ensureTables();

        if (input.id !== undefined && input.productId) {
            const res = await pool.query(
                `UPDATE shopping_products
                 SET click_count = COALESCE(click_count, 0) + 1,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = $1 AND coupang_product_id = $2
                   AND status = 'active' AND COALESCE(is_deleted, 0) = 0`,
                [input.id, input.productId]
            );
            return { recorded: res.rowCount > 0 };
        }

        if (input.id !== undefined) {
            const res = await pool.query(
                `UPDATE shopping_products
                 SET click_count = COALESCE(click_count, 0) + 1,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = $1 AND status = 'active' AND COALESCE(is_deleted, 0) = 0`,
                [input.id]
            );
            return { recorded: res.rowCount > 0 };
        }

        if (input.productId) {
            const res = await pool.query(
                `UPDATE shopping_products
                 SET click_count = COALESCE(click_count, 0) + 1,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE coupang_product_id = $1 AND status = 'active' AND COALESCE(is_deleted, 0) = 0`,
                [input.productId]
            );
            return { recorded: res.rowCount > 0 };
        }

        return { recorded: false };
    }

    /**
     * 쿠팡 파트너스 딥링크 생성 (실제 설정 필수, 미설정 시 503)
     */
    public async createDeepLink(urls: string[], subId?: string): Promise<ShoppingDeepLinkDTO[]> {
        const creds = await ShoppingAdminService.resolveCredentials();
        if (!creds.accessKey || !creds.secretKey) {
            throw new CoupangApiError(
                'COUPANG_NOT_CONFIGURED',
                '쿠팡 파트너스 API 키가 설정되지 않아 딥링크를 생성할 수 없습니다.',
                503
            );
        }

        const effectiveSubId = (subId || creds.defaultSubId || '').trim();
        const client = createCoupangClient(creds.accessKey, creds.secretKey, effectiveSubId);
        return client.createDeepLink(urls, effectiveSubId);
    }
}

export const shoppingService = new ShoppingService();

ShoppingAdminService.registerCacheInvalidator(invalidateShoppingCache);
