import type { Page } from 'puppeteer';

export type Tier = 1 | 2 | 3 | 4 | 5;

export type FeatureCode =
  | 'SF1'
  | 'SF2'
  | 'SF3'
  | 'SF4'
  | 'SF5'
  | 'SF6'
  | 'SF7'
  | 'SF8'
  | 'SF9';

export type GatewayMode =
  | 'healthy'
  | 'empty'
  | 'null_data'
  | 'error_502'
  | 'rate_limit_429'
  | 'business_error'
  | 'malformed_json'
  | 'timeout';

export type ApiServerMode = 'unconfigured' | 'mock' | 'real_env_probe';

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
  page?: number;
  limit?: number;
  hasMore?: boolean;
}

export interface ShoppingCategoryDTO {
  id: string;
  name: string;
  icon: string;
  coupangCategoryId: number;
}

export interface ShoppingApiEnvelope<T> {
  success?: boolean;
  status?: string;
  data?: T;
  meta?: ShoppingResponseMeta;
  error?: {
    code?: string | number;
    message?: string;
  };
  message?: string;
}

export interface SeedCoupangSettingsInput {
  accessKey: string;
  secretKey: string;
  defaultSubId?: string;
  lastTestStatus?: string | null;
  lastTestMessage?: string | null;
}

export interface SeedShoppingProductInput {
  coupangProductId: string;
  sourceType?: string;
  coupangCategoryId?: number | null;
  coupangCategoryName?: string | null;
  mallCategory?: string;
  displaySection?: 'general' | 'featured' | 'goldbox' | 'viral';
  productName: string;
  productPrice: number;
  originalPrice?: number | null;
  discountRate?: number | null;
  productImage?: string;
  productUrl: string;
  originalUrl?: string | null;
  isRocket?: boolean;
  isFreeShipping?: boolean;
  rating?: number | null;
  reviewCount?: number | null;
  curationPoint?: string;
  badgeTag?: string;
  isPinned?: boolean;
  sortOrder?: number;
  status?: 'active' | 'hidden' | 'deleted';
  clickCount?: number;
  isDeleted?: 0 | 1;
  deletedAt?: string | null;
}

export interface MockCoupangRawProduct {
  productId: number | string;
  productName: string;
  productPrice: number;
  originalPrice?: number;
  discountRate?: number;
  productImage: string;
  productUrl: string;
  categoryName?: string;
  isRocket?: boolean;
  isFreeShipping?: boolean;
  rating?: number;
  reviewCount?: number;
}

export interface MockCoupangFixtures {
  searchProducts: MockCoupangRawProduct[];
  goldboxProducts: MockCoupangRawProduct[];
  bestProducts: MockCoupangRawProduct[];
  bestProductsByCategory?: Record<number, MockCoupangRawProduct[]>;
}

export interface CapturedCoupangRequest {
  method: string;
  path: string;
  query: Record<string, string>;
  rawQuery: string;
  authorization: string | null;
  body: unknown;
  timestamp: number;
}

export interface HttpResponse<T = unknown> {
  status: number;
  ok: boolean;
  headers: Headers;
  json: T | null;
  text: string;
}

export interface HttpClientLike {
  readonly baseUrl: string;
  readonly cookieHeader: string | null;
  setCookie(name: string, value: string): void;
  getCookie(name: string): string | undefined;
  clearCookies(): void;
  request<T = unknown>(
    method: string,
    reqPath: string,
    body?: unknown,
    extraHeaders?: Record<string, string>
  ): Promise<HttpResponse<T>>;
  get<T = unknown>(reqPath: string, extraHeaders?: Record<string, string>): Promise<HttpResponse<T>>;
  post<T = unknown>(
    reqPath: string,
    body?: unknown,
    extraHeaders?: Record<string, string>
  ): Promise<HttpResponse<T>>;
  put<T = unknown>(
    reqPath: string,
    body?: unknown,
    extraHeaders?: Record<string, string>
  ): Promise<HttpResponse<T>>;
}

export interface BrowserTelemetry {
  pageErrors: string[];
  sameOriginConsoleErrors: string[];
  sameOrigin5xx: Array<{ url: string; status: number }>;
  allConsoleErrors: string[];
}

export interface BrowserPageOptions {
  baseUrl?: string;
  sessionCookie?: string;
  viewport?: { width: number; height: number };
}

export interface DbHarnessLike {
  readonly tempDir: string;
  readonly dbPath: string;
  initializeBaseline(): void;
  seedCoupangSettings(opts: SeedCoupangSettingsInput): void;
  clearCoupangSettings(): void;
  seedShoppingProduct(input: SeedShoppingProductInput): number;
  clearShoppingProducts(): void;
  getProductClickCount(idOrProductId: { id?: number; coupangProductId?: string }): number | null;
  seedAdminSession(): { userId: number; email: string; sessionId: string };
  queryOne<T = Record<string, unknown>>(sql: string, params?: unknown[]): T | undefined;
  queryAll<T = Record<string, unknown>>(sql: string, params?: unknown[]): T[];
  execute(sql: string, params?: unknown[]): { changes: number; lastInsertRowid: number | bigint };
  cleanup(): Promise<void>;
}

export interface MockCoupangGatewayLike {
  readonly baseUrl: string;
  readonly port: number;
  start(): Promise<void>;
  stop(): Promise<void>;
  setMode(mode: GatewayMode): void;
  getMode(): GatewayMode;
  setDelayMs(ms: number): void;
  setFixtures(fixtures: Partial<MockCoupangFixtures>): void;
  reset(): void;
  clearCapturedRequests(): void;
  getCapturedRequests(): CapturedCoupangRequest[];
}

export interface ApiServerHarnessLike {
  readonly port: number;
  readonly baseUrl: string;
  readonly pid: number | undefined;
  readonly mode: ApiServerMode;
  start(): Promise<void>;
  stop(): Promise<void>;
  getLogs(): { stdout: string[]; stderr: string[] };
}

export interface UiSessionLike {
  readonly nextBaseUrl: string;
  readonly internalNextPort: number;
  setApiTarget(apiBaseUrl: string): void;
  withPage<T>(
    opts: BrowserPageOptions,
    fn: (page: Page, telemetry: BrowserTelemetry) => Promise<T>
  ): Promise<T>;
  stop(): Promise<void>;
}

export interface IsolatedEnvOptions {
  serverMode: ApiServerMode;
  gatewayMode?: GatewayMode;
  seedGateway?: boolean;
  seedDefaultDb?: boolean;
  dbCoupangSettings?: SeedCoupangSettingsInput | null;
  coupangEnv?: {
    accessKey?: string;
    secretKey?: string;
    trackingCode?: string;
  };
  readyTimeoutMs?: number;
}

export interface IsolatedEnvHandle {
  db: DbHarnessLike;
  gateway: MockCoupangGatewayLike | null;
  server: ApiServerHarnessLike;
  baseUrl: string;
  createClient(): HttpClientLike;
}

export interface TestContext {
  repoRoot: string;
  db: DbHarnessLike;
  gateway: MockCoupangGatewayLike;
  server: ApiServerHarnessLike;
  baseUrl: string;
  buildNext: boolean;
  createClient(baseUrl?: string): HttpClientLike;
  withIsolatedEnv<T>(
    opts: IsolatedEnvOptions,
    fn: (env: IsolatedEnvHandle) => Promise<T>
  ): Promise<T>;
  getUiSession(): Promise<UiSessionLike>;
  resetDefaultState(): void;
}

export interface TestCase {
  id: string;
  tier: Tier;
  feature: FeatureCode;
  name: string;
  run: (ctx: TestContext) => Promise<void>;
}

export interface TestResult {
  id: string;
  tier: Tier;
  feature: FeatureCode;
  name: string;
  status: 'pass' | 'fail';
  durationMs: number;
  error?: string;
}

export interface E2ESummaryReport {
  tierFilter: string;
  featureFilter: string | null;
  totalMatched: number;
  executed: number;
  passed: number;
  failed: number;
  durationMs: number;
  results: TestResult[];
}
