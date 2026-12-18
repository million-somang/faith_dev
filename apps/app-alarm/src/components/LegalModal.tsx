import { X } from 'lucide-react';

export type LegalDocType = 'about' | 'privacy' | 'terms' | 'contact' | null;

interface LegalModalProps {
  readonly docType: LegalDocType;
  readonly onClose: () => void;
}

export default function LegalModal({ docType, onClose }: LegalModalProps) {
  if (!docType) return null;

  const titles: Record<Exclude<LegalDocType, null>, string> = {
    about: '서비스 소개 (About Vera Alarm)',
    privacy: '개인정보처리방침 (Privacy Policy)',
    terms: '이용약관 (Terms of Service)',
    contact: '문의 및 운영 안내 (Contact)',
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={titles[docType]}
    >
      <div className="w-full max-w-md bg-white rounded-3xl border border-[#EBE6DD] shadow-xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#EBE6DD] bg-[#FAF8F5]">
          <h3 className="text-sm font-black text-[#2D2A26]">{titles[docType]}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="p-1.5 rounded-lg hover:bg-white text-[#6C655B] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 overflow-y-auto text-xs text-[#4B463F] leading-relaxed space-y-3">
          {docType === 'about' && (
            <>
              <p>
                <strong>베라 알람(Vera Alarm)</strong>은 VeraNex가 제공하는 무설치·무가입 올인원 웹 알람 및 집중 관리 유틸리티입니다.
              </p>
              <p>
                업무·학습·생활 루틴을 위해 Web Worker 기반 정밀 타이머, Web Audio 합성 알람음, 한국어 TTS 안내, 뽀모도로 집중 타이머 및 절전 탁상시계 기능을 제공합니다.
              </p>
            </>
          )}
          {docType === 'privacy' && (
            <>
              <p>
                <strong>1. 로컬 데이터 격리 원칙:</strong> 등록한 알람, 타이머, 할 일, 집중 통계 및 사용자가 업로드한 개인 음원 파일(MP3/WAV)은 100% 브라우저 로컬(LocalStorage 및 IndexedDB)에만 보관되며 외부 서버로 전송되지 않습니다.
              </p>
              <p>
                <strong>2. 백그라운드 웹 푸시 알림(선택):</strong> 사용자가 명시적으로 웹 푸시 알림을 켠 경우에만 익명 기기 구독 키와 알람 시각 정보가 암호화된 전송 채널을 통해 예약 스케줄러에 전달됩니다.
              </p>
              <p>
                <strong>3. Google AdSense 및 DART 쿠키 안내:</strong> 본 웹사이트는 구글(Google)의 애드센스 광고 서비스를 이용할 수 있습니다. 구글은 사용자의 이전 방문 기록을 바탕으로 관심 기반 맞춤형 광고를 제공하기 위해 쿠키(DART 쿠키 등)를 사용할 수 있습니다. 사용자는 Google 광고 설정 페이지에서 맞춤 광고를 거부할 수 있습니다.
              </p>
            </>
          )}
          {docType === 'terms' && (
            <>
              <p>
                본 서비스는 무료 웹 유틸리티로 제공됩니다. 브라우저 정책, 기기 절전 모드, 운영체제 알림 제한, 네트워크 상태에 따라 알람 전달이 지연되거나 제한될 수 있으므로 생명·안전·중요 계약과 직결된 일정은 기기 기본 알람 또는 캘린더(.ics) 저장을 병행하시기 바랍니다.
              </p>
            </>
          )}
          {docType === 'contact' && (
            <>
              <p>
                <strong>운영 주체:</strong> VeraNex (https://veranex.app)
              </p>
              <p>
                <strong>공식 문의 이메일:</strong> contact@veranex.app
              </p>
              <p>
                서비스 오류 제보, 기능 제안, 광고 및 제휴 문의는 위 공식 이메일로 접수하시면 영업일 기준 순차적으로 답변해 드립니다.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
