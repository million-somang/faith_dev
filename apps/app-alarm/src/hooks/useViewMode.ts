import { useEffect, useState } from 'react';

export interface ViewModeState {
  readonly isEmbed: boolean;
  readonly isPopup: boolean;
  readonly isStandalone: boolean;
  readonly shouldBypassSplash: boolean;
  readonly initialFullscreen: boolean;
}

function detectViewState(): ViewModeState {
  if (typeof window === 'undefined') {
    return {
      isEmbed: false,
      isPopup: false,
      isStandalone: true,
      shouldBypassSplash: false,
      initialFullscreen: false,
    };
  }

  const params = new URLSearchParams(window.location.search);
  const isIframe = window.self !== window.top;
  const isPopupWindow =
    Boolean(window.opener && window.opener !== window) ||
    window.location.pathname.includes('/popup');
  const isEmbed = isIframe || isPopupWindow || params.get('embed') === 'true';
  const initialFullscreen = params.get('view') === 'fullscreen';

  // 기본 `/app/alarm/` 진입 시 4초 스플래시 노출, 즉시 실행/프리셋/모드/알림해제/전체화면 진입 시 바이패스
  const shouldBypassSplash = Boolean(
    params.get('ring') ||
      params.get('preset') ||
      params.get('mode') ||
      params.get('quick') === '1' ||
      initialFullscreen
  );

  return {
    isEmbed,
    isPopup: isPopupWindow,
    isStandalone: !isEmbed,
    shouldBypassSplash,
    initialFullscreen,
  };
}

export function useViewMode(): ViewModeState {
  const [state, setState] = useState<ViewModeState>(() => detectViewState());

  useEffect(() => {
    setState(detectViewState());
  }, []);

  return state;
}
