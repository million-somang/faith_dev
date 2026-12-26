'use client';

import React, { useEffect } from 'react';

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

interface AdSlotProps {
  slotId?: string;
  format?: 'auto' | 'rectangle' | 'horizontal';
  className?: string;
}

const IS_ADSENSE_ENABLED = process.env.NEXT_PUBLIC_ADSENSE_ENABLED === 'true';

export function AdSlot({
  slotId = '',
  format = 'auto',
  className = '',
}: AdSlotProps) {
  useEffect(() => {
    if (!IS_ADSENSE_ENABLED || !slotId || /^0+$/.test(slotId)) return;
    try {
      if (typeof window !== 'undefined') {
        window.adsbygoogle = window.adsbygoogle || [];
        window.adsbygoogle.push({});
      }
    } catch (e) {
      // AdSense 로드 에러 무시
    }
  }, [slotId]);

  // 심사 기간 또는 유효한 슬롯 ID 미설정 시 빈 ADVERTISEMENT 박스를 렌더하지 않음
  if (!IS_ADSENSE_ENABLED || !slotId || /^0+$/.test(slotId)) {
    return null;
  }

  // Zero-CLS를 위해 최소 높이를 반드시 예약
  const minHeightClass = format === 'rectangle' ? 'min-h-[280px]' : 'min-h-[100px]';

  return (
    <div className={`w-full my-6 flex flex-col items-center justify-center ${className}`}>
      {/* 구글 정책 준수: 광고 라벨 명시 및 여백 확보 */}
      <span className="text-[10px] text-gray-400 font-medium mb-1 tracking-wider uppercase">
        ADVERTISEMENT
      </span>
      <div
        className={`w-full max-w-6xl bg-gray-50 border border-gray-100 rounded-xl overflow-hidden flex items-center justify-center ${minHeightClass}`}
      >
        <ins
          className="adsbygoogle"
          style={{ display: 'block', width: '100%', textAlign: 'center' }}
          data-ad-client="ca-pub-9041638273592776"
          data-ad-slot={slotId}
          data-ad-format={format}
          data-full-width-responsive="true"
        />
      </div>
    </div>
  );
}
