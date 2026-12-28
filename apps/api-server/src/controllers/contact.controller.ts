import type { Context } from 'hono';
import { ContactService } from '../services/contact.service.js';
import type { ContactLocale } from '../types/contact.types.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function isValidEmail(email: string): boolean {
    return email.length > 0 && email.length <= 120 && EMAIL_REGEX.test(email);
}

function normalizeLocale(raw: unknown): ContactLocale {
    if (raw === 'ko' || raw === 'en' || raw === 'ja') {
        return raw;
    }
    return 'ko';
}

function extractClientIp(c: Context): string {
    const raw =
        c.req.header('cf-connecting-ip') ||
        c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ||
        c.req.header('x-real-ip') ||
        'unknown';
    return raw.replace(/^::ffff:/, '').slice(0, 64) || 'unknown';
}

export class ContactController {
    static async submit(c: Context) {
        let parsed: unknown;
        try {
            parsed = await c.req.json();
        } catch {
            return c.json(
                { success: false, error: { code: 400, message: 'Invalid JSON payload.' } },
                400
            );
        }

        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            return c.json(
                { success: false, error: { code: 400, message: 'Invalid JSON payload.' } },
                400
            );
        }

        const body = parsed as Record<string, unknown>;

        if (typeof body.website === 'string' && body.website.trim().length > 0) {
            return c.json({ success: true, data: { id: 0, mailSent: false } }, 200);
        }

        const name = typeof body.name === 'string' ? body.name.trim() : '';
        if (name.length < 2 || name.length > 60) {
            return c.json(
                { success: false, error: { code: 400, message: 'Name must be between 2 and 60 characters.' } },
                400
            );
        }

        const email = typeof body.email === 'string' ? body.email.trim() : '';
        if (!isValidEmail(email)) {
            return c.json(
                { success: false, error: { code: 400, message: 'Please provide a valid email address (max 120 characters).' } },
                400
            );
        }

        if (body.subject !== undefined && body.subject !== null && typeof body.subject !== 'string') {
            return c.json(
                { success: false, error: { code: 400, message: 'Subject must be a string.' } },
                400
            );
        }
        const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
        if (subject.length > 120) {
            return c.json(
                { success: false, error: { code: 400, message: 'Subject must be at most 120 characters.' } },
                400
            );
        }

        const message = typeof body.message === 'string' ? body.message.trim() : '';
        if (message.length < 5 || message.length > 3000) {
            return c.json(
                { success: false, error: { code: 400, message: 'Message must be between 5 and 3000 characters.' } },
                400
            );
        }

        const locale = normalizeLocale(typeof body.locale === 'string' ? body.locale.trim() : 'ko');
        const ipAddress = extractClientIp(c);
        const userAgent = (c.req.header('user-agent') || '').slice(0, 300);

        if (!ContactService.checkRateLimit(ipAddress)) {
            return c.json(
                { success: false, error: { code: 429, message: 'Too many requests. Please try again later.' } },
                429
            );
        }

        try {
            const result = await ContactService.submitInquiry(
                { name, email, subject, message, locale },
                { ipAddress, userAgent }
            );
            return c.json({ success: true, data: result }, 200);
        } catch (err) {
            console.error('[ContactController] submit error:', err);
            return c.json(
                { success: false, error: { code: 500, message: 'Failed to submit inquiry.' } },
                500
            );
        }
    }
}
