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

export const ALARM_I18N: Record<
  AppLocale,
  {
    readonly pageTitle: string;
    readonly appName: string;
    readonly portalLink: string;
    readonly share: string;
    readonly linkCopied: string;
    readonly fullscreenEnter: string;
    readonly fullscreenExit: string;
    readonly navApp: string;
    readonly navHowto: string;
    readonly navFaq: string;
    readonly modeAlarm: string;
    readonly modeTimer: string;
    readonly modeFocus: string;
    readonly modeClock: string;
    readonly audioActive: string;
    readonly audioTest: string;
    readonly pushOn: string;
    readonly pushEnable: string;
    readonly pushUnsupported: string;
    readonly pushTest: string;
    readonly bgTipBtn: string;
    readonly bgTipBody: string;
    readonly bgTipAndroid: string;
    readonly iosBanner: string;
    readonly footerAbout: string;
    readonly footerPrivacy: string;
    readonly footerTerms: string;
    readonly footerContact: string;
  }
> = {
  ko: {
    pageTitle: '베라 알람 (Vera Alarm) - 웹 알람·타이머·뽀모도로·탁상시계',
    appName: '베라 알람',
    portalLink: 'https://veranex.app',
    share: '공유',
    linkCopied: '베라 알람 페이지 링크를 복사했습니다.',
    fullscreenEnter: '전체화면으로 보기',
    fullscreenExit: '창 모드로 복귀',
    navApp: '베라 알람',
    navHowto: '사용방법',
    navFaq: 'FAQ',
    modeAlarm: '알람',
    modeTimer: '타이머',
    modeFocus: '뽀모도로',
    modeClock: '탁상시계',
    audioActive: '소리 활성됨',
    audioTest: '소리·알림 테스트',
    pushOn: '푸시 켜짐',
    pushEnable: '웹 푸시 켜기',
    pushUnsupported: '푸시 미지원',
    pushTest: '푸시 테스트',
    bgTipBtn: '백그라운드 안내',
    bgTipBody: '탭이나 팝업 창을 닫으면 포그라운드 알람음은 울리지 않습니다. 창을 닫아도 알림을 받으려면 웹 푸시 켜기 또는 .ics 캘린더 저장을 이용해 주세요.',
    bgTipAndroid: 'Android Chrome에서 알림 소리가 울리지 않으면 Chrome 사이트 설정 → 알림에서 소리 및 진동을 허용해 주세요.',
    iosBanner: 'iPhone/iPad: 하단 공유 버튼 → 홈 화면에 추가 후 열면 잠금화면 알람을 받을 수 있어요.',
    footerAbout: '소개',
    footerPrivacy: '개인정보처리방침',
    footerTerms: '이용약관',
    footerContact: '문의',
  },
  en: {
    pageTitle: 'Vera Alarm - Free Web Alarm, Timer, Pomodoro & Desk Clock',
    appName: 'Vera Alarm',
    portalLink: 'https://veranex.app/en',
    share: 'Share',
    linkCopied: 'Vera Alarm link copied to clipboard.',
    fullscreenEnter: 'Enter Fullscreen',
    fullscreenExit: 'Exit Fullscreen',
    navApp: 'Vera Alarm',
    navHowto: 'How to Use',
    navFaq: 'FAQ',
    modeAlarm: 'Alarm',
    modeTimer: 'Timer',
    modeFocus: 'Pomodoro',
    modeClock: 'Desk Clock',
    audioActive: 'Audio Ready',
    audioTest: 'Test Audio',
    pushOn: 'Push On',
    pushEnable: 'Enable Push',
    pushUnsupported: 'No Push',
    pushTest: 'Test Push',
    bgTipBtn: 'Background',
    bgTipBody: 'Foreground alarm sounds require keeping this tab or pop-out window open. For alerts while closed, enable Web Push or export an .ics calendar event.',
    bgTipAndroid: 'On Android Chrome, allow sound and vibration under Site Settings → Notifications.',
    iosBanner: 'iPhone/iPad: tap Share → Add to Home Screen for lock-screen notifications.',
    footerAbout: 'About',
    footerPrivacy: 'Privacy',
    footerTerms: 'Terms',
    footerContact: 'Contact',
  },
  ja: {
    pageTitle: 'ベラアラーム (Vera Alarm) - Webアラーム・タイマー・ポモドーロ・卓上時計',
    appName: 'ベラアラーム',
    portalLink: 'https://veranex.app/ja',
    share: '共有',
    linkCopied: 'ベラアラームのリンクをコピーしました。',
    fullscreenEnter: '全画面表示',
    fullscreenExit: 'ウィンドウに戻る',
    navApp: 'ベラアラーム',
    navHowto: '使い方',
    navFaq: 'FAQ',
    modeAlarm: 'アラーム',
    modeTimer: 'タイマー',
    modeFocus: 'ポモドーロ',
    modeClock: '卓上時計',
    audioActive: '音声有効',
    audioTest: '音声テスト',
    pushOn: '通知ON',
    pushEnable: 'プッシュ通知',
    pushUnsupported: '通知非対応',
    pushTest: '通知テスト',
    bgTipBtn: 'バックグラウンド',
    bgTipBody: 'タブやウィンドウを閉じるとアラーム音は鳴りません。閉じた状態でも通知を受け取るにはプッシュ通知または.icsカレンダー保存をご利用ください。',
    bgTipAndroid: 'Android Chromeで音が鳴らない場合はサイト設定→通知で音とバイブを許可してください。',
    iosBanner: 'iPhone/iPad: 共有ボタン→「ホーム画面に追加」から開くとロック画面通知が利用できます。',
    footerAbout: '紹介',
    footerPrivacy: 'プライバシー',
    footerTerms: '利用規約',
    footerContact: 'お問い合わせ',
  },
};
