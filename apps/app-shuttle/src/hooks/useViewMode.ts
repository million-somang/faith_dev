export interface ViewModeState {
  readonly isEmbed: boolean;
  readonly isStandalone: boolean;
}

export function useViewMode(): ViewModeState {
  const isEmbed =
    typeof window !== 'undefined' &&
    (window.self !== window.top ||
      new URLSearchParams(window.location.search).get('embed') === 'true');

  return {
    isEmbed,
    isStandalone: !isEmbed,
  };
}
