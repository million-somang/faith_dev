import { BookOpen, HelpCircle } from 'lucide-react';

interface GuideFaqTabProps {
  readonly mode: 'howto' | 'faq';
}

export default function GuideFaqTab({ mode }: GuideFaqTabProps) {
  if (mode === 'howto') {
    return (
      <article className="swiss-card rounded-xl overflow-clip text-xs text-[#6C655B] leading-relaxed">
        <div className="px-4 py-3 border-b border-[#EBE6DD] bg-[#FAF8F5]/70">
          <h2 className="text-[13px] font-bold text-[#2D2A26] flex items-center gap-1.5">
            <BookOpen className="w-4 h-4 text-indigo-600" />
            <span>베라 바이블 100% 활용 가이드</span>
          </h2>
        </div>

        <div className="divide-y divide-[#EBE6DD]">
          <section className="p-4 space-y-1.5">
            <h3 className="text-xs font-bold text-[#2D2A26]">
              01. 1절 세로 스와이프 피드 &amp; 한·영 병렬 대조
            </h3>
            <p>
              성경 피드에서는 한 화면에 한 절씩 집중해 묵상할 수 있습니다. 모바일에서는 화면을 위아래로 스와이프하거나, PC에서는 키보드{' '}
              <strong className="text-[#2D2A26]">↑ / ↓ 방향키</strong> 또는 카드 상단 화살표 버튼을 눌러 다음 구절로 부드럽게 넘어갑니다. 상단 전환 바에서{' '}
              <strong className="text-[#2D2A26]">개역한글 · KJV · 한·영 대조</strong>를 즉시 전환하고,{' '}
              <strong className="text-[#2D2A26]">장 통독</strong> 버튼으로 현재 장 전체를 한 번에 이어 읽을 수 있습니다.
            </p>
          </section>

          <section className="p-4 space-y-1.5">
            <h3 className="text-xs font-bold text-[#2D2A26]">
              02. 66권 점프, 문맥 확장, 형광펜·노트, PNG 말씀 카드 &amp; TTS
            </h3>
            <p>
              상단 검색창에 <strong className="text-[#2D2A26]">요한복음 3:16</strong>이나 키워드를 입력해 원하는 구절로 바로 이동할 수 있습니다. 말씀 카드 아래 연구 툴바에서{' '}
              <strong className="text-[#2D2A26]">문맥</strong>을 누르면 앞뒤 2절과 연관 주제 말씀을 펼칠 수 있고,{' '}
              <strong className="text-[#2D2A26]">형광펜·노트</strong>로 4가지 파스텔 색상을 칠하거나 묵상을 기록할 수 있습니다.{' '}
              <strong className="text-[#2D2A26]">공유 PNG</strong>는 고화질 말씀 카드를 이미지로 저장하며,{' '}
              <strong className="text-[#2D2A26]">TTS 낭독</strong>은 한국어/영어 음성으로 본문을 읽어 줍니다.
            </p>
          </section>

          <section className="p-4 space-y-1.5">
            <h3 className="text-xs font-bold text-[#2D2A26]">
              03. 감정·상황 탐색과 7일·30일·90일 통독 플랜
            </h3>
            <p>
              <strong className="text-[#2D2A26]">탐색</strong> 탭에서는 불안·위로·감사·지혜·사랑·소망·기도·사명 등 8가지 테마 구절과 66권 전체에서 무작위로 뽑아주는 랜덤 말씀 묵상을 이용할 수 있습니다.{' '}
              <strong className="text-[#2D2A26]">내 보관함</strong>에서는 7일 입문, 30일 신약·시편, 90일 전체 1,189장 완독 플랜과 연속 읽기 스트릭, 66권 완독 진도율을 기록할 수 있습니다.
            </p>
          </section>
        </div>
      </article>
    );
  }

  return (
    <article className="swiss-card rounded-xl overflow-clip text-xs text-[#6C655B] leading-relaxed">
      <div className="px-4 py-3 border-b border-[#EBE6DD] bg-[#FAF8F5]/70">
        <h2 className="text-[13px] font-bold text-[#2D2A26] flex items-center gap-1.5">
          <HelpCircle className="w-4 h-4 text-indigo-600" />
          <span>자주 묻는 질문 (FAQ)</span>
        </h2>
      </div>

      <div className="divide-y divide-[#EBE6DD]">
        <div className="p-4 space-y-1">
          <p className="font-bold text-[#2D2A26]">Q. 어떤 성경 번역본과 분량이 수록되어 있나요?</p>
          <p>
            구약 39권과 신약 27권 총 66권, 1,189장, 31,102절 전체가 퍼블릭 도메인 정본인{' '}
            <strong className="text-[#2D2A26]">개역한글판(KRV 1961)</strong>과{' '}
            <strong className="text-[#2D2A26]">킹제임스 흠정역(KJV)</strong>으로 1:1 정렬 수록되어 있습니다.
          </p>
        </div>

        <div className="p-4 space-y-1">
          <p className="font-bold text-[#2D2A26]">Q. 로그인 없이도 북마크와 통독 기록이 저장되나요?</p>
          <p>
            네. 비로그인 상태에서도 마지막 읽던 구절, 북마크, 4색 형광펜, 묵상 노트, 통독 플랜 체크 내역이 브라우저 로컬 저장소에 자동 저장됩니다. VeraNex 계정에 로그인하면 서버와 동기화되어 다른 기기에서도 이어서 볼 수 있습니다.
          </p>
        </div>

        <div className="p-4 space-y-1">
          <p className="font-bold text-[#2D2A26]">Q. AI 원어 해설은 어떤 기준으로 작성되나요?</p>
          <p>
            선택한 구절의 정본 텍스트를 기준으로 쉬운 해설, 역사·문화적 배경, 히브리어·헬라어 원어 의미, 오늘의 삶 적용 4가지 항목을 정리합니다. 이미 생성된 구절은 캐시를 통해 빠르게 열람할 수 있으며 참고용 학습 자료로 제공됩니다.
          </p>
        </div>

        <div className="p-4 space-y-1">
          <p className="font-bold text-[#2D2A26]">Q. 66권 전체 검색 시 처음부터 대용량 데이터를 모두 내려받나요?</p>
          <p>
            아니요. 평소 읽기에서는 현재 선택된 권의 데이터만 가볍게 불러오며, 전체 검색을 실행할 때만 66권을 권별로 지연 로드 및 캐싱하여 데이터 부담 없이 빠르게 검색합니다.
          </p>
        </div>
      </div>
    </article>
  );
}
