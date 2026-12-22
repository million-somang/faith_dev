import { X } from 'lucide-react';

export type LegalDocType = 'about' | 'privacy' | 'terms' | 'contact' | null;

interface LegalModalProps {
  readonly docType: LegalDocType;
  readonly onClose: () => void;
}

export default function LegalModal({ docType, onClose }: LegalModalProps) {
  if (!docType) return null;

  const titles: Record<Exclude<LegalDocType, null>, string> = {
    about: '서비스 소개 (About Vera Bible)',
    privacy: '개인정보처리방침 (Privacy Policy)',
    terms: '이용약관 (Terms of Service)',
    contact: '문의 및 운영 안내 (Contact)',
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2D2A26]/35 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={titles[docType]}
    >
      <div className="w-full max-w-md bg-white rounded-2xl border border-[#EBE6DD] shadow-xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#EBE6DD] bg-[#FAF8F5]">
          <h3 className="text-sm font-bold text-[#2D2A26]">{titles[docType]}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="p-1.5 rounded-lg hover:bg-white text-[#6C655B] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 overflow-y-auto text-xs text-[#6C655B] leading-relaxed space-y-3">
          {docType === 'about' && (
            <>
              <p>
                <strong className="text-[#2D2A26]">베라 바이블(Vera Bible)</strong>은 VeraNex가 제공하는 무설치·무가입 웹 성경 묵상 및 통독 애플리케이션입니다.
              </p>
              <p>
                구약 39권과 신약 27권 총 66권 1,189장 31,102절의 퍼블릭 도메인 정본(개역한글판 KRV 1961 및 King James Version)을 바탕으로 1절 스와이프 묵상, 한·영 병렬 대조, AI 원어 해설, 한국어/영어 TTS 낭독 및 7·30·90일 통독 플랜을 제공합니다.
              </p>
            </>
          )}
          {docType === 'privacy' && (
            <>
              <p>
                <strong className="text-[#2D2A26]">1. 로컬 데이터 격리 원칙:</strong> 비로그인(게스트) 상태에서의 마지막 읽은 위치, 북마크, 형광펜, 묵상 노트 및 통독 플랜 진행률은 100% 브라우저 로컬 저장소(LocalStorage)에만 저장되며 외부 서버로 무단 전송되지 않습니다.
              </p>
              <p>
                <strong className="text-[#2D2A26]">2. 회원 동기화 및 AI 해설(선택):</strong> VeraNex 계정에 로그인한 경우에만 개인 묵상 상태를 기기 간 동기화하기 위해 안전하게 저장하며, 내 보관함의 &lsquo;데이터 초기화&rsquo; 기능을 통해 언제든 초기화할 수 있습니다. AI 원어 해설 요청 시에는 선택한 성경 장절 식별자만 전송됩니다.
              </p>
              <p>
                <strong className="text-[#2D2A26]">3. Google AdSense 및 DART 쿠키 안내:</strong> 본 서비스는 구글(Google)의 애드센스 광고 서비스를 이용할 수 있습니다. 구글은 사용자의 이전 방문 기록을 바탕으로 관심 기반 맞춤형 광고를 제공하기 위해 쿠키(DART 쿠키 등)를 사용할 수 있으며, 사용자는 Google 광고 설정 페이지에서 맞춤 광고를 거부할 수 있습니다.
              </p>
            </>
          )}
          {docType === 'terms' && (
            <>
              <p>
                본 서비스는 개인 성경 묵상과 학습을 돕기 위한 무료 웹 유틸리티로 제공됩니다. AI 원어 해설은 정본 성경 구절에 대한 참고용 학습 자료로 생성되며, 교단별·신학적 공식 교리 해석을 대체하지 않습니다. 중요한 신학적·목회적 판단은 공인된 원전 주석과 소속 공동체의 가르침을 함께 참고하시기 바랍니다.
              </p>
            </>
          )}
          {docType === 'contact' && (
            <>
              <p>
                <strong className="text-[#2D2A26]">운영 주체:</strong> VeraNex (https://veranex.app)
              </p>
              <p>
                <strong className="text-[#2D2A26]">공식 문의 이메일:</strong> contact@veranex.app
              </p>
              <p>
                오탈자 제보, 기능 개선 제안, 광고 및 제휴 문의는 위 공식 이메일로 접수해 주시면 영업일 기준 순차적으로 답변해 드립니다.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
