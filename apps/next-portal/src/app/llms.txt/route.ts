import { NextResponse } from 'next/server';
import { TOOLS_DATA } from '@/data/toolsData';
import { GUIDES_DATA } from '@/data/guidesData';
import { GAMES_DATA } from '@/data/gamesData';

const BASE_URL = 'https://veranex.app';

export const dynamic = 'force-dynamic';

export async function GET() {
    const lines: string[] = [
        '# VERA (베라) — 스마트 생활·금융 도구 & 지식 가이드 포털',
        '',
        `> VERA(veranex.app)는 ${TOOLS_DATA.length}종의 무료 스마트 계산기·생활 유틸리티(사전 설치 없이 브라우저 실행), ${GUIDES_DATA.length}편의 심층 지식 가이드, 정통 사주 만세력, 금융 시뮬레이터, 무료 HTML5 미니게임을 제공하는 자체 제작 웹 플랫폼입니다.`,
        '',
        '## 핵심 허브 페이지',
        `- [VERA 메인 포털](${BASE_URL}/): 스마트 생활·금융 도구, 미니게임, 심층 지식 가이드 통합 허브`,
        `- [유용한 앱 허브](${BASE_URL}/apps): 로그인·설치 없이 1초 만에 켜는 팝업·PWA 특화 웹앱 모음`,
        `- [베라 알람 (Vera Alarm)](${BASE_URL}/apps/alarm): 업무·공부·낮잠·기상 올인원 웹 알람 (암산/타자 해제 미션, 점진 볼륨, TTS, 원클릭 타이머, 뽀모도로 백색소음, 탁상시계)`,
        `- [지식 가이드 & 전문 칼럼](${BASE_URL}/guides): 금융·재테크, 명리학, 생활법령, IT·게임 전략 칼럼 (${GUIDES_DATA.length}편)`,
        `- [스마트 생활도구 & 계산기](${BASE_URL}/lifestyle): 퇴직금, 만나이, 평수, 관부가세, 이미지 리사이즈, 투두 플래너 등 (${TOOLS_DATA.length}종)`,
        `- [미국 배당세·DSR·퇴직금 계산기](${BASE_URL}/finance/util): 2026 스트레스 DSR·배당소득세 시뮬레이터`,
        `- [정통 만세력 & 무료 사주풀이](${BASE_URL}/entertainment/saju): 생년월일시 오행·신살·대운 무료 분석`,
        `- [무료 웹게임 아케이드](${BASE_URL}/game): 브라우저에서 바로 즐기는 스도쿠, 오목, 장기, 2048, 당구, 비행슈팅 등`,
        '',
        `## 무료 스마트 생활도구 (${TOOLS_DATA.length}종)`,
        ...TOOLS_DATA.map((t) => `- [${t.name}](${BASE_URL}/tools/${t.slug}): ${t.directAnswer || t.description}`),
        '',
        `## 전문 지식 가이드 & 칼럼 (${GUIDES_DATA.length}편)`,
        ...GUIDES_DATA.map((g) => `- [${g.title}](${BASE_URL}/guides/${g.slug}): ${g.description}`),
        '',
        '## 무료 HTML5 미니게임',
        ...Object.values(GAMES_DATA)
            .filter((g) => g.slug !== 'comboy' && g.slug !== 'sfc')
            .map((g) => `- [${g.name}](${BASE_URL}/game/${g.slug}): ${g.summary}`),
        '',
        '## 구조화 피드 · AEO 확장 문서',
        `- [전체 가이드·도구 상세 AEO 문서 (llms-full.txt)](${BASE_URL}/llms-full.txt)`,
        `- [사이트맵 인덱스](${BASE_URL}/sitemap.xml)`,
        `- [포털 통합 RSS 피드](${BASE_URL}/rss.xml)`,
        '',
    ];

    return new NextResponse(lines.join('\n'), {
        status: 200,
        headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
        },
    });
}
