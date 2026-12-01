import type { DisplaySectionId, MallCategoryId } from './shopping-admin.types.js';

export type ShoppingSortOption = 'ranking' | 'discount' | 'price_asc' | 'price_desc' | 'rating';

export type ShoppingDataSource = 'db' | 'coupang_api' | 'hybrid' | 'cache' | 'empty';

export interface ShoppingProductDTO {
    id: number | null;
    productId: string;
    productName: string;
    productPrice: number;
    originalPrice: number | null;
    discountRate: number;
    productImage: string;
    productUrl: string;
    categoryName: string;
    mallCategory: MallCategoryId | string;
    displaySection: DisplaySectionId | string;
    isRocket: boolean;
    isFreeShipping: boolean;
    rating: number | null;
    reviewCount: number;
    curationPoint: string | null;
    badgeTag: string | null;
    isPinned: boolean;
    rank: number;
}

export interface ShoppingResponseMeta {
    source: ShoppingDataSource;
    isConfigured: boolean;
    isLiveApi: boolean;
    cached: boolean;
    total: number;
    reason?: string;
}

export interface ShoppingProductsResponseMeta extends ShoppingResponseMeta {
    page: number;
    limit: number;
    hasMore: boolean;
}

export interface PublicShoppingCategory {
    id: MallCategoryId | 'all';
    name: string;
    icon: string;
    coupangCategoryId: number;
}

export interface ShoppingListResult {
    items: ShoppingProductDTO[];
    meta: ShoppingResponseMeta;
}

export interface ShoppingProductsQuery {
    keyword: string;
    category: string;
    sort: ShoppingSortOption;
    rocketOnly: boolean;
    page: number;
    limit: number;
}

export interface ShoppingProductsResult {
    items: ShoppingProductDTO[];
    meta: ShoppingProductsResponseMeta;
}

export interface ShoppingClickInput {
    id?: number;
    productId?: string;
}

export interface ShoppingClickResult {
    recorded: boolean;
}

export interface ShoppingDeepLinkDTO {
    originalUrl: string;
    shortenUrl: string;
    landingUrl: string;
}

export type ShoppingServiceErrorCode = 'INVALID_INPUT' | 'RATE_LIMITED' | 'INTERNAL_ERROR';

export class ShoppingServiceError extends Error {
    public readonly code: ShoppingServiceErrorCode;
    public readonly httpStatus: 400 | 429 | 500;

    constructor(code: ShoppingServiceErrorCode, message: string, httpStatus: 400 | 429 | 500) {
        super(message);
        this.name = 'ShoppingServiceError';
        this.code = code;
        this.httpStatus = httpStatus;
    }
}
