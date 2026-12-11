import type { ReactNode } from 'react';

interface MiniAppLayoutProps {
  readonly children: ReactNode;
  readonly className?: string;
}

/**
 * miniapp.md v3.0 준수 로컬 레이아웃 컴포넌트
 * - min-h-screen + overflow-clip 자연 문서 흐름 (이중·내부 세로 스크롤 전면 배제)
 * - 100% 웜 베이지 뉴모피즘 배경(#FAF8F5)
 */
export function MiniAppLayout({ children, className = '' }: MiniAppLayoutProps) {
  return (
    <div
      className={`w-full min-h-screen bg-[#FAF8F5] text-[#2D2A26] flex flex-col overflow-clip select-none ${className}`}
    >
      {children}
    </div>
  );
}
