import { BookOpen, HelpCircle } from 'lucide-react';

interface GuideFaqTabProps {
  readonly mode: 'howto' | 'faq';
}

export default function GuideFaqTab({ mode }: GuideFaqTabProps) {
  if (mode === 'howto') {
    return (
      <article className="chrono-card rounded-xl overflow-hidden text-xs text-[#6C655B] leading-relaxed">
        <div className="px-4 py-3 border-b border-[#EBE6DD] bg-[#FAF8F5]/60">
          <h2 className="text-[13px] font-bold text-[#2D2A26] flex items-center gap-1.5">
            <BookOpen className="w-4 h-4 text-indigo-600" />
            <span>베라 알람 100% 활용 가이드</span>
          </h2>
        </div>

        <div className="divide-y divide-[#EBE6DD]">
          <div className="p-4 space-y-1.5">
            <h3 className="text-xs font-bold text-[#2D2A26]">
              01. 1초 만에 소리 권한 해제 및 백그라운드 푸시 켜기
            </h3>
            <p>
              모든 최신 브라우저는 사용자의 첫 클릭 이전 자동 소리 재생을 차단합니다. 접속 직후 상단의{' '}
              <strong className="text-[#2D2A26]">[소리·알림 테스트]</strong> 버튼을 한 번만 눌러두면 알람·타이머 종료음이 끊김 없이 울립니다. 브라우저 탭을 닫은 뒤에도 알림을 받고 싶다면{' '}
              <strong className="text-[#2D2A26]">[웹 푸시 켜기]</strong>를 활성화하세요.
            </p>
          </div>

          <div className="p-4 space-y-1.5">
            <h3 className="text-xs font-bold text-[#2D2A26]">
              02. 수면 사이클 &amp; 20분 파워냅 원리
            </h3>
            <p>
              인간의 수면은 약 90분 주기로 얕은 수면(REM)과 깊은 수면을 오갑니다. 깊은 수면 중간에 깨면 수면 관성으로 극심한 피로감을 느끼므로, 20분 이내의 단기 파워냅 또는 90분 배수 주기 끝자락에 기상하는 것이 가장 개운합니다. 알람 탭 하단의 추천 시각을 누르면 즉시 알람이 등록됩니다.
            </p>
          </div>

          <div className="p-4 space-y-1.5">
            <h3 className="text-xs font-bold text-[#2D2A26]">
              03. URL 북마크 공유 &amp; 미니 팝업창 멀티태스킹
            </h3>
            <p>
              타이머 탭에서 <strong className="text-[#2D2A26]">[링크 복사]</strong>를 누르면 현재 설정(예: 20분 낮잠, 3분 컵라면)이 담긴 고유 URL이 복사됩니다. 북마크나 메신저에 저장해 두면 450×850 미니 팝업 창에서 클릭 즉시 타이머가 자동 시작됩니다.
            </p>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="chrono-card rounded-xl overflow-hidden text-xs text-[#6C655B] leading-relaxed">
      <div className="px-4 py-3 border-b border-[#EBE6DD] bg-[#FAF8F5]/60">
        <h2 className="text-[13px] font-bold text-[#2D2A26] flex items-center gap-1.5">
          <HelpCircle className="w-4 h-4 text-indigo-600" />
          <span>자주 묻는 질문 (FAQ)</span>
        </h2>
      </div>

      <div className="divide-y divide-[#EBE6DD]">
        <div className="p-4 space-y-1">
          <p className="font-bold text-[#2D2A26]">Q. 브라우저 탭을 완전히 닫아도 소리가 나나요?</p>
          <p>
            웹 브라우저 정책상 탭이 닫히면 포그라운드 Web Audio 알람음은 재생되지 않습니다. 탭을 닫아도 알림을 받으려면 상단의{' '}
            <strong className="text-[#2D2A26]">[웹 푸시 켜기]</strong>를 활성화하거나 알람 옆 캘린더(.ics) 저장 버튼을 이용해 주세요.
          </p>
        </div>

        <div className="p-4 space-y-1">
          <p className="font-bold text-[#2D2A26]">Q. 아이폰(iOS Safari)에서도 백그라운드 알람이 되나요?</p>
          <p>
            iOS 16.4 이상에서는 하단 공유 버튼 → <strong className="text-[#2D2A26]">&lsquo;홈 화면에 추가&rsquo;</strong>로 앱을 설치한 뒤 홈 화면 아이콘으로 열면 웹 푸시 알림을 정상 수신할 수 있습니다.
          </p>
        </div>

        <div className="p-4 space-y-1">
          <p className="font-bold text-[#2D2A26]">Q. 내가 올린 MP3 음원이 외부 서버로 전송되나요?</p>
          <p>
            전혀 전송되지 않습니다. 업로드한 음원은 사용자 기기의 브라우저 내부 IndexedDB에만 저장되어 서버 트래픽이나 개인정보 유출 우려가 없습니다.
          </p>
        </div>

        <div className="p-4 space-y-1">
          <p className="font-bold text-[#2D2A26]">Q. 메인 창과 미니 팝업을 동시에 열면 알람이 두 번 울리나요?</p>
          <p>
            아니요. 베라 알람은 동일 브라우저 내 BroadcastChannel 링 락(Ring Lock)으로 팝업 창에 재생 우선권을 부여하고 한쪽에서 해제하면 즉시 동시 정지합니다.
          </p>
        </div>
      </div>
    </article>
  );
}
