import { useEffect, useState } from 'react';

export interface ViewModeState {
  readonly isEmbed: boolean;
  readonly isPopup: boolean;
  readonly isStandalone: boolean;
  readonly shouldBypassSplash: boolean;
}

function detectViewState(): ViewModeState {
  if (typeof window === 'undefined') {
    return {
      isEmbed: false,
      isPopup: false,
      isStandalone: true,
      shouldBypassSplash: false,
    };
  }

  const params = new URLSearchParams(window.location.search);
  const isIframe = window.self !== window.top;
  const isPopupWindow = Boolean(window.opener && window.opener !== window) || window.location.pathname.includes('/popup');
  const isEmbed = isIframe || isPopupWindow || params.get('embed') === 'true';

  const shouldBypassSplash =
    Boolean(params.get('ring')) ||
    Boolean(params.get('preset')) ||
    Boolean(params.get('mode')) ||
    params.get('quick') === '1';

  return {
    isEmbed,
    isPopup: isPopupWindow,
    isStandalone: !isEmbed,
    shouldBypassSplash,
  };
}

export function useViewMode(): ViewModeState {
  const [state, setState] = useState<ViewModeState>(() => detectViewState());

  useEffect(() => {
    setState(detectViewState());
  }, []);

  return state;
}
