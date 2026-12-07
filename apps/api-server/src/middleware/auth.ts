import { Context, Next } from 'hono'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import { query } from '@faithportal/database'
import crypto from 'crypto'

export interface SessionUser {
    id: number
    email: string
    name: string
    role: string
    level: number
    status: string
    birth_date?: string | null
    birth_time?: string | null
    gender?: string | null
    is_solar?: number | boolean | null
}

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000
const SESSION_TTL_SEC = 7 * 24 * 60 * 60
const SESSION_SLIDING_THRESHOLD_MS = 6 * 24 * 60 * 60 * 1000
const SESSION_EXPIRED_MESSAGE = '로그인 세션이 만료되었습니다. 다시 로그인해 주세요.'

function isHttpsRequest(c: Context): boolean {
    return c.req.url.startsWith('https://') || c.req.header('x-forwarded-proto') === 'https'
}

export async function checkSession(c: Context): Promise<SessionUser | null> {
    try {
        const sessionId = getCookie(c, 'session_id')
        if (!sessionId) return null

        const res = await query(
            "SELECT u.*, s.expires_at AS session_expires_at FROM sessions s JOIN users u ON s.user_id = u.id WHERE s.session_id = $1 AND datetime(s.expires_at) > datetime('now') AND u.status = 'active'",
            [sessionId]
        )

        if (res.rows.length === 0) return null

        const row = res.rows[0] as SessionUser & { session_expires_at?: string }
        const { session_expires_at: sessionExpiresAt, ...user } = row

        const expiresAtMs = sessionExpiresAt ? Date.parse(sessionExpiresAt) : Number.NaN
        if (!Number.isNaN(expiresAtMs) && expiresAtMs - Date.now() < SESSION_SLIDING_THRESHOLD_MS) {
            try {
                const nextExpiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString()
                await query('UPDATE sessions SET expires_at = $1 WHERE session_id = $2', [nextExpiresAt, sessionId])
                setCookie(c, 'session_id', sessionId, {
                    maxAge: SESSION_TTL_SEC,
                    httpOnly: true,
                    secure: isHttpsRequest(c),
                    sameSite: 'Lax',
                    path: '/',
                })
            } catch {
                // non-fatal sliding session refresh
            }
        }

        return user as SessionUser
    } catch (error) {
        console.error('Session check error:', error)
        return null
    }
}

export async function optionalAuth(c: Context, next: Next) {
    const user = await checkSession(c)
    c.set('user', user)
    await next()
}

export async function requireAuth(c: Context, next: Next) {
    const user = await checkSession(c)
    if (!user) {
        return c.json(
            {
                success: false,
                message: SESSION_EXPIRED_MESSAGE,
                error: {
                    code: 401,
                    message: SESSION_EXPIRED_MESSAGE,
                },
            },
            401
        )
    }
    c.set('user', user)
    await next()
}

export async function createSession(c: Context, userId: number): Promise<string> {
    const sessionId = crypto.randomUUID()
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString()

    await query(
        'INSERT INTO sessions (session_id, user_id, expires_at) VALUES ($1, $2, $3)',
        [sessionId, userId, expiresAt]
    )

    setCookie(c, 'session_id', sessionId, {
        maxAge: SESSION_TTL_SEC,
        httpOnly: true,
        secure: isHttpsRequest(c),
        sameSite: 'Lax',
        path: '/'
    })

    return sessionId
}

export async function deleteSession(c: Context) {
    const sessionId = getCookie(c, 'session_id')
    if (sessionId) {
        await query('DELETE FROM sessions WHERE session_id = $1', [sessionId])
    }
    deleteCookie(c, 'session_id', { path: '/' })
}

export const PBKDF2_ITERATIONS = 100000;

export async function hashPassword(password: string): Promise<string> {
    const salt = crypto.randomBytes(16).toString('hex')
    const hash = crypto.pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, 64, 'sha512').toString('hex')
    return `v2:${salt}:${hash}`
}

function timingSafeHexEqual(a: string, b: string): boolean {
    if (!a || !b || a.length !== b.length || a.length % 2 !== 0) return false
    if (!/^[0-9a-f]+$/i.test(a) || !/^[0-9a-f]+$/i.test(b)) return false
    const bufA = Buffer.from(a, 'hex')
    const bufB = Buffer.from(b, 'hex')
    return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB)
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
    if (!storedHash || typeof password !== 'string') return false

    // v2 형식: v2:salt:hash (100,000회 반복)
    if (storedHash.startsWith('v2:')) {
        const [, salt, hash] = storedHash.split(':')
        if (!salt || !hash) return false
        const verifyHash = crypto.pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, 64, 'sha512').toString('hex')
        return timingSafeHexEqual(hash, verifyHash)
    }

    // v1 형식: salt:hash (1,000회 반복)
    if (storedHash.includes(':')) {
        const [salt, hash] = storedHash.split(':')
        if (!salt || !hash) return false
        const verifyHash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex')
        return timingSafeHexEqual(hash, verifyHash)
    }

    return false
}
