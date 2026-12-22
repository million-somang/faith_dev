export default function BibleJsonLd() {
  const webAppSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: '베라 바이블 (Vera Bible)',
    alternateName: 'Vera Bible',
    applicationCategory: 'ReferenceApplication',
    operatingSystem: 'All',
    url: 'https://veranex.app/apps/bible',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'KRW',
    },
    publisher: {
      '@type': 'Organization',
      name: 'VERA (VeraNex)',
      url: 'https://veranex.app',
    },
    description:
      '설치나 로그인 없이 1초 만에 여는 성경 66권(31,102절) 1절 스와이프 묵상 웹앱. 개역한글(KRV)·킹제임스(KJV) 한·영 병렬 대조, 감정·상황별 말씀 탐색, AI 성경 원어 해설, 한국어·영어 TTS 낭독, 7·30·90일 통독 플랜을 450×850 팝업과 전체화면으로 지원합니다.',
  };

  const howToSchema = {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: '베라 바이블로 1절 스와이프 성경 묵상·한·영 대조 시작하기',
    step: [
      {
        '@type': 'HowToStep',
        name: '450×850 팝업 또는 전체화면으로 베라 바이블 실행',
        text: '안내 페이지 상단의 [지금 바로 베라 바이블 실행 (팝업)] 버튼이나 4종 빠른 실행 바를 눌러 1절 스와이프 피드를 엽니다.',
      },
      {
        '@type': 'HowToStep',
        name: '역본 전환(개역한글 · KJV · 한·영 병렬) 및 장 통독 모드 선택',
        text: '피드 상단 컨트롤러에서 개역한글, KJV, 한·영 병렬 대조를 즉시 전환하고 필요 시 장(Chapter) 통독 모드와 3종 라이트 페이퍼 테마를 선택합니다.',
      },
      {
        '@type': 'HowToStep',
        name: '문맥 확장, AI 원어 해설, TTS 낭독 및 통독 플랜 기록',
        text: '구절 카드 하단 툴바로 앞뒤 문맥 확장, 4색 하이라이트, 묵상 노트, PNG 말씀 카드 저장, 한국어·영어 TTS 낭독, Gemini AI 원어 해설을 활용하고 내 보관함에서 7·30·90일 통독을 체크합니다.',
      },
    ],
  };

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: '로그인하지 않아도 하이라이트·북마크·통독 기록이 저장되나요?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: '네. 비로그인 게스트 상태에서도 마지막 읽은 위치, 4색 하이라이트, 북마크, 묵상 노트, 7·30·90일 통독 체크 내역이 브라우저 로컬 저장소(localStorage)에 즉시 저장됩니다. VERA 계정으로 로그인하면 서버 계정에 안전하게 동기화됩니다.',
        },
      },
      {
        '@type': 'Question',
        name: '성경 66권 원문은 어떤 역본을 제공하나요?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: '퍼블릭 도메인 정본인 개역한글판(KRV 1961)과 킹제임스 흠정역(KJV) 66권 1,189장 31,102절 전체를 제공하며, 한·영 병렬 대조 모드로 두 역본을 나란히 비교하며 묵상할 수 있습니다.',
        },
      },
      {
        '@type': 'Question',
        name: 'AI 성경 해설 기능은 어떻게 동작하나요?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: '현재 묵상 중인 구절에서 AI 해설 시트를 열면 서버가 정본 성경 텍스트를 검증한 뒤 쉬운 해설, 역사·문화적 배경, 히브리어·헬라어 원어 의미, 오늘의 삶 적용 4가지 항목으로 정리해 줍니다.',
        },
      },
      {
        '@type': 'Question',
        name: '모바일과 데스크톱 화면 크기에 따라 어떻게 표시되나요?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: '데스크톱에서는 450×850 세로형 미니 팝업 창으로 업무 화면 옆에 띄워둘 수 있으며, 전체화면 보기나 태블릿·와이드 화면에서는 2단 레이아웃으로 확장되어 피드와 보조 도구를 한눈에 볼 수 있습니다.',
        },
      },
    ],
  };

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: '홈', item: 'https://veranex.app/' },
      { '@type': 'ListItem', position: 2, name: '유용한 앱', item: 'https://veranex.app/apps' },
      { '@type': 'ListItem', position: 3, name: '베라 바이블', item: 'https://veranex.app/apps/bible' },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(howToSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
    </>
  );
}
