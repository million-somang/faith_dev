export default function BibleGuideSection() {
  return (
    <section
      aria-label="베라 바이블 활용 가이드 및 자주 묻는 질문"
      className="bg-white rounded-3xl border border-[#EBE6DD] p-5 sm:p-8 shadow-sm space-y-6 text-[#2D2A26]"
    >
      <div className="border-b border-[#EBE6DD] pb-4">
        <h2 className="text-lg sm:text-xl font-black tracking-tight">
          베라 바이블 활용 가이드 · 한·영 병렬 대조 · AI 원어 묵상 · 통독 플랜
        </h2>
        <p className="text-xs sm:text-sm text-[#6C655B] mt-1 leading-relaxed">
          복잡한 메뉴나 광고 방해 없이 따뜻한 종이 질감의 화면에서 매일 말씀 한 절을 깊이 묵상하는 베라 바이블(Vera Bible) 사용법을 안내합니다.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs sm:text-sm text-[#4B463F] leading-relaxed">
        <article className="bg-[#FAF8F5] rounded-2xl p-4 sm:p-5 border border-[#EBE6DD] space-y-2">
          <h3 className="text-sm sm:text-base font-black text-[#2D2A26]">
            1. 1절 스와이프 피드 &amp; 66권 장 통독 전환
          </h3>
          <p>
            베라 바이블은 화면을 가득 채우는 긴 본문 대신, 한 장의 묵상 카드에 <strong>단 한 절</strong>만 집중해 보여주는 세로 스와이프 피드를 기본으로 제공합니다. 모바일에서는 손가락으로 위아래 스와이프하고, PC에서는 키보드 <code>↑</code>·<code>↓</code> 방향키나 이전·다음 버튼으로 리듬감 있게 말씀을 넘길 수 있습니다.
          </p>
          <p>
            긴 문맥을 한꺼번에 읽고 싶을 때는 상단 토글로 <strong>장(Chapter) 통독 모드</strong>로 즉시 전환해 현재 장 전체 절을 끊김 없이 읽을 수 있으며, 66권 책 선택 모달과 전체 키워드 검색으로 원하는 구절을 빠르게 찾아 이동할 수 있습니다.
          </p>
        </article>

        <article className="bg-[#FAF8F5] rounded-2xl p-4 sm:p-5 border border-[#EBE6DD] space-y-2">
          <h3 className="text-sm sm:text-base font-black text-[#2D2A26]">
            2. 개역한글(KRV) · 킹제임스(KJV) 한·영 병렬 대조
          </h3>
          <p>
            구약 39권과 신약 27권, 총 66권 1,189장 31,102절의 정본 데이터를 바탕으로 <strong>개역한글(KRV 1961)</strong>과 <strong>킹제임스(KJV)</strong> 두 역본을 즉시 오가며 읽을 수 있습니다.
          </p>
          <p>
            상단 1줄 컨트롤러에서 <strong>한·영 병렬</strong>을 선택하면 한국어 성경과 영어 성경이 나란히 배치되어 단어의 뉘앙스 차이를 비교하며 묵상하거나 영어 성경 읽기 훈련을 하기에 좋습니다. 눈이 편안한 3가지 라이트 페이퍼 배경(Warm Beige · Cream Paper · Clean White)과 4단계 글자 크기도 바로 조절할 수 있습니다.
          </p>
        </article>

        <article className="bg-[#FAF8F5] rounded-2xl p-4 sm:p-5 border border-[#EBE6DD] space-y-2">
          <h3 className="text-sm sm:text-base font-black text-[#2D2A26]">
            3. 주변 문맥 확장 · AI 원어 해설 · TTS 낭독 · 말씀 카드
          </h3>
          <p>
            한 절만 보다가 앞뒤 흐름이 궁금해지면 <strong>주변 문맥 확장</strong> 버튼으로 직전·직후 구절을 카드 아래에 바로 펼쳐볼 수 있습니다. 또한 <strong>AI 해설 시트</strong>를 열면 검증된 정본 성경 본문을 기반으로 쉬운 해설, 역사·문화적 배경, 히브리어·헬라어 원어 의미, 오늘의 적용 4단계를 확인할 수 있습니다.
          </p>
          <p>
            눈을 감고 말씀을 듣고 싶을 때는 한국어·영어 <strong>TTS 낭독</strong>을 재생하고, 마음에 와닿은 구절은 4색 파스텔 하이라이트와 묵상 노트로 기록하거나 고화질 <strong>PNG 말씀 이미지 카드</strong>로 내려받아 지인과 나눌 수 있습니다.
          </p>
        </article>

        <article className="bg-[#FAF8F5] rounded-2xl p-4 sm:p-5 border border-[#EBE6DD] space-y-2">
          <h3 className="text-sm sm:text-base font-black text-[#2D2A26]">
            4. 8가지 감정·상황 탐색 &amp; 7·30·90일 통독 플랜
          </h3>
          <p>
            무엇을 읽어야 할지 막막한 날에는 <strong>탐색(Discover)</strong> 탭에서 불안과 두려움, 슬픔과 위로, 감사와 기쁨, 지혜와 인도, 사랑과 용서, 소망과 인내, 새벽 묵상과 기도, 일터와 사명 등 8가지 주제별 말씀과 랜덤 묵상 구절을 바로 만날 수 있습니다.
          </p>
          <p>
            <strong>내 보관함</strong>에서는 입문 7일, 신약·시편 30일, 66권 전체 완독 90일 통독 플랜을 매일 체크하며 연속 읽기 스트릭과 66권 완독 진도율을 추적할 수 있습니다. 게스트는 브라우저에 즉시 저장되며 VERA 로그인 시 계정과 자동 동기화됩니다.
          </p>
        </article>
      </div>

      <div className="space-y-3 pt-2">
        <h3 className="text-base font-black text-[#2D2A26]">
          자주 묻는 질문 (FAQ)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm text-[#4B463F]">
          <div className="p-4 rounded-2xl border border-[#EBE6DD] space-y-1">
            <h4 className="font-black text-[#2D2A26]">
              Q. 로그인하지 않아도 북마크·하이라이트·통독 기록이 유지되나요?
            </h4>
            <p className="leading-relaxed">
              네. 별도 회원가입 없이도 마지막 읽던 장·절, 4색 하이라이트, 북마크, 묵상 노트, 통독 플랜 진행률이 브라우저 로컬 저장소에 자동 저장됩니다. VERA 계정으로 로그인하면 기기 간 동기화도 지원합니다.
            </p>
          </div>
          <div className="p-4 rounded-2xl border border-[#EBE6DD] space-y-1">
            <h4 className="font-black text-[#2D2A26]">
              Q. 제공하는 성경 역본과 구절 수는 어떻게 되나요?
            </h4>
            <p className="leading-relaxed">
              퍼블릭 도메인 정본인 개역한글판(KRV 1961)과 킹제임스(KJV) 66권 1,189장 31,102절 전체가 1:1 절 번호로 정렬되어 수록되어 있어 단 한 절의 누락도 없이 대조 읽기가 가능합니다.
            </p>
          </div>
          <div className="p-4 rounded-2xl border border-[#EBE6DD] space-y-1">
            <h4 className="font-black text-[#2D2A26]">
              Q. AI 성경 해설은 어떤 원리로 제공되나요?
            </h4>
            <p className="leading-relaxed">
              구절의 권·장·절 번호를 서버에 전달하면 서버가 정본 본문을 확인한 뒤 AI 해설(쉬운 풀이, 역사적 배경, 히브리어·헬라어 원어 의미, 삶 적용)을 생성하며, 한 번 생성된 해설은 캐시되어 빠르게 다시 열람할 수 있습니다.
            </p>
          </div>
          <div className="p-4 rounded-2xl border border-[#EBE6DD] space-y-1">
            <h4 className="font-black text-[#2D2A26]">
              Q. 450×850 팝업과 전체화면 모드의 차이는 무엇인가요?
            </h4>
            <p className="leading-relaxed">
              팝업 실행은 PC 모니터 한쪽에 모바일 앱처럼 세로 창을 띄워두고 묵상할 때 편리하며, 전체화면 보기는 브라우저 탭 전체를 활용해 태블릿·데스크톱의 2단 와이드 뷰로 장 통독과 보관함을 넓게 보고 싶을 때 적합합니다.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
