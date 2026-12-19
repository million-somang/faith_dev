export default function AlarmJsonLd() {
  const webAppSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: '베라 알람 (Vera Alarm)',
    alternateName: 'Vera Alarm',
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'All',
    url: 'https://veranex.app/apps/alarm',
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
      '로그인·설치 없이 1초 만에 켜는 업무·집중·기상 올인원 웹 알람. 암산/타자/기억 해제 미션, 점진 볼륨, 한국어 TTS, 원클릭 타이머 프리셋, 뽀모도로 백색소음, 웜 라이트 탁상시계, 웹 푸시 알림 지원.',
  };

  const howToSchema = {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: '베라 알람으로 업무·공부·낮잠 알람 1초 만에 설정하기',
    step: [
      {
        '@type': 'HowToStep',
        name: '450×850 새 창 팝업으로 베라 알람 실행',
        text: '안내 페이지의 [지금 바로 베라 알람 실행 (새 창 팝업)] 버튼을 눌러 450×850 독립 팝업 창을 엽니다.',
      },
      {
        '@type': 'HowToStep',
        name: '소리·알림 테스트 및 웹 푸시 허용',
        text: '팝업 상단의 [소리·알림 테스트] 버튼을 눌러 브라우저 자동재생 제한을 해제하고 필요 시 [웹 푸시 켜기]를 활성화합니다.',
      },
      {
        '@type': 'HowToStep',
        name: '알람·원클릭 타이머·뽀모도로·탁상시계 활용',
        text: '알람 시각과 해제 미션을 지정하거나 컵라면 3분·낮잠 20분·90분 수면 사이클 원클릭 프리셋, 웜 라이트 전체화면 탁상시계를 활용합니다.',
      },
    ],
  };

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: '브라우저 탭이나 창을 닫아도 알람 알림을 받을 수 있나요?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: '포그라운드 오디오 알람은 브라우저 탭이 열려 있을 때 울리며, 상단의 웹 푸시 켜기를 활성화하면 탭을 닫거나 화면이 꺼진 뒤에도 예약된 백그라운드 푸시 알림을 받을 수 있습니다.',
        },
      },
      {
        '@type': 'Question',
        name: '개인 MP3/WAV 음원 파일이 서버에 업로드되나요?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: '아니요. 내 PC 음원은 사용자 브라우저 내부 IndexedDB에만 로컬 저장되며 서버로 전혀 전송되지 않습니다.',
        },
      },
      {
        '@type': 'Question',
        name: '아이폰(iOS Safari)에서도 백그라운드 푸시 알림이 지원되나요?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'iOS 16.4 이상에서 Safari 공유 메뉴의 홈 화면에 추가를 통해 설치한 뒤 홈 화면 앱으로 열면 웹 푸시 알림을 수신할 수 있습니다.',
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
      { '@type': 'ListItem', position: 3, name: '베라 알람', item: 'https://veranex.app/apps/alarm' },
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
