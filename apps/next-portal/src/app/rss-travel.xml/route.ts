import { NextResponse } from 'next/server';
import { GUIDES_DATA } from '@/data/guidesData';

const API_SERVER_URL = process.env.API_SERVER_URL || 'http://127.0.0.1:4200';
const BASE_URL = 'https://veranex.app';

export const dynamic = 'force-dynamic';

interface TravelRssItem {
    id: number;
    title: string;
    destination: string;
    region: string;
    province?: string | null;
    city?: string | null;
    category: string;
    summary: string;
    author?: string | null;
    publishedAt?: string | null;
    createdAt?: string | null;
}

function escapeCdata(str: string): string {
    return (str || '').replace(/\]\]>/g, ']]]]><![CDATA[>');
}

function toRfc822(raw?: string | null): string {
    if (!raw) return new Date().toUTCString();
    const parsed = new Date(raw);
    return Number.isNaN(parsed.getTime()) ? new Date().toUTCString() : parsed.toUTCString();
}

export async function GET() {
    const xmlItems: string[] = [];

    for (const guide of GUIDES_DATA) {
        const link = `${BASE_URL}/guides/${guide.slug}`;
        xmlItems.push(`    <item>
      <title><![CDATA[${escapeCdata(guide.title)}]]></title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <description><![CDATA[${escapeCdata(guide.description || guide.summary)}]]></description>
      <category><![CDATA[${escapeCdata(guide.categoryLabel)}]]></category>
      <author><![CDATA[${escapeCdata('VERA 편집팀')}]]></author>
      <pubDate>${toRfc822(guide.updatedAt || guide.publishedAt)}</pubDate>
    </item>`);
    }

    const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>VERA (베라) - 전문 지식 가이드 피드</title>
    <link>${BASE_URL}/guides</link>
    <atom:link href="${BASE_URL}/rss-travel.xml" rel="self" type="application/rss+xml" />
    <description>금융·세무·사주·생활·IT·게임 전략 전문 지식 가이드 RSS 피드입니다.</description>
    <language>ko-KR</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${xmlItems.join('\n')}
  </channel>
</rss>`;

    return new NextResponse(rssXml, {
        status: 200,
        headers: {
            'Content-Type': 'application/rss+xml; charset=utf-8',
            'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=3600',
        },
    });
}
