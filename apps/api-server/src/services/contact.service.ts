import nodemailer from 'nodemailer';
import { pool } from '@faithportal/database';
import type {
    ContactInquiryInput,
    ContactSubmissionMeta,
    ContactSubmitResult,
} from '../types/contact.types.js';

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 5;
const RATE_LIMIT_PRUNE_THRESHOLD = 500;

function escapeHtml(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function sanitizeHeader(value: string): string {
    return value.replace(/[\r\n\0]+/g, ' ').trim();
}

function sanitizeMailError(err: unknown, secrets: string[]): string {
    let message = err instanceof Error ? err.message : String(err);
    for (const secret of secrets) {
        if (secret) {
            message = message.split(secret).join('***');
        }
    }
    return message.replace(/[\r\n]+/g, ' ').trim().slice(0, 500) || 'Unknown SMTP error';
}

export class ContactService {
    private static ensureTablePromise: Promise<void> | null = null;
    private static rateLimitMap = new Map<string, number[]>();

    static async ensureTables(): Promise<void> {
        if (!this.ensureTablePromise) {
            this.ensureTablePromise = this.createTablesInternal().catch((err) => {
                this.ensureTablePromise = null;
                throw err;
            });
        }
        return this.ensureTablePromise;
    }

    private static async createTablesInternal(): Promise<void> {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS contact_inquiries (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL,
                subject TEXT NOT NULL,
                message TEXT NOT NULL,
                locale TEXT NOT NULL DEFAULT 'ko',
                ip_address TEXT,
                user_agent TEXT,
                mail_sent INTEGER NOT NULL DEFAULT 0,
                mail_error TEXT,
                is_deleted INTEGER NOT NULL DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            );
        `);
        await pool
            .query(`CREATE INDEX IF NOT EXISTS idx_contact_inquiries_created ON contact_inquiries(created_at DESC);`)
            .catch(() => {});
    }

    static checkRateLimit(ipAddress: string): boolean {
        const now = Date.now();
        const cutoff = now - RATE_LIMIT_WINDOW_MS;

        if (this.rateLimitMap.size > RATE_LIMIT_PRUNE_THRESHOLD) {
            for (const [key, timestamps] of this.rateLimitMap.entries()) {
                const active = timestamps.filter((ts) => ts > cutoff);
                if (active.length === 0) {
                    this.rateLimitMap.delete(key);
                } else {
                    this.rateLimitMap.set(key, active);
                }
            }
        }

        const existing = (this.rateLimitMap.get(ipAddress) || []).filter((ts) => ts > cutoff);
        if (existing.length === 0) {
            this.rateLimitMap.delete(ipAddress);
        }

        if (existing.length >= RATE_LIMIT_MAX_REQUESTS) {
            this.rateLimitMap.set(ipAddress, existing);
            return false;
        }

        existing.push(now);
        this.rateLimitMap.set(ipAddress, existing);
        return true;
    }

    static async submitInquiry(
        input: ContactInquiryInput,
        meta: ContactSubmissionMeta
    ): Promise<ContactSubmitResult> {
        await this.ensureTables();

        const insertRes = await pool.query(
            `INSERT INTO contact_inquiries (name, email, subject, message, locale, ip_address, user_agent, mail_sent, mail_error, is_deleted)
             VALUES ($1, $2, $3, $4, $5, $6, $7, 0, NULL, 0)`,
            [
                input.name,
                input.email,
                input.subject,
                input.message,
                input.locale,
                meta.ipAddress,
                meta.userAgent,
            ]
        );

        const id = Number(insertRes.lastInsertRowid ?? 0);

        const host = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
        const parsedPort = Number(process.env.SMTP_PORT || 465);
        const port = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 465;
        const secure = port === 465;
        const user = (process.env.SMTP_USER || '').trim();
        const pass = (process.env.SMTP_PASS || '').trim();
        const adminEmail = (process.env.CONTACT_ADMIN_EMAIL || 'sukmanjung0501@gmail.com').trim();

        if (!user || !pass) {
            await pool
                .query(
                    `UPDATE contact_inquiries SET mail_sent = 0, mail_error = $1 WHERE id = $2`,
                    ['SMTP credentials not configured', id]
                )
                .catch(() => {});
            console.warn(`[ContactService] SMTP_USER/SMTP_PASS not set; inquiry #${id} saved without email.`);
            return { id, mailSent: false };
        }

        const safeName = escapeHtml(input.name);
        const safeEmail = escapeHtml(input.email);
        const safeSubjectDisplay = escapeHtml(input.subject || '(제목 없음)');
        const safeLocale = escapeHtml(input.locale);
        const safeIp = escapeHtml(meta.ipAddress);
        const safeMessageHtml = escapeHtml(input.message).replace(/\r?\n/g, '<br />');

        const rawMailSubject = input.subject
            ? `[VERA 문의/${input.locale}] ${input.subject}`
            : `[VERA 문의/${input.locale}] ${input.name}`;

        const html = [
            '<div style="font-family: -apple-system, BlinkMacSystemFont, \'Segoe UI\', sans-serif; line-height: 1.6; color: #1f2937; max-width: 640px;">',
            `<h2 style="margin: 0 0 16px; color: #111827;">VERA 새 문의 접수 (#${id})</h2>`,
            '<table style="width: 100%; border-collapse: collapse; margin-bottom: 16px;">',
            `<tr><td style="padding: 8px 12px; border: 1px solid #e5e7eb; background: #f9fafb; width: 120px;"><strong>이름</strong></td><td style="padding: 8px 12px; border: 1px solid #e5e7eb;">${safeName}</td></tr>`,
            `<tr><td style="padding: 8px 12px; border: 1px solid #e5e7eb; background: #f9fafb;"><strong>이메일</strong></td><td style="padding: 8px 12px; border: 1px solid #e5e7eb;">${safeEmail}</td></tr>`,
            `<tr><td style="padding: 8px 12px; border: 1px solid #e5e7eb; background: #f9fafb;"><strong>제목</strong></td><td style="padding: 8px 12px; border: 1px solid #e5e7eb;">${safeSubjectDisplay}</td></tr>`,
            `<tr><td style="padding: 8px 12px; border: 1px solid #e5e7eb; background: #f9fafb;"><strong>언어</strong></td><td style="padding: 8px 12px; border: 1px solid #e5e7eb;">${safeLocale}</td></tr>`,
            `<tr><td style="padding: 8px 12px; border: 1px solid #e5e7eb; background: #f9fafb;"><strong>IP</strong></td><td style="padding: 8px 12px; border: 1px solid #e5e7eb;">${safeIp}</td></tr>`,
            '</table>',
            '<div style="padding: 16px; border: 1px solid #e5e7eb; border-radius: 8px; background: #ffffff;">',
            '<p style="margin: 0 0 8px; font-weight: 600; color: #111827;">문의 내용</p>',
            `<p style="margin: 0; white-space: normal;">${safeMessageHtml}</p>`,
            '</div>',
            '</div>',
        ].join('');

        try {
            const transporter = nodemailer.createTransport({
                host,
                port,
                secure,
                auth: { user, pass },
            });

            await transporter.sendMail({
                from: `VERA Contact <${sanitizeHeader(user)}>`,
                to: sanitizeHeader(adminEmail),
                replyTo: sanitizeHeader(input.email),
                subject: sanitizeHeader(rawMailSubject),
                html,
            });

            await pool
                .query(
                    `UPDATE contact_inquiries SET mail_sent = 1, mail_error = NULL WHERE id = $1`,
                    [id]
                )
                .catch(() => {});

            return { id, mailSent: true };
        } catch (err) {
            const safeError = sanitizeMailError(err, [pass, user]);
            await pool
                .query(
                    `UPDATE contact_inquiries SET mail_sent = 0, mail_error = $1 WHERE id = $2`,
                    [safeError, id]
                )
                .catch(() => {});
            console.warn(`[ContactService] Email dispatch failed for inquiry #${id}: ${safeError}`);
            return { id, mailSent: false };
        }
    }
}
