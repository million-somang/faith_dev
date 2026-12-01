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
  mallCategory: string;
  displaySection: string;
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
  source: 'db' | 'coupang_api' | 'hybrid' | 'cache' | 'empty';
  isConfigured: boolean;
  isLiveApi: boolean;
  cached: boolean;
  total: number;
  reason?: string;
}

export interface ShoppingProductsMeta extends ShoppingResponseMeta {
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface ShoppingCategoryItem {
  id: string;
  name: string;
  icon: string;
  coupangCategoryId: number;
}

export type ShoppingSortOption =
  | 'ranking'
  | 'discount'
  | 'price_asc'
  | 'price_desc'
  | 'rating';

export interface ShoppingProductsQuery {
  keyword?: string;
  category?: string;
  sort?: ShoppingSortOption;
  rocket?: boolean;
  page?: number;
  limit?: number;
}

export interface ShoppingApiErrorPayload {
  success: false;
  error?: {
    code?: string;
    message?: string;
  };
}

export interface ShoppingProductsApiResponse {
  success: boolean;
  status?: string;
  data?: ShoppingProductDTO[];
  meta?: ShoppingProductsMeta;
  error?: {
    code?: string;
    message?: string;
  };
}

export interface ShoppingListApiResponse {
  success: boolean;
  status?: string;
  data?: ShoppingProductDTO[];
  meta?: ShoppingResponseMeta;
  error?: {
    code?: string;
    message?: string;
  };
}

export interface ShoppingCategoriesApiResponse {
  success: boolean;
  status?: string;
  data?: ShoppingCategoryItem[];
  error?: {
    code?: string;
    message?: string;
  };
}
