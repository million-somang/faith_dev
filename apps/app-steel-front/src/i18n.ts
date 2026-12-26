export type AppLocale = 'ko' | 'en' | 'ja';

export function resolveMiniAppLocale(search?: string): AppLocale {
  if (typeof window === 'undefined' && typeof search === 'undefined') return 'ko';
  try {
    const rawSearch = typeof search === 'string' ? search : window.location.search;
    const params = new URLSearchParams(rawSearch);
    const q = params.get('lang')?.trim().toLowerCase();
    if (q === 'en' || q === 'ja' || q === 'ko') return q;
  } catch {
    // Ignore URL parse errors
  }
  if (typeof search === 'string') return 'ko';
  try {
    const m = document.cookie.match(/(?:^|;\s*)vera_locale=([^;]+)/);
    const c = m ? decodeURIComponent(m[1]).toLowerCase() : '';
    if (c === 'en' || c === 'ja' || c === 'ko') return c;
  } catch {
    // Ignore cookie access issues
  }
  const nav = (navigator.language || '').toLowerCase();
  if (nav.startsWith('ja')) return 'ja';
  if (nav.startsWith('ko')) return 'ko';
  if (nav) return 'en';
  return 'ko';
}

export function applyMiniAppLocaleHtml(locale: AppLocale, title: string): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = locale;
  document.title = title;
}

export const STEEL_FRONT_I18N: Record<
  AppLocale,
  {
    readonly pageTitle: string;
    readonly brandTitle: string;
    readonly modeDefault: string;
    readonly portalUrl: string;
    readonly shareTitle: string;
    readonly shareText: string;
    readonly shareBtn: string;
    readonly fullscreenEnter: string;
    readonly fullscreenExit: string;
    readonly coinsLabel: string;
    readonly energyLabel: string;
    readonly repairBtn: string;
    readonly fullHpBtn: string;
    readonly upgradeBtn: (nextLv: number, cost: number) => string;
    readonly maxLvBtn: string;
    readonly sellBtn: (refund: number) => string;
    readonly tempDropLabel: (sec: number) => string;
    readonly closeInspector: string;
    readonly lowFundsMsg: (name: string, cost: number, deficit: number) => string;
  }
> = {
  ko: {
    pageTitle: '베라 디펜스: 스틸 프론트 (Vera Defense: Steel Front)',
    brandTitle: '베라 디펜스',
    modeDefault: '스틸 프론트',
    portalUrl: 'https://veranex.app',
    shareTitle: '베라 디펜스: 스틸 프론트 | VeraNex',
    shareText: '6×8 전술 그리드와 3종 화선 링크 시너지로 크리살리스 웨이브를 막아보세요!',
    shareBtn: '게임 링크 공유',
    fullscreenEnter: '전체화면 전환',
    fullscreenExit: '전체화면 종료',
    coinsLabel: '보유 코인',
    energyLabel: '전술 에너지',
    repairBtn: '수리',
    fullHpBtn: '최대 HP',
    upgradeBtn: (nextLv, cost) => `강화 Lv.${nextLv} (${cost}G)`,
    maxLvBtn: 'MAX (Lv.5)',
    sellBtn: (refund) => `철거 (+${refund}G)`,
    tempDropLabel: (sec) => `임시 강습병 (${sec}s)`,
    closeInspector: '유닛 선택 닫기',
    lowFundsMsg: (name, cost, deficit) => `코인이 부족합니다. (${name} ${cost}G 필요 · ${deficit}G 부족)`,
  },
  en: {
    pageTitle: 'Vera Defense: Steel Front - Tactical Tower Defense',
    brandTitle: 'Vera Defense',
    modeDefault: 'Steel Front',
    portalUrl: 'https://veranex.app/en',
    shareTitle: 'Vera Defense: Steel Front | VERA',
    shareText: 'Command 10 units, Lv.5 upgrades, and synergy links against Chrysalis waves!',
    shareBtn: 'Share game link',
    fullscreenEnter: 'Enter fullscreen',
    fullscreenExit: 'Exit fullscreen',
    coinsLabel: 'Coins',
    energyLabel: 'Energy',
    repairBtn: 'Repair',
    fullHpBtn: 'Full HP',
    upgradeBtn: (nextLv, cost) => `Upgrade Lv.${nextLv} (${cost}G)`,
    maxLvBtn: 'MAX (Lv.5)',
    sellBtn: (refund) => `Sell (+${refund}G)`,
    tempDropLabel: (sec) => `Drop Squad (${sec}s)`,
    closeInspector: 'Close unit panel',
    lowFundsMsg: (name, cost, deficit) => `Not enough coins (${name} needs ${cost}G · ${deficit}G short)`,
  },
  ja: {
    pageTitle: 'ベラディフェンス：スチールフロント - 戦略タワーディフェンス',
    brandTitle: 'ベラディフェンス',
    modeDefault: 'スチールフロント',
    portalUrl: 'https://veranex.app/ja',
    shareTitle: 'ベラディフェンス：スチールフロント | VERA',
    shareText: '10種のユニット・Lv.5強化・シナジーリンクでクリサリスの波を防衛しよう！',
    shareBtn: 'ゲームリンクを共有',
    fullscreenEnter: '全画面表示',
    fullscreenExit: '全画面終了',
    coinsLabel: '所持コイン',
    energyLabel: '戦術エネルギー',
    repairBtn: '修理',
    fullHpBtn: 'HP満タン',
    upgradeBtn: (nextLv, cost) => `強化 Lv.${nextLv} (${cost}G)`,
    maxLvBtn: 'MAX (Lv.5)',
    sellBtn: (refund) => `撤去 (+${refund}G)`,
    tempDropLabel: (sec) => `臨時強襲兵 (${sec}s)`,
    closeInspector: 'ユニット選択を閉じる',
    lowFundsMsg: (name, cost, deficit) => `コイン不足です（${name} ${cost}G必要 · ${deficit}G不足）`,
  },
};
