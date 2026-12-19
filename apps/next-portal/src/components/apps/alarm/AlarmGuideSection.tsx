export default function AlarmGuideSection() {
  return (
    <section
      aria-label="베라 알람 활용 가이드 및 자주 묻는 질문"
      className="bg-white rounded-3xl border border-[#EBE6DD] p-5 sm:p-8 shadow-sm space-y-6 text-[#2D2A26]"
    >
      <div className="border-b border-[#EBE6DD] pb-4">
        <h2 className="text-lg sm:text-xl font-black tracking-tight">
          베라 알람 활용 가이드 · 수면 사이클 원리 · 뽀모도로 집중법
        </h2>
        <p className="text-xs sm:text-sm text-[#6C655B] mt-1 leading-relaxed">
          로그인이나 별도 프로그램 설치 없이 PC·노트북·모바일 브라우저에서 1초 만에 실행하는 올인원 시간 관리 도구 사용법을 확인해 보세요.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs sm:text-sm text-[#4B463F] leading-relaxed">
        <article className="bg-[#FAF8F5] rounded-2xl p-4 sm:p-5 border border-[#EBE6DD] space-y-2">
          <h3 className="text-sm sm:text-base font-black text-[#2D2A26]">
            1. 4가지 핵심 탭 &amp; 미니 팝업 멀티태스킹
          </h3>
          <p>
            베라 알람은 <strong>스마트 알람</strong>, <strong>원클릭 타이머</strong>, <strong>포커스 뽀모도로</strong>, <strong>웜 라이트 탁상시계</strong>를 4개 탭으로 단순화했습니다. 상단의 <strong>[지금 바로 베라 알람 실행 (새 창 팝업)]</strong> 버튼을 누르면 가로 450px × 세로 850px 규격의 독립 창이 열려 엑셀·문서·화상회의 창 옆에 고정해 두고 동시에 작업할 수 있습니다.
          </p>
          <p>
            다른 탭이나 팝업 창을 여러 개 띄워도 브라우저 내부 <code>BroadcastChannel</code>로 알람·타이머·뽀모도로 상태가 실시간 동기화되며, 팝업 창에 알람 울림 우선권(Ring Lock)이 부여되어 두 창에서 동시에 소리가 겹치는 현상을 방지합니다.
          </p>
        </article>

        <article className="bg-[#FAF8F5] rounded-2xl p-4 sm:p-5 border border-[#EBE6DD] space-y-2">
          <h3 className="text-sm sm:text-base font-black text-[#2D2A26]">
            2. 20분 파워냅 &amp; 90분 수면 사이클 계산 기준
          </h3>
          <p>
            사람의 수면은 얕은 수면과 깊은 서파수면, 렘(REM) 수면이 약 <strong>90분 주기</strong>로 반복됩니다. 깊은 수면 단계에서 갑작스럽게 깨어나면 수면 관성(Sleep Inertia)으로 인해 심한 무기력감과 두통을 겪게 됩니다.
          </p>
          <p>
            낮잠은 깊은 수면으로 넘어가기 직전인 <strong>20분 파워냅</strong>이 가장 효율적이며, 야간 수면은 평균 입면 시간 14분을 더해 90분 배수(4시간 30분, 6시간, 7시간 30분) 시점에 맞추는 것이 좋습니다. 베라 알람 우측 수면 사이클 추천 카드를 누르면 해당 시각 알람이 즉시 등록됩니다.
          </p>
        </article>

        <article className="bg-[#FAF8F5] rounded-2xl p-4 sm:p-5 border border-[#EBE6DD] space-y-2">
          <h3 className="text-sm sm:text-base font-black text-[#2D2A26]">
            3. 뽀모도로 기법, 집중 가드 &amp; 백색소음 믹서
          </h3>
          <p>
            <strong>25분 고강도 집중 + 5분 휴식</strong>을 1세트로 4회 반복한 뒤 15분간 장기 휴식을 취하면 뇌의 피로 누적을 줄이고 몰입 지속력을 높일 수 있습니다.
          </p>
          <p>
            베라 알람의 뽀모도로 탭은 오늘의 할 일 체크리스트와 연동되어 작업별 완료 토마토 개수를 기록하며, 집중 중 다른 탭으로 이탈하면 탭 제목 경고와 이탈 횟수를 측정합니다. 또한 외부 음원 스트리밍 없이 Web Audio API로 생성한 빗소리·카페 소음·화이트노이즈·브라운노이즈를 바로 재생할 수 있습니다.
          </p>
        </article>

        <article className="bg-[#FAF8F5] rounded-2xl p-4 sm:p-5 border border-[#EBE6DD] space-y-2">
          <h3 className="text-sm sm:text-base font-black text-[#2D2A26]">
            4. 강제 해제 미션·점진 볼륨·개인 음원 보안
          </h3>
          <p>
            단순 알람 끄기 외에 <strong>암산 3문제</strong>, <strong>문장 정확히 따라쓰기</strong>, <strong>3×3 순서 기억 퍼즐</strong>을 선택해 반사적으로 알람을 끄는 실수를 막을 수 있습니다. 해제 후 3분 또는 5분 뒤 다시 깨어 있는지 묻는 <strong>재확인 체크(Wake Up Check)</strong>도 지원합니다.
          </p>
          <p>
            사용자가 직접 업로드한 MP3/WAV 알람음은 브라우저 내부 <code>IndexedDB</code>에만 저장되며 서버로 전혀 전송되지 않아 트래픽 부담과 개인정보 우려가 없습니다.
          </p>
        </article>
      </div>

      <div className="space-y-3 pt-2">
        <h3 className="text-base font-black text-[#2D2A26]">
          브라우저별 알림 허용 및 자주 묻는 질문 (FAQ)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm text-[#4B463F]">
          <div className="p-4 rounded-2xl border border-[#EBE6DD] space-y-1">
            <h4 className="font-black text-[#2D2A26]">
              Q. 브라우저 탭이나 창을 닫아도 알람 알림을 받을 수 있나요?
            </h4>
            <p className="leading-relaxed">
              웹 표준 정책상 탭을 닫으면 포그라운드 오디오(Web Audio)는 재생되지 않습니다. 탭을 닫거나 화면이 꺼진 상태에서도 알림을 받으려면 상단의 <strong>[웹 푸시 켜기]</strong>를 활성화하거나 각 알람의 <strong>캘린더(.ics) 저장</strong> 버튼을 함께 활용해 주세요.
            </p>
          </div>
          <div className="p-4 rounded-2xl border border-[#EBE6DD] space-y-1">
            <h4 className="font-black text-[#2D2A26]">
              Q. 소리가 나지 않을 때는 어떻게 해야 하나요?
            </h4>
            <p className="leading-relaxed">
              Chrome·Edge·Safari 등 최신 브라우저는 사용자의 클릭 이전에 소리를 자동 차단합니다. 접속 직후 상단 <strong>[소리·알림 테스트]</strong> 버튼을 1회 클릭하면 즉시 오디오 컨텍스트 제한이 해제되며 실제 볼륨을 확인할 수 있습니다.
            </p>
          </div>
          <div className="p-4 rounded-2xl border border-[#EBE6DD] space-y-1">
            <h4 className="font-black text-[#2D2A26]">
              Q. 아이폰(iOS Safari)에서 잠금화면 푸시 알림을 받으려면?
            </h4>
            <p className="leading-relaxed">
              iOS 16.4 이상 환경에서 하단 공유 아이콘(□↑)을 누른 뒤 <strong>&lsquo;홈 화면에 추가&rsquo;</strong>로 등록하고 홈 화면 아이콘으로 실행한 다음 [웹 푸시 켜기]를 누르면 잠금화면에서도 알림을 받을 수 있습니다.
            </p>
          </div>
          <div className="p-4 rounded-2xl border border-[#EBE6DD] space-y-1">
            <h4 className="font-black text-[#2D2A26]">
              Q. URL 프리셋 공유 링크는 어떻게 활용하나요?
            </h4>
            <p className="leading-relaxed">
              타이머 탭에서 [현재 프리셋 링크]를 복사하면 <code>?mode=timer&amp;sec=1200&amp;label=낮잠</code> 형태의 고유 주소가 만들어집니다. 브라우저 북마크에 저장하거나 메신저로 공유하면 클릭과 동시에 타이머가 자동 세팅됩니다.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
