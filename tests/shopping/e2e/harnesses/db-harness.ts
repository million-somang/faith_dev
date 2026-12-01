import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import type {
  DbHarnessLike,
  SeedCoupangSettingsInput,
  SeedShoppingProductInput,
} from '../types.js';

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function hashPasswordV2(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
  return `v2:${salt}:${hash}`;
}

export class DbHarness implements DbHarnessLike {
  public readonly tempDir: string;
  public readonly dbPath: string;
  private initialized = false;

  constructor(prefix = 'e2e-shopping-') {
    this.tempDir = path.join(os.tmpdir(), `${prefix}${crypto.randomUUID()}`);
    this.dbPath = path.join(this.tempDir, 'test.db');
  }

  public initializeBaseline(): void {
    if (this.initialized) return;
    fs.mkdirSync(this.tempDir, { recursive: true });

    const db = new Database(this.dbPath);
    try {
      db.pragma('busy_timeout = 5000');
      db.exec(`
        CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          username TEXT,
          password TEXT NOT NULL,
          email TEXT UNIQUE NOT NULL,
          name TEXT,
          phone TEXT,
          role TEXT DEFAULT 'user',
          status TEXT DEFAULT 'active',
          level INTEGER DEFAULT 1,
          last_login DATETIME,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS sessions (
          session_id TEXT PRIMARY KEY,
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          expires_at DATETIME NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS login_history (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          ip_address TEXT,
          user_agent TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS news (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          title TEXT NOT NULL,
          content TEXT,
          category TEXT,
          summary TEXT,
          source TEXT,
          link TEXT,
          published_at TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          ai_summary TEXT,
          sentiment TEXT,
          ai_processed INTEGER DEFAULT 0,
          vote_up INTEGER DEFAULT 0,
          vote_down INTEGER DEFAULT 0,
          view_count INTEGER DEFAULT 0,
          comment_count INTEGER DEFAULT 0,
          popularity_score INTEGER DEFAULT 0,
          thumbnail TEXT,
          tags TEXT,
          author TEXT,
          source_url TEXT,
          description TEXT
        );

        CREATE TABLE IF NOT EXISTS notifications (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          type TEXT NOT NULL DEFAULT 'system',
          title TEXT NOT NULL,
          message TEXT NOT NULL,
          target_user_id INTEGER,
          priority TEXT DEFAULT 'normal',
          is_read INTEGER DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS mini_apps (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          slug TEXT NOT NULL UNIQUE,
          icon_url TEXT DEFAULT '',
          description TEXT DEFAULT '',
          app_url TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'active',
          require_auth INTEGER DEFAULT 0,
          sort_order INTEGER DEFAULT 0,
          category TEXT DEFAULT 'utility',
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS coupang_partner_settings (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          access_key TEXT DEFAULT '',
          secret_key TEXT DEFAULT '',
          default_sub_id TEXT DEFAULT 'faithportal',
          last_tested_at TIMESTAMP,
          last_test_status TEXT,
          last_test_message TEXT,
          updated_by TEXT,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS shopping_products (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          coupang_product_id TEXT UNIQUE NOT NULL,
          source_type TEXT NOT NULL DEFAULT 'search',
          coupang_category_id INTEGER,
          coupang_category_name TEXT,
          mall_category TEXT NOT NULL DEFAULT 'etc',
          display_section TEXT NOT NULL DEFAULT 'general',
          product_name TEXT NOT NULL,
          product_price INTEGER NOT NULL DEFAULT 0,
          original_price INTEGER,
          discount_rate INTEGER,
          product_image TEXT DEFAULT '',
          product_url TEXT NOT NULL,
          original_url TEXT,
          is_rocket INTEGER NOT NULL DEFAULT 0,
          is_free_shipping INTEGER NOT NULL DEFAULT 0,
          rating REAL,
          review_count INTEGER,
          curation_point TEXT DEFAULT '',
          badge_tag TEXT DEFAULT '',
          is_pinned INTEGER NOT NULL DEFAULT 0,
          sort_order INTEGER NOT NULL DEFAULT 100,
          status TEXT NOT NULL DEFAULT 'active',
          click_count INTEGER NOT NULL DEFAULT 0,
          is_deleted INTEGER NOT NULL DEFAULT 0,
          deleted_at TIMESTAMP,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
      `);
      this.initialized = true;
    } finally {
      db.close();
    }
  }

  private withDb<T>(fn: (db: Database.Database) => T): T {
    if (!fs.existsSync(this.dbPath)) {
      throw new Error(`Temp SQLite DB does not exist at ${this.dbPath}`);
    }
    const db = new Database(this.dbPath);
    try {
      db.pragma('busy_timeout = 5000');
      return fn(db);
    } finally {
      db.close();
    }
  }

  public seedCoupangSettings(opts: SeedCoupangSettingsInput): void {
    this.withDb((db) => {
      db.prepare(
        `INSERT INTO coupang_partner_settings (
           id, access_key, secret_key, default_sub_id, last_test_status, last_test_message, updated_by, updated_at
         ) VALUES (1, ?, ?, ?, ?, ?, 'e2e_harness', CURRENT_TIMESTAMP)
         ON CONFLICT(id) DO UPDATE SET
           access_key = excluded.access_key,
           secret_key = excluded.secret_key,
           default_sub_id = excluded.default_sub_id,
           last_test_status = excluded.last_test_status,
           last_test_message = excluded.last_test_message,
           updated_by = excluded.updated_by,
           updated_at = CURRENT_TIMESTAMP`
      ).run(
        opts.accessKey,
        opts.secretKey,
        opts.defaultSubId ?? 'faithportal',
        opts.lastTestStatus ?? null,
        opts.lastTestMessage ?? null
      );
    });
  }

  public clearCoupangSettings(): void {
    this.withDb((db) => {
      db.prepare('DELETE FROM coupang_partner_settings').run();
    });
  }

  public seedShoppingProduct(input: SeedShoppingProductInput): number {
    return this.withDb((db) => {
      const info = db
        .prepare(
          `INSERT INTO shopping_products (
             coupang_product_id, source_type, coupang_category_id, coupang_category_name,
             mall_category, display_section, product_name, product_price, original_price,
             discount_rate, product_image, product_url, original_url, is_rocket,
             is_free_shipping, rating, review_count, curation_point, badge_tag,
             is_pinned, sort_order, status, click_count, is_deleted, deleted_at,
             created_at, updated_at
           ) VALUES (
             ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
             CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
           )
           ON CONFLICT(coupang_product_id) DO UPDATE SET
             source_type = excluded.source_type,
             coupang_category_id = excluded.coupang_category_id,
             coupang_category_name = excluded.coupang_category_name,
             mall_category = excluded.mall_category,
             display_section = excluded.display_section,
             product_name = excluded.product_name,
             product_price = excluded.product_price,
             original_price = excluded.original_price,
             discount_rate = excluded.discount_rate,
             product_image = excluded.product_image,
             product_url = excluded.product_url,
             original_url = excluded.original_url,
             is_rocket = excluded.is_rocket,
             is_free_shipping = excluded.is_free_shipping,
             rating = excluded.rating,
             review_count = excluded.review_count,
             curation_point = excluded.curation_point,
             badge_tag = excluded.badge_tag,
             is_pinned = excluded.is_pinned,
             sort_order = excluded.sort_order,
             status = excluded.status,
             click_count = excluded.click_count,
             is_deleted = excluded.is_deleted,
             deleted_at = excluded.deleted_at,
             updated_at = CURRENT_TIMESTAMP`
        )
        .run(
          input.coupangProductId,
          input.sourceType ?? 'manual',
          input.coupangCategoryId ?? null,
          input.coupangCategoryName ?? '전자/디지털',
          input.mallCategory ?? 'digital',
          input.displaySection ?? 'general',
          input.productName,
          Math.floor(input.productPrice),
          input.originalPrice ?? null,
          input.discountRate ?? 0,
          input.productImage ?? '',
          input.productUrl,
          input.originalUrl ?? input.productUrl,
          input.isRocket ? 1 : 0,
          input.isFreeShipping ? 1 : 0,
          input.rating ?? null,
          input.reviewCount ?? 0,
          input.curationPoint ?? '',
          input.badgeTag ?? '',
          input.isPinned ? 1 : 0,
          input.sortOrder ?? 100,
          input.status ?? 'active',
          input.clickCount ?? 0,
          input.isDeleted ?? 0,
          input.deletedAt ?? null
        );

      if (info.lastInsertRowid && Number(info.lastInsertRowid) > 0) {
        return Number(info.lastInsertRowid);
      }
      const row = db
        .prepare('SELECT id FROM shopping_products WHERE coupang_product_id = ?')
        .get(input.coupangProductId) as { id: number } | undefined;
      if (!row) {
        throw new Error(`Failed to resolve inserted id for ${input.coupangProductId}`);
      }
      return row.id;
    });
  }

  public clearShoppingProducts(): void {
    this.withDb((db) => {
      db.prepare('DELETE FROM shopping_products').run();
    });
  }

  public getProductClickCount(idOrProductId: {
    id?: number;
    coupangProductId?: string;
  }): number | null {
    return this.withDb((db) => {
      if (idOrProductId.id !== undefined) {
        const row = db
          .prepare('SELECT click_count FROM shopping_products WHERE id = ?')
          .get(idOrProductId.id) as { click_count: number } | undefined;
        return row ? Number(row.click_count) : null;
      }
      if (idOrProductId.coupangProductId !== undefined) {
        const row = db
          .prepare('SELECT click_count FROM shopping_products WHERE coupang_product_id = ?')
          .get(idOrProductId.coupangProductId) as { click_count: number } | undefined;
        return row ? Number(row.click_count) : null;
      }
      return null;
    });
  }

  public seedAdminSession(): { userId: number; email: string; sessionId: string } {
    const suffix = crypto.randomUUID().slice(0, 8);
    const email = `e2e_admin_${suffix}@faithportal.local`;
    const sessionId = `e2e_admin_sess_${crypto.randomUUID()}`;
    const passwordHash = hashPasswordV2(`AdminPass!${suffix}`);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    return this.withDb((db) => {
      const tx = db.transaction(() => {
        const info = db
          .prepare(
            `INSERT INTO users (email, password, name, role, status, level)
             VALUES (?, ?, ?, 'admin', 'active', 10)`
          )
          .run(email, passwordHash, `Admin_${suffix}`);
        const userId = Number(info.lastInsertRowid);
        db.prepare(
          `INSERT INTO sessions (session_id, user_id, expires_at)
           VALUES (?, ?, ?)`
        ).run(sessionId, userId, expiresAt);
        return { userId, email, sessionId };
      });
      return tx();
    });
  }

  public queryOne<T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = []
  ): T | undefined {
    return this.withDb((db) => {
      return db.prepare(sql).get(...params) as T | undefined;
    });
  }

  public queryAll<T = Record<string, unknown>>(sql: string, params: unknown[] = []): T[] {
    return this.withDb((db) => {
      return db.prepare(sql).all(...params) as T[];
    });
  }

  public execute(
    sql: string,
    params: unknown[] = []
  ): { changes: number; lastInsertRowid: number | bigint } {
    return this.withDb((db) => {
      const info = db.prepare(sql).run(...params);
      return { changes: info.changes, lastInsertRowid: info.lastInsertRowid };
    });
  }

  public async cleanup(): Promise<void> {
    if (!fs.existsSync(this.tempDir)) return;

    const maxAttempts = 20;
    let lastError: unknown;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        fs.rmSync(this.tempDir, { recursive: true, force: true });
        return;
      } catch (err: unknown) {
        lastError = err;
        const code = (err as NodeJS.ErrnoException)?.code;
        if (code === 'EBUSY' || code === 'EPERM' || code === 'ENOTEMPTY') {
          await sleepMs(100);
          continue;
        }
        throw err;
      }
    }

    if (fs.existsSync(this.tempDir)) {
      throw lastError instanceof Error
        ? lastError
        : new Error(`Failed to remove tempDir ${this.tempDir}`);
    }
  }
}
