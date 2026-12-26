export type AppLocale = 'ko' | 'en' | 'ja';

export function resolveMiniAppLocale(): AppLocale {
  if (typeof window === 'undefined') return 'ko';
  try {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('lang')?.trim().toLowerCase();
    if (q === 'en' || q === 'ja' || q === 'ko') return q;
  } catch {
    // Ignore URL parse issues
  }
  try {
    const m = document.cookie.match(/(?:^|;\s*)vera_locale=([^;]+)/);
    const c = m ? decodeURIComponent(m[1]).toLowerCase() : '';
    if (c === 'en' || c === 'ja' || c === 'ko') return c;
  } catch {
    // Ignore cookie restrictions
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

export const SUDOKU_I18N: Record<
  AppLocale,
  {
    readonly pageTitle: string;
    readonly appName: string;
    readonly certifiedBadge: string;
    readonly splashSubtitle: string;
    readonly splashDesc: string;
    readonly splashInit: string;
    readonly splashMapping: string;
    readonly splashPromoTitle: string;
    readonly splashPromoSub: string;
    readonly confirm: string;
    readonly tabGame: string;
    readonly tabStats: string;
    readonly tabGuide: string;
    readonly tabFaq: string;
    readonly diffEasy: string;
    readonly diffMedium: string;
    readonly diffHard: string;
    readonly pausedTitle: string;
    readonly pausedDesc: string;
    readonly resume: string;
    readonly winTitle: string;
    readonly winMeta: (diff: string, time: string, mistakes: number) => string;
    readonly savingScore: string;
    readonly savedScore: string;
    readonly retryLabel: (diff: string) => string;
    readonly overTitle: string;
    readonly overDesc: string;
    readonly notes: string;
    readonly undo: string;
    readonly erase: string;
    readonly hint: string;
    readonly progress: string;
    readonly footerSecure: string;
    readonly footerAbout: string;
    readonly footerPrivacy: string;
    readonly footerTerms: string;
    readonly footerContact: string;
    readonly shareTitle: string;
    readonly shareText: string;
    readonly linkCopied: string;
    readonly mute: string;
    readonly unmute: string;
    readonly share: string;
    readonly close: string;
    readonly pause: string;
    readonly homeUrl: string;
  }
> = {
  ko: {
    pageTitle: '베라 스도쿠 (Vera Sudoku)',
    appName: '베라 스도쿠',
    certifiedBadge: '2026 공인 기준 준수',
    splashSubtitle: '2026 공인 유일해(Unique Solution) 보장 엔진',
    splashDesc: '순수 논리 연역 추론으로 완성하는 프리미엄 두뇌 트레이닝',
    splashInit: '스도쿠 알고리즘 및 보안 초기화',
    splashMapping: '퍼즐 보드 매핑 중...',
    splashPromoTitle: '베라 넥스 두뇌 브레인 챌린지',
    splashPromoSub: '매일 10분 두뇌 건강 루틴',
    confirm: '확인',
    tabGame: '스도쿠 대국',
    tabStats: '플레이 통계',
    tabGuide: '공략 가이드',
    tabFaq: 'FAQ',
    diffEasy: '쉬움',
    diffMedium: '보통',
    diffHard: '어려움',
    pausedTitle: '대국 일시정지',
    pausedDesc: '타이머가 멈춘 상태입니다.',
    resume: '계속하기',
    winTitle: '스도쿠 완전 정복!',
    winMeta: (d, t, m) => `${d} 모드 · ${t} · 실수 ${m}회`,
    savingScore: '랭킹 점수 기록 중...',
    savedScore: '✓ 랭킹 점수 저장 완료',
    retryLabel: (d) => `${d} 재도전`,
    overTitle: '대국 종료 (실수 3회)',
    overDesc: '지정된 3회의 실수 허용치를 모두 소진하였습니다.',
    notes: '메모',
    undo: '되돌리기',
    erase: '지우기',
    hint: '힌트',
    progress: '대국 진행도',
    footerSecure: '공인 표준 엔진 • 100% 로컬 보안',
    footerAbout: '소개',
    footerPrivacy: '개인정보',
    footerTerms: '약관',
    footerContact: '문의',
    shareTitle: '베라 스도쿠 (Vera Sudoku)',
    shareText: '수학적으로 완벽한 유일해 보장! 베라 스도쿠에서 논리력을 시험해보세요.',
    linkCopied: '스도쿠 게임 링크가 클립보드에 복사되었습니다!',
    mute: '음소거',
    unmute: '음소거 해제',
    share: '공유하기',
    close: '닫기',
    pause: '일시정지',
    homeUrl: '/',
  },
  en: {
    pageTitle: 'Vera Sudoku - Classic 9×9 Logic Puzzle',
    appName: 'Vera Sudoku',
    certifiedBadge: 'Unique Solution Engine',
    splashSubtitle: 'Verified Unique-Solution 9×9 Logic Engine',
    splashDesc: 'Clean deductive brain training with zero guessing required.',
    splashInit: 'Initializing puzzle engine',
    splashMapping: 'Generating board...',
    splashPromoTitle: 'VERA Daily Brain Challenge',
    splashPromoSub: '10 minutes of logic practice a day',
    confirm: 'OK',
    tabGame: 'Play',
    tabStats: 'Stats',
    tabGuide: 'Guide',
    tabFaq: 'FAQ',
    diffEasy: 'Easy',
    diffMedium: 'Medium',
    diffHard: 'Hard',
    pausedTitle: 'Game Paused',
    pausedDesc: 'Your timer is paused.',
    resume: 'Resume',
    winTitle: 'Puzzle Solved!',
    winMeta: (d, t, m) => `${d} · ${t} · Mistakes: ${m}`,
    savingScore: 'Saving score...',
    savedScore: '✓ Score saved',
    retryLabel: (d) => `Play ${d}`,
    overTitle: 'Game Over (3 Mistakes)',
    overDesc: 'You reached the 3-mistake limit for this round.',
    notes: 'Notes',
    undo: 'Undo',
    erase: 'Erase',
    hint: 'Hint',
    progress: 'Progress',
    footerSecure: 'Standard Engine • 100% Local Privacy',
    footerAbout: 'About',
    footerPrivacy: 'Privacy',
    footerTerms: 'Terms',
    footerContact: 'Contact',
    shareTitle: 'Vera Sudoku - Classic Logic Puzzle',
    shareText: 'Test your deduction on guaranteed unique-solution 9×9 Sudoku puzzles!',
    linkCopied: 'Sudoku link copied to clipboard!',
    mute: 'Mute',
    unmute: 'Unmute',
    share: 'Share',
    close: 'Close',
    pause: 'Pause',
    homeUrl: '/en',
  },
  ja: {
    pageTitle: 'ベラ数独 (Vera Sudoku) - 定番9×9ロジックパズル',
    appName: 'ベラ数独',
    certifiedBadge: '唯一解保証エンジン',
    splashSubtitle: '数学的唯一解（Unique Solution）保証エンジン',
    splashDesc: '勘に頼らない純粋な論理パズルで毎日の頭脳トレーニング',
    splashInit: 'パズルエンジンを初期化中',
    splashMapping: '盤面を生成中...',
    splashPromoTitle: 'VERA 毎日ブレインチャレンジ',
    splashPromoSub: '毎日10分のロジック習慣',
    confirm: 'OK',
    tabGame: 'プレイ',
    tabStats: '統計',
    tabGuide: '攻略ガイド',
    tabFaq: 'FAQ',
    diffEasy: '初級',
    diffMedium: '中級',
    diffHard: '上級',
    pausedTitle: '一時停止中',
    pausedDesc: 'タイマーは停止しています。',
    resume: '再開する',
    winTitle: 'クリアおめでとう！',
    winMeta: (d, t, m) => `${d} · ${t} · ミス ${m}回`,
    savingScore: 'スコア保存中...',
    savedScore: '✓ スコア保存完了',
    retryLabel: (d) => `${d}でもう一度`,
    overTitle: 'ゲームオーバー (ミス3回)',
    overDesc: '許容ミスの上限（3回）に達しました。',
    notes: 'メモ',
    undo: '戻す',
    erase: '消す',
    hint: 'ヒント',
    progress: '進捗',
    footerSecure: '標準エンジン • 端末内ローカル処理',
    footerAbout: '紹介',
    footerPrivacy: 'プライバシー',
    footerTerms: '利用規約',
    footerContact: 'お問い合わせ',
    shareTitle: 'ベラ数独 (Vera Sudoku)',
    shareText: '唯一解保証の9×9数独パズルで論理力を試そう！',
    linkCopied: '数独のリンクをコピーしました！',
    mute: '消音',
    unmute: '音声ON',
    share: '共有',
    close: '閉じる',
    pause: '一時停止',
    homeUrl: '/ja',
  },
};
