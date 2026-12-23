import { useState } from 'react';
import { X } from 'lucide-react';

type LegalDocType = 'about' | 'privacy' | 'terms' | 'contact' | null;

const DOC_CONTENT: Record<
  Exclude<LegalDocType, null>,
  { readonly title: string; readonly paragraphs: readonly string[] }
> = {
  about: {
    title: '서비스 소개 (About Vera Defense: Steel Front)',
    paragraphs: [
      '베라 디펜스: 스틸 프론트(Vera Defense: Steel Front)는 VeraNex가 독자 IP로 제작한 2D 탑뷰 전술 타워 디펜스 게임입니다. S-커브 및 Y-분기 전선 위에 10종의 아군 부대와 4종의 전술 지원을 배치하여 9종 크리살리스 외계 침공군으로부터 최후 방벽을 수호하세요.',
      '화력 집중·열충격·전술 지휘 3종 화선 링크 시너지와 보상 코어 순차 해금 시스템을 통해 로그인 없이도 모든 10웨이브 및 W11+ 무한 방어 모드를 자유롭게 즐길 수 있습니다.',
    ],
  },
  privacy: {
    title: '개인정보처리방침 (Privacy Policy)',
    paragraphs: [
      '1. 로컬 우선 원칙: 비회원 플레이 중 생성되는 보상 코어, 전초기지 강화, 덱 편성 및 최고 기록은 사용자 브라우저의 LocalStorage에만 저장되며 외부로 전송되지 않습니다. 로그인 회원의 경우 명예의 전당 점수 기록만 계정 식별자(user_id)와 함께 안전하게 기록됩니다.',
      '2. Google AdSense 및 DART 쿠키 안내: 본 서비스는 독립 도메인 및 포털에서 Google AdSense 광고를 게재할 수 있습니다. Google은 DART 쿠키를 사용하여 사용자의 방문 기록에 기반한 맞춤 광고를 제공할 수 있으며, 사용자는 Google 광고 설정(https://adssettings.google.com)에서 언제든지 맞춤 광고를 비활성화할 수 있습니다.',
    ],
  },
  terms: {
    title: '이용약관 (Terms of Service)',
    paragraphs: [
      '베라 디펜스: 스틸 프론트는 개인의 여가와 전략 두뇌 트레이닝을 위해 무료로 제공되는 웹 미니게임입니다.',
      '비회원 모드의 로컬 진행 기록은 브라우저 데이터 초기화 시 삭제될 수 있으며, 명예의 전당 공식 점수 등록을 원하는 경우 VeraNex 계정 로그인 후 플레이해 주시기 바랍니다.',
    ],
  },
  contact: {
    title: '문의하기 (Contact)',
    paragraphs: [
      '운영 주체: VeraNex (베라넥스)',
      '공식 문의 이메일: contact@veranex.app',
      '운영 시간: 평일 09:00 ~ 18:00 (KST)',
      '밸런스 피드백 및 버그 제보는 위 공식 이메일로 접수해 주시면 확인 후 신속히 반영하겠습니다.',
    ],
  },
};

export function LegalFooterModal() {
  const [activeDoc, setActiveDoc] = useState<LegalDocType>(null);
  const current = activeDoc ? DOC_CONTENT[activeDoc] : null;

  return (
    <>
      <footer className="w-full max-w-[450px] md:max-w-3xl lg:max-w-5xl mx-auto mt-3 pt-2.5 pb-3 border-t border-[#EBE6DD] flex flex-col sm:flex-row items-center justify-between gap-1.5 text-[10px] text-[#7A756D] shrink-0">
        <div className="flex items-center gap-2.5 font-bold">
          <button
            type="button"
            onClick={() => setActiveDoc('about')}
            className="hover:text-[#2D2A26] cursor-pointer"
          >
            서비스 소개
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => setActiveDoc('privacy')}
            className="hover:text-[#2D2A26] cursor-pointer"
          >
            개인정보처리방침
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => setActiveDoc('terms')}
            className="hover:text-[#2D2A26] cursor-pointer"
          >
            이용약관
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => setActiveDoc('contact')}
            className="hover:text-[#2D2A26] cursor-pointer"
          >
            문의
          </button>
        </div>
        <span>© 2026 VeraNex. All rights reserved.</span>
      </footer>

      {current && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={current.title}
          className="fixed inset-0 z-[70] bg-[#2D2A26]/35 flex items-center justify-center p-4 select-none animate-fadeIn"
        >
          <div className="w-full max-w-md max-h-[85vh] overflow-y-auto bg-white rounded-3xl p-5 border-2 border-[#EBE6DD] shadow-xl space-y-3">
            <div className="flex items-center justify-between border-b border-[#EBE6DD] pb-2.5">
              <h3 className="text-sm font-black text-[#2D2A26]">{current.title}</h3>
              <button
                type="button"
                onClick={() => setActiveDoc(null)}
                aria-label="창 닫기"
                className="w-7 h-7 rounded-lg bg-[#F7F4EE] hover:bg-[#EFEAE1] border border-[#E5DDD0] flex items-center justify-center text-[#2D2A26] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs text-[#5C564E] leading-relaxed">
              {current.paragraphs.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setActiveDoc(null)}
              className="w-full py-2.5 rounded-xl bg-[#F7F4EE] hover:bg-[#EFEAE1] border border-[#E5DDD0] text-xs font-black text-[#2D2A26] cursor-pointer"
            >
              확인
            </button>
          </div>
        </div>
      )}
    </>
  );
}
