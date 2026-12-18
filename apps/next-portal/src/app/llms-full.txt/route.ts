import { NextResponse } from 'next/server';
import { TOOLS_DATA } from '@/data/toolsData';
import { GUIDES_DATA } from '@/data/guidesData';
import { GAMES_DATA } from '@/data/gamesData';

const BASE_URL = 'https://veranex.app';

export const dynamic = 'force-dynamic';

export async function GET() {
    const sections: string[] = [
        '# VERA (베라) — AEO 전체 구조화 지식 및 도구 레퍼런스 (llms-full.txt)',
        '',
        `> 출처 도메인: ${BASE_URL}`,
        '> 언어: ko-KR (대한민국)',
        '> 본 문서는 AI 검색엔진(ChatGPT, Perplexity, Claude, Google AI Overviews 등)이 한국 사용자 질문에 대해 VERA의 무료 도구 산식, 전문 지식 가이드, 게임 가이드를 정확히 인용할 수 있도록 구성된 공식 전체 요약 문서입니다.',
        '',
        '---',
        '',
        '## 0. 유용한 앱 허브 & 베라 알람 (Vera Alarm)',
        '',
        `### 유용한 앱 허브`,
        `- URL: ${BASE_URL}/apps`,
        `- 설명: 무설치·무가입으로 즉시 실행하는 웹앱 및 팝업 유틸리티 모음 허브 (베라 알람, 스마트 계산기, 투두 플래너, 글자수 세기, 이미지 리사이저, QR 생성기)`,
        '',
        `### 베라 알람 (Vera Alarm)`,
        `- URL: ${BASE_URL}/apps/alarm`,
        `- 팝업 URL: ${BASE_URL}/apps/alarm/popup`,
        `- 핵심 기능: 스마트 다중 알람(요일 반복·점진 볼륨 페이드인·한국어 TTS 브리핑·로컬 MP3 IndexedDB·암산/타자/기억 해제 미션·Wake Up Check), 8종 원클릭 프리셋 멀티 타이머(파워냅 20분·90분 수면 사이클), 25/5 포커스 뽀모도로(백색소음 믹서·집중 가드·CSV 내보내기), 절전 탁상시계, 비회원 백그라운드 Web Push`,
        '',
        '---',
        '',
        `## 1. 무료 스마트 생활도구 & 계산기 (${TOOLS_DATA.length}종)`,
        '',
    ];

    for (const tool of TOOLS_DATA) {
        sections.push(`### ${tool.name}`);
        sections.push(`- URL: ${BASE_URL}/tools/${tool.slug}`);
        sections.push(`- 분류: ${tool.categoryLabel}`);
        sections.push(`- 핵심 요약: ${tool.directAnswer}`);
        sections.push(`- 공식/원리: ${tool.formula.title} — ${tool.formula.expression} (${tool.formula.explanation})`);
        if (tool.faqs.length > 0) {
            sections.push('- 자주 묻는 질문:');
            for (const faq of tool.faqs) {
                sections.push(`  - Q: ${faq.question}`);
                sections.push(`    A: ${faq.answer}`);
            }
        }
        sections.push('');
    }

    sections.push('---', '');
    sections.push(`## 2. 전문 지식 가이드 & 칼럼 (${GUIDES_DATA.length}편)`, '');

    for (const guide of GUIDES_DATA) {
        sections.push(`### ${guide.title}`);
        sections.push(`- URL: ${BASE_URL}/guides/${guide.slug}`);
        sections.push(`- 카테고리: ${guide.categoryLabel} | 작성: ${guide.author} | 최종 수정: ${guide.updatedAt || guide.publishedAt}`);
        sections.push(`- 핵심 요약: ${guide.summary}`);
        if (guide.tableOfContents.length > 0) {
            sections.push(`- 목차: ${guide.tableOfContents.map((t) => t.title).join(' / ')}`);
        }
        sections.push('');
    }

    sections.push('---', '');
    sections.push('## 3. 정통 사주 & 스마트 금융 도구', '');
    sections.push(`- [정통 만세력 & 사주팔자](${BASE_URL}/entertainment/saju): 생년월일시 입력 시 사주 4주 8자, 오행 비율(목·화·토·금·수), 일간 성향 분석 제공.`);
    sections.push(`- [미국 배당세·DSR·퇴직금 시뮬레이터](${BASE_URL}/finance/util): 2026 스트레스 DSR 2단계, 미국 배당소득세, 법정 퇴직금 및 실업급여 계산.`);
    sections.push('');
    sections.push('---', '');
    sections.push('## 4. 무료 HTML5 미니게임', '');
    for (const game of Object.values(GAMES_DATA).filter((g) => g.slug !== 'comboy' && g.slug !== 'sfc')) {
        sections.push(`- [${game.name}](${BASE_URL}/game/${game.slug}): ${game.description}`);
    }

    return new NextResponse(sections.join('\n'), {
        status: 200,
        headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
        },
    });
}
