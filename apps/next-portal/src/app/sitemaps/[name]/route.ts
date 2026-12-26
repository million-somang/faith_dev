import { NextResponse } from 'next/server';
import { GUIDES_DATA } from '@/data/guidesData';

const BASE_URL = 'https://veranex.app';
const DEFAULT_LAST_MOD = '2026-11-24T00:00:00.000Z';

export const dynamic = 'force-dynamic';

interface UrlEntry {
    loc: string;
    lastmod: string;
    changefreq: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';
    priority: string;
}

function escapeXml(str: string): string {
    return (str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

function normalizeIsoDate(raw?: string | null, fallback = DEFAULT_LAST_MOD): string {
    if (!raw) return fallback;
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return fallback;
    return parsed.toISOString();
}

function renderUrlSet(entries: UrlEntry[]): string {
    return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries
    .map(
        (entry) => `  <url>
    <loc>${escapeXml(entry.loc)}</loc>
    <lastmod>${escapeXml(entry.lastmod)}</lastmod>
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`
    )
    .join('\n')}
</urlset>`;
}

function buildCoreSitemap(): string {
    const nowIso = new Date().toISOString();
    const entries: UrlEntry[] = [
        { loc: `${BASE_URL}/`, lastmod: nowIso, changefreq: 'daily', priority: '1.0' },
        { loc: `${BASE_URL}/apps`, lastmod: nowIso, changefreq: 'weekly', priority: '0.95' },
        { loc: `${BASE_URL}/apps/alarm`, lastmod: nowIso, changefreq: 'weekly', priority: '0.95' },
        { loc: `${BASE_URL}/apps/bible`, lastmod: nowIso, changefreq: 'weekly', priority: '0.95' },
        { loc: `${BASE_URL}/guides`, lastmod: nowIso, changefreq: 'weekly', priority: '1.0' },
        { loc: `${BASE_URL}/about`, lastmod: DEFAULT_LAST_MOD, changefreq: 'monthly', priority: '0.7' },
        { loc: `${BASE_URL}/editorial-policy`, lastmod: DEFAULT_LAST_MOD, changefreq: 'monthly', priority: '0.7' },
        { loc: `${BASE_URL}/contact`, lastmod: DEFAULT_LAST_MOD, changefreq: 'monthly', priority: '0.6' },
        { loc: `${BASE_URL}/privacy`, lastmod: DEFAULT_LAST_MOD, changefreq: 'monthly', priority: '0.6' },
        { loc: `${BASE_URL}/terms`, lastmod: DEFAULT_LAST_MOD, changefreq: 'monthly', priority: '0.6' },
    ];

    for (const guide of GUIDES_DATA) {
        entries.push({
            loc: `${BASE_URL}/guides/${guide.slug}`,
            lastmod: normalizeIsoDate(guide.updatedAt || guide.publishedAt),
            changefreq: 'monthly',
            priority: '0.95',
        });
    }

    return renderUrlSet(entries);
}

export async function GET(_request: Request, { params }: { params: { name: string } }) {
    const name = (params.name || '').trim();

    if (name === 'core.xml') {
        return new NextResponse(buildCoreSitemap(), {
            status: 200,
            headers: {
                'Content-Type': 'application/xml; charset=utf-8',
                'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
            },
        });
    }

    if (/^travel-.*\.xml$/.test(name) || name === 'news-recent.xml') {
        return new NextResponse('Gone', { status: 410 });
    }

    return new NextResponse('Not Found', { status: 404 });
}
