import type { SupportedLocale } from './config';

export interface LocalizedEntityCopy {
  readonly name: string;
  readonly categoryLabel: string;
  readonly summary: string;
  readonly description: string;
  readonly features: readonly string[];
  readonly tips: readonly string[];
}

export interface SiteDictionary {
  readonly siteName: string;
  readonly nav: {
    readonly home: string;
    readonly apps: string;
    readonly tools: string;
    readonly games: string;
    readonly guides: string;
    readonly login: string;
    readonly signup: string;
    readonly logout: string;
    readonly mypage: string;
    readonly newBadge: string;
  };
  readonly footer: {
    readonly tagline: string;
    readonly servicesTitle: string;
    readonly toolsTitle: string;
    readonly gamesTitle: string;
    readonly policiesTitle: string;
    readonly editorialPolicy: string;
    readonly privacy: string;
    readonly terms: string;
    readonly about: string;
    readonly contact: string;
    readonly copyright: string;
    readonly supportLine: string;
  };
  readonly home: {
    readonly metaTitle: string;
    readonly metaDescription: string;
    readonly heroBadge: string;
    readonly heroTitle: string;
    readonly heroSubtitle: string;
    readonly exploreGuides: string;
    readonly exploreApps: string;
    readonly guidesSectionTitle: string;
    readonly guidesSectionSub: string;
    readonly viewAll: string;
    readonly appsSectionTitle: string;
    readonly appsSectionSub: string;
    readonly toolsSectionTitle: string;
    readonly toolsSectionSub: string;
    readonly gamesSectionTitle: string;
    readonly gamesSectionSub: string;
    readonly openApp: string;
    readonly readGuide: string;
    readonly playNow: string;
    readonly launchTool: string;
    readonly trustTitle: string;
    readonly trustBody: string;
  };
  readonly apps: {
    readonly metaTitle: string;
    readonly metaDescription: string;
    readonly hubTitle: string;
    readonly hubSubtitle: string;
    readonly launchPopup: string;
    readonly openGuide: string;
    readonly alarmName: string;
    readonly alarmBadge: string;
    readonly alarmSummary: string;
    readonly bibleName: string;
    readonly bibleBadge: string;
    readonly bibleSummary: string;
    readonly hubInfoTitle: string;
    readonly hubInfoBody: string;
  };
  readonly tools: {
    readonly metaTitle: string;
    readonly metaDescription: string;
    readonly hubTitle: string;
    readonly hubSubtitle: string;
    readonly launchBtn: string;
    readonly detailsBtn: string;
    readonly featuresTitle: string;
    readonly tipsTitle: string;
    readonly relatedTitle: string;
    readonly privacyNotice: string;
    readonly backToHub: string;
    readonly breadcrumbHome: string;
  };
  readonly games: {
    readonly metaTitle: string;
    readonly metaDescription: string;
    readonly hubTitle: string;
    readonly hubSubtitle: string;
    readonly playBtn: string;
    readonly detailsBtn: string;
    readonly featuresTitle: string;
    readonly tipsTitle: string;
    readonly relatedTitle: string;
    readonly backToHub: string;
    readonly breadcrumbHome: string;
  };
  readonly guides: {
    readonly metaTitle: string;
    readonly metaDescription: string;
    readonly hubTitle: string;
    readonly hubSubtitle: string;
    readonly allCategories: string;
    readonly readArticle: string;
    readonly tocTitle: string;
    readonly factChecked: string;
    readonly editorialTeam: string;
    readonly publishedLabel: string;
    readonly updatedLabel: string;
    readonly readTimeLabel: string;
    readonly shareLabel: string;
    readonly copiedLabel: string;
    readonly relatedTitle: string;
    readonly backToList: string;
    readonly homeLabel: string;
    readonly emptySearch: string;
    readonly searchPlaceholder: string;
    readonly verifiedSources: (count: number) => string;
    readonly categories: Record<string, string>;
  };
  readonly notFound: {
    readonly title: string;
    readonly heading: string;
    readonly body: string;
    readonly homeBtn: string;
    readonly guidesBtn: string;
    readonly appsBtn: string;
    readonly contactBtn: string;
  };
}

export const DICTIONARIES: Record<SupportedLocale, SiteDictionary> = {
  ko: {
    siteName: 'VERA',
    nav: {
      home: '홈',
      apps: '유용한 앱',
      tools: '생활도구',
      games: '게임',
      guides: '지식 가이드',
      login: '로그인',
      signup: '회원가입',
      logout: '로그아웃',
      mypage: '마이페이지',
      newBadge: 'NEW',
    },
    footer: {
      tagline: '세상의 모든 지식과 일상의 스마트함을 하나로 묶는 라이프 포털.',
      servicesTitle: '주요 서비스',
      toolsTitle: '인기 도구',
      gamesTitle: '인기 무료 웹게임',
      policiesTitle: '약관 및 신뢰성 정책',
      editorialPolicy: '편집 및 팩트체크 정책',
      privacy: '개인정보처리방침',
      terms: '서비스 이용약관',
      about: '서비스 소개',
      contact: '문의 및 고객센터',
      copyright: '© 2026 VERA (베라). All rights reserved.',
      supportLine: '운영: VERA (베라) · 문의: contact@veranex.app',
    },
    home: {
      metaTitle: 'VERA (베라) - 스마트 생활·금융 도구 · 무료 미니게임 · 지식 가이드 포털',
      metaDescription: '검증된 지식 가이드, 스마트 생활·금융 계산기, 무료 미니게임과 무설치 웹앱을 한곳에서 이용하세요.',
      heroBadge: 'VERA PORTAL',
      heroTitle: 'VERA — 스마트 도구 · 무료 미니게임 · 지식 가이드',
      heroSubtitle: '설치 없이 브라우저에서 즉시 쓰는 실용 도구, 퍼즐·전략 게임, 심층 가이드 아카이브.',
      exploreGuides: '지식 가이드 보기',
      exploreApps: '유용한 앱 열기',
      guidesSectionTitle: '심층 지식 가이드',
      guidesSectionSub: '직접 검수한 오리지널 칼럼',
      viewAll: '전체보기',
      appsSectionTitle: '유용한 앱',
      appsSectionSub: '450×850 무설치 팝업 웹앱',
      toolsSectionTitle: '스마트 도구',
      toolsSectionSub: '브라우저 로컬 보안 처리',
      gamesSectionTitle: '무료 웹게임 아케이드',
      gamesSectionSub: '설치 없는 HTML5 게임',
      openApp: '앱 실행',
      readGuide: '가이드 읽기',
      playNow: '플레이',
      launchTool: '도구 실행',
      trustTitle: '신뢰할 수 있는 편집 기준',
      trustBody: 'VERA는 출처가 명확한 자료를 바탕으로 작성한 오리지널 가이드와 로컬 보안 기반의 실용 도구를 제공합니다.',
    },
    apps: {
      metaTitle: '유용한 앱',
      metaDescription: '베라 알람과 베라 바이블 무설치 웹앱 허브',
      hubTitle: '유용한 앱',
      hubSubtitle: '설치나 로그인 없이 바로 팝업으로 띄워 쓰는 VERA 무설치 웹 도구 디렉토리입니다.',
      launchPopup: '팝업 실행',
      openGuide: '안내 보기',
      alarmName: '베라 알람',
      alarmBadge: '생산성',
      alarmSummary: '알람·타이머·뽀모도로·탁상시계 올인원 웹앱',
      bibleName: '베라 바이블',
      bibleBadge: '묵상',
      bibleSummary: '개역한글·KJV 66권 스와이프 성경 및 통독 플래너',
      hubInfoTitle: 'VERA 유용한 앱 허브 안내',
      hubInfoBody: '모든 핵심 기능은 브라우저 로컬 저장소 기반으로 빠르게 동작합니다.',
    },
    tools: {
      metaTitle: '스마트 도구',
      metaDescription: '무료 온라인 생산성·개발·이미지 유틸리티',
      hubTitle: '스마트 도구',
      hubSubtitle: '브라우저 안에서 즉시 처리되는 무료 온라인 유틸리티 모음',
      launchBtn: '도구 실행',
      detailsBtn: '상세 안내',
      featuresTitle: '주요 기능',
      tipsTitle: '활용 팁',
      relatedTitle: '다른 스마트 도구',
      privacyNotice: '입력한 데이터는 서버에 저장되지 않고 브라우저에서 안전하게 처리됩니다.',
      backToHub: '도구 목록으로',
      breadcrumbHome: '홈',
    },
    games: {
      metaTitle: '무료 웹게임',
      metaDescription: '설치 없이 바로 즐기는 HTML5 퍼즐·전략 웹게임',
      hubTitle: '무료 웹게임',
      hubSubtitle: 'PC·모바일에서 즉시 플레이하는 오리지널 HTML5 아케이드',
      playBtn: '게임 플레이',
      detailsBtn: '공략 · 안내',
      featuresTitle: '게임 특징',
      tipsTitle: '공략 팁',
      relatedTitle: '다른 무료 웹게임',
      backToHub: '게임 목록으로',
      breadcrumbHome: '홈',
    },
    guides: {
      metaTitle: '지식 가이드',
      metaDescription: '검증된 심층 지식 가이드 & 전문 칼럼',
      hubTitle: '지식 가이드',
      hubSubtitle: '금융, 생산성, 웹 기술, 퍼즐 전략 심층 아카이브',
      allCategories: '전체',
      readArticle: '읽기',
      tocTitle: '목차',
      factChecked: '팩트체크 검수 완료',
      editorialTeam: 'VERA 편집팀',
      publishedLabel: '발행일',
      updatedLabel: '수정일',
      readTimeLabel: '읽는 시간',
      shareLabel: '링크 복사',
      copiedLabel: '복사됨!',
      relatedTitle: '관련 추천 가이드',
      backToList: '가이드 목록으로',
      homeLabel: '홈',
      emptySearch: '일치하는 가이드가 없습니다.',
      searchPlaceholder: '제목, 키워드 검색...',
      verifiedSources: (count) => `검증 출처 ${count}건`,
      categories: {
        finance: '금융 & 투자',
        lifestyle: '생산성 & 생활',
        tech: '웹 기술 & 개발',
        game: '퍼즐 & 전략',
        saju: '인문학 & 사주',
        novel: '스토리텔링',
      },
    },
    notFound: {
      title: '페이지를 찾을 수 없습니다 (404)',
      heading: '요청하신 페이지를 찾을 수 없습니다',
      body: '페이지 주소가 변경되었거나 삭제되었을 수 있습니다.',
      homeBtn: '홈으로 이동',
      guidesBtn: '지식 가이드 보기',
      appsBtn: '유용한 앱',
      contactBtn: '문의하기',
    },
  },
  en: {
    siteName: 'VERA',
    nav: {
      home: 'Home',
      apps: 'Apps',
      tools: 'Tools',
      games: 'Games',
      guides: 'Guides',
      login: 'Sign In',
      signup: 'Sign Up',
      logout: 'Log Out',
      mypage: 'Account',
      newBadge: 'NEW',
    },
    footer: {
      tagline: 'Smart browser-based utilities, ad-free instant web games, and researched in-depth guides in one clean portal.',
      servicesTitle: 'Core Sections',
      toolsTitle: 'Popular Tools',
      gamesTitle: 'Instant Web Games',
      policiesTitle: 'Trust & Policies',
      editorialPolicy: 'Editorial & Fact-Check Policy',
      privacy: 'Privacy Policy',
      terms: 'Terms of Service',
      about: 'About VERA',
      contact: 'Contact Us',
      copyright: '© 2026 VERA. All rights reserved.',
      supportLine: 'Operated by VERA · Support: contact@veranex.app',
    },
    home: {
      metaTitle: 'VERA - Smart Web Utilities, Free HTML5 Games & In-Depth Guides',
      metaDescription: 'Use fast, privacy-first browser tools (QR Studio, Image Resizer, OCR, JSON Formatter, Smart To-Do), play instant HTML5 games, and read researched guides on VERA.',
      heroBadge: 'VERA GLOBAL',
      heroTitle: 'VERA — Smart Browser Tools, Free Web Games & Deep-Dive Guides',
      heroSubtitle: 'No installs. No mandatory sign-ups. Fast client-side utilities, classic & original strategy games, and fact-checked articles.',
      exploreGuides: 'Explore Guides',
      exploreApps: 'Open Web Apps',
      guidesSectionTitle: 'Featured In-Depth Guides',
      guidesSectionSub: 'Original, fact-checked articles on finance, productivity, web tech & puzzle logic',
      viewAll: 'View All',
      appsSectionTitle: 'Instant Web Apps',
      appsSectionSub: 'Pop-out 450×850 companion apps that run right inside your browser',
      toolsSectionTitle: 'Smart Productivity & Dev Tools',
      toolsSectionSub: 'Processed locally in your browser for privacy and speed',
      gamesSectionTitle: 'Free HTML5 Game Arcade',
      gamesSectionSub: 'Play instantly on desktop and mobile with zero downloads',
      openApp: 'Launch App',
      readGuide: 'Read Guide',
      playNow: 'Play Now',
      launchTool: 'Open Tool',
      trustTitle: 'Built on Editorial Integrity & Privacy-First Engineering',
      trustBody: 'Every guide published on VERA is independently researched, structured for clarity, and reviewed under our published editorial policy. Our client-side utilities keep your text and files on your own device whenever possible.',
    },
    apps: {
      metaTitle: 'Web Apps - Vera Alarm & Vera Bible | VERA',
      metaDescription: 'Launch zero-install pop-out browser apps right beside your workspace: Vera Alarm (timer, Pomodoro, desk clock) and Vera Bible (KJV & parallel reading).',
      hubTitle: 'Instant Web Apps',
      hubSubtitle: 'Zero-install pop-out browser companions built for focused work, daily routines, and calm reading.',
      launchPopup: 'Launch App',
      openGuide: 'Overview',
      alarmName: 'Vera Alarm',
      alarmBadge: 'Focus & Time',
      alarmSummary: 'All-in-one browser alarm, quick preset timers, Pomodoro focus sessions, and warm desk clock.',
      bibleName: 'Vera Bible',
      bibleBadge: 'Reading',
      bibleSummary: 'Swipe through all 66 books in KJV with side-by-side comparison, reading plans, and calm typography.',
      hubInfoTitle: 'About VERA Instant Web Apps',
      hubInfoBody: 'Every VERA web app opens in a compact 450×850 pop-out window or full-screen mode without installation. Your alarm schedules, Pomodoro logs, and reading bookmarks stay locally inside your browser storage for speed and privacy.',
    },
    tools: {
      metaTitle: 'Smart Web Tools - Productivity, Image & Developer Utilities | VERA',
      metaDescription: 'Free browser-based utilities for everyday work and web development: Smart To-Do, QR Studio, Image Resizer, OCR, JSON Formatter, Base64/JWT, SVG Tracer, Calculator, D-Day & Word Counter.',
      hubTitle: 'Smart Web Tools',
      hubSubtitle: 'Privacy-first browser utilities that run locally with zero file uploads required.',
      launchBtn: 'Launch Tool',
      detailsBtn: 'Guide & Specs',
      featuresTitle: 'Key Capabilities',
      tipsTitle: 'Practical Tips',
      relatedTitle: 'More Smart Tools',
      privacyNotice: 'Client-side execution: your inputs and files are processed locally inside your browser session.',
      backToHub: 'All Tools',
      breadcrumbHome: 'Home',
    },
    games: {
      metaTitle: 'Free HTML5 Web Games - Strategy, Puzzle & Arcade | VERA',
      metaDescription: 'Play 12 instant browser games with no downloads: Vera Defense: Steel Front, Sudoku, 2048, Minesweeper, FreeCell, Gomoku, Billiards, Flight Shooter & more.',
      hubTitle: 'Free HTML5 Game Arcade',
      hubSubtitle: 'Crisp, fast-loading original and classic browser games designed for desktop and mobile play.',
      playBtn: 'Play Now',
      detailsBtn: 'How to Play',
      featuresTitle: 'Game Highlights',
      tipsTitle: 'Strategy Tips',
      relatedTitle: 'More Instant Games',
      backToHub: 'All Games',
      breadcrumbHome: 'Home',
    },
    guides: {
      metaTitle: 'In-Depth Guides - Finance, Productivity, Web Tech & Strategy | VERA',
      metaDescription: 'Read original, fact-checked English guides covering compound interest, S&P 500 investing, Eisenhower Matrix, JSON, Base64, SVG, WebP performance, Sudoku X-Wing, and 2048 strategy.',
      hubTitle: 'Knowledge Guides',
      hubSubtitle: 'Original, researched deep-dives across personal finance, productivity, web engineering, and puzzle strategy.',
      allCategories: 'All Topics',
      readArticle: 'Read Article',
      tocTitle: 'Contents',
      factChecked: 'Editorial Fact-Checked',
      editorialTeam: 'VERA Editorial Team',
      publishedLabel: 'Published',
      updatedLabel: 'Updated',
      readTimeLabel: 'Read time',
      shareLabel: 'Copy Link',
      copiedLabel: 'Copied!',
      relatedTitle: 'Recommended Guides',
      backToList: 'Back to Guides',
      homeLabel: 'Home',
      emptySearch: 'No guides match your search query.',
      searchPlaceholder: 'Search titles or topics...',
      verifiedSources: (count) => `${count} reference link${count === 1 ? '' : 's'}`,
      categories: {
        finance: 'Finance & Investing',
        lifestyle: 'Productivity & Life',
        tech: 'Web Tech & Dev',
        game: 'Puzzle & Strategy',
      },
    },
    notFound: {
      title: 'Page Not Found (404)',
      heading: 'We could not find that page',
      body: 'The page may have moved, been removed, or is only available in another regional edition.',
      homeBtn: 'Go Home',
      guidesBtn: 'Browse Guides',
      appsBtn: 'Web Apps',
      contactBtn: 'Contact Us',
    },
  },
  ja: {
    siteName: 'VERA',
    nav: {
      home: 'ホーム',
      apps: 'Webアプリ',
      tools: 'ツール',
      games: 'ゲーム',
      guides: 'ガイド',
      login: 'ログイン',
      signup: '新規登録',
      logout: 'ログアウト',
      mypage: 'マイページ',
      newBadge: 'NEW',
    },
    footer: {
      tagline: 'ブラウザで即座に使える実務ツール、インストール不要のWebゲーム、丁寧に検証された解説ガイドをまとめたポータルです。',
      servicesTitle: '主要コンテンツ',
      toolsTitle: '人気ツール',
      gamesTitle: '無料Webゲーム',
      policiesTitle: '信頼性・ポリシー',
      editorialPolicy: '編集・ファクトチェック方針',
      privacy: 'プライバシーポリシー',
      terms: '利用規約',
      about: 'VERAについて',
      contact: 'お問い合わせ',
      copyright: '© 2026 VERA. All rights reserved.',
      supportLine: '運営: VERA · お問い合わせ: contact@veranex.app',
    },
    home: {
      metaTitle: 'VERA - スマートWebツール・無料HTML5ゲーム・解説ガイド',
      metaDescription: 'QR作成、画像リサイズ、OCR、JSON整形、スマートToDoなどの無料ブラウザツール、インストール不要のHTML5ゲーム、丁寧に検証された解説ガイドを提供します。',
      heroBadge: 'VERA GLOBAL',
      heroTitle: 'VERA — スマートWebツール・無料ゲーム・深掘りガイド',
      heroSubtitle: 'インストール不要・登録不要。ブラウザ内で完結する実用ツール、定番・オリジナルゲーム、専門解説記事。',
      exploreGuides: 'ガイドを読む',
      exploreApps: 'Webアプリを開く',
      guidesSectionTitle: '注目の深掘りガイド',
      guidesSectionSub: '投資・生産性・Web技術・パズル戦略のオリジナル解説記事',
      viewAll: 'すべて見る',
      appsSectionTitle: '便利なWebアプリ',
      appsSectionSub: '作業画面の横に置ける450×850ポップアップアプリ',
      toolsSectionTitle: 'スマート実用・開発ツール',
      toolsSectionSub: 'ブラウザ内ローカル処理で高速・安心',
      gamesSectionTitle: '無料HTML5ゲーム',
      gamesSectionSub: 'PC・スマホで今すぐ遊べるダウンロード不要ゲーム',
      openApp: 'アプリを起動',
      readGuide: '記事を読む',
      playNow: 'プレイする',
      launchTool: 'ツールを開く',
      trustTitle: '編集基準とプライバシー重視の設計',
      trustBody: 'VERAのガイドは公開されている一次資料に基づき独自に執筆・検証されています。各種ブラウザツールは入力データを可能な限り端末内だけで処理し、外部送信を抑えています。',
    },
    apps: {
      metaTitle: 'Webアプリ - ベラアラーム・ベラバイブル | VERA',
      metaDescription: 'インストール不要で作業画面の横に開けるWebアプリ：ベラアラーム（アラーム・タイマー・ポモドーロ・卓上時計）とベラバイブル（聖書KJV/対照閲覧）。',
      hubTitle: '便利なWebアプリ',
      hubSubtitle: '集中作業や毎日の習慣づくりに使える、インストール不要のポップアップ型Webアプリ集です。',
      launchPopup: 'アプリ起動',
      openGuide: '詳細を見る',
      alarmName: 'ベラアラーム',
      alarmBadge: '集中・時間',
      alarmSummary: 'アラーム・ワンクリックタイマー・ポモドーロ・卓上時計のオールインワンWebアプリ。',
      bibleName: 'ベラバイブル',
      bibleBadge: '聖書・黙想',
      bibleSummary: '全66巻のKJV英語聖書・対照閲覧・読書プランを備えたシンプルなWeb聖書。',
      hubInfoTitle: 'VERA Webアプリについて',
      hubInfoBody: '各アプリは450×850のコンパクトなポップアップ窓または全画面で即座に起動します。アラーム設定や集中履歴、読書メモはブラウザのローカルストレージに保存されるため高速かつ安心です。',
    },
    tools: {
      metaTitle: 'スマートWebツール - 生産性・画像・開発ユーティリティ | VERA',
      metaDescription: 'スマートToDo、QR生成、画像リサイズ、OCR、JSON整形、Base64/JWT、SVG変換、関数電卓、D-Day、文字数カウンターをブラウザで無料利用。',
      hubTitle: 'スマートWebツール',
      hubSubtitle: 'サーバー送信を抑え、ブラウザ内で高速処理される無料ユーティリティ一覧。',
      launchBtn: 'ツール起動',
      detailsBtn: '機能・使い方',
      featuresTitle: '主な機能',
      tipsTitle: '活用のヒント',
      relatedTitle: '関連ツール',
      privacyNotice: '入力データや画像はブラウザ内でローカル処理され、サーバーに保存されません。',
      backToHub: 'ツール一覧へ',
      breadcrumbHome: 'ホーム',
    },
    games: {
      metaTitle: '無料HTML5ゲーム - 戦略・パズル・アーケード | VERA',
      metaDescription: 'ベラディフェンス：スチールフロント、数独、2048、マインスイーパー、フリーセル、五目並べ、ビリヤードなど12種の無料ブラウザゲーム。',
      hubTitle: '無料HTML5ゲーム',
      hubSubtitle: 'PCでもスマホでもダウンロード不要で今すぐ遊べるゲームコレクション。',
      playBtn: '今すぐプレイ',
      detailsBtn: 'ルール・攻略',
      featuresTitle: 'ゲームの特長',
      tipsTitle: '攻略のコツ',
      relatedTitle: '他の無料ゲーム',
      backToHub: 'ゲーム一覧へ',
      breadcrumbHome: 'ホーム',
    },
    guides: {
      metaTitle: '解説ガイド - 投資・生産性・Web技術・パズル戦略 | VERA',
      metaDescription: '複利と積立投資、S&P 500、アイゼンハワーマトリクス、JSON、Base64、SVG、WebP最適化、数独X-Wing、2048攻略法など10本の日本語深掘り記事。',
      hubTitle: '知識ガイド',
      hubSubtitle: '資産形成・仕事術・Web開発・パズル戦略をわかりやすく体系化したオリジナル記事集。',
      allCategories: 'すべて',
      readArticle: '読む',
      tocTitle: '目次',
      factChecked: '編集チーム検証済み',
      editorialTeam: 'VERA 編集部',
      publishedLabel: '公開日',
      updatedLabel: '更新日',
      readTimeLabel: '読了目安',
      shareLabel: 'URLコピー',
      copiedLabel: 'コピー完了',
      relatedTitle: 'おすすめ記事',
      backToList: 'ガイド一覧へ',
      homeLabel: 'ホーム',
      emptySearch: '一致するガイドが見つかりませんでした。',
      searchPlaceholder: 'タイトルやキーワードで検索...',
      verifiedSources: (count) => `参考リンク ${count}件`,
      categories: {
        finance: '金融・投資',
        lifestyle: '生産性・生活',
        tech: 'Web技術・開発',
        game: 'パズル・戦略',
      },
    },
    notFound: {
      title: 'ページが見つかりません (404)',
      heading: 'お探しのページが見つかりませんでした',
      body: 'URLが変更・削除されたか、別地域向けのコンテンツである可能性があります。',
      homeBtn: 'ホームへ戻る',
      guidesBtn: 'ガイドを見る',
      appsBtn: 'Webアプリ',
      contactBtn: 'お問い合わせ',
    },
  },
};

export const GLOBAL_TOOL_COPY: Record<'en' | 'ja', Record<string, LocalizedEntityCopy>> = {
  en: {
    'todo-list': {
      name: 'Smart To-Do Planner',
      categoryLabel: 'Productivity',
      summary: 'Prioritize daily tasks with P1–P3 urgency tiers, subtasks, due dates, and built-in Pomodoro focus sessions.',
      description: 'Organize deep work and daily errands using an Eisenhower-inspired priority board. Break big goals into subtasks and run 25-minute focus sprints directly in the browser.',
      features: ['P1–P3 priority levels and due-date countdowns', 'Nested subtask checklists for complex projects', 'Integrated 25-minute Pomodoro timer', 'Instant local persistence with no required login'],
      tips: ['Limit your P1 list to three tasks per day so critical work finishes first.', 'Pair each P1 item with one focused 25-minute sprint before checking messages.'],
    },
    'qr-generator': {
      name: 'QR Code Studio',
      categoryLabel: 'Design & Utility',
      summary: 'Create print-ready PNG and SVG QR codes with custom dots, colors, logos, and error correction levels (L–H).',
      description: 'Generate crisp QR codes for URLs, Wi-Fi, email, and plain text. Tune Reed-Solomon error correction (L, M, Q, H) and contrast ratios so codes scan reliably on screens and print.',
      features: ['Vector SVG and high-DPI PNG export', 'Custom dot shapes, colors, and center logo support', 'Selectable Reed-Solomon ECC levels (L/M/Q/H)', 'Built-in contrast check and quiet-zone margin'],
      tips: ['Use level Q or H whenever embedding a logo inside the QR code.', 'Keep dark foreground modules on a bright background with generous quiet margin.'],
    },
    'image-resizer': {
      name: 'Image Resizer & WebP Converter',
      categoryLabel: 'Image & Media',
      summary: 'Resize, upscale, convert to WebP/JPEG/PNG, and hit target file sizes right inside your browser.',
      description: 'Optimize photos and screenshots for web performance and Core Web Vitals. Process single images or batch ZIP folders locally without uploading private media.',
      features: ['High-quality Lanczos-3 resizing and sharpening', 'Fast conversion between WebP, PNG, and JPEG', 'Target KB compression mode for upload limits', 'Before/after comparison slider and batch ZIP export'],
      tips: ['Convert editorial photos to WebP at 75–85% quality to cut payload size dramatically.', 'Avoid upscaling small screenshots above 2× when crisp text legibility is required.'],
    },
    ocr: {
      name: 'Browser OCR Text Extractor',
      categoryLabel: 'Image & Docs',
      summary: 'Extract editable text from screenshots, photos, and scanned receipts locally via Tesseract WebAssembly.',
      description: 'Convert printed documents and screenshots into selectable text right on your device. Supports multiple language packs with image preprocessing controls for higher accuracy.',
      features: ['100% client-side Tesseract WASM recognition engine', 'Supports Korean, English, Japanese & multilingual packs', 'Paste screenshots directly from clipboard', 'One-click text editing, copy, and download'],
      tips: ['Shoot pages flat under even lighting without glare for best recognition.', 'Crop away cluttered margins so the engine focuses solely on text lines.'],
    },
    'json-formatter': {
      name: 'Pro JSON Formatter & Validator',
      categoryLabel: 'Developer',
      summary: 'Prettify, minify, validate syntax errors, and inspect nested JSON payloads instantly.',
      description: 'Debug API responses and configuration files cleanly in your browser. Detect missing commas, trailing brackets, and invalid quotes with pinpoint error feedback.',
      features: ['Instant Prettify (2/4 spaces) and Minify toggles', 'Real-time syntax validation with clear error locations', 'Upload local JSON files or paste raw API payloads', 'One-click copy and clean collapsible readability'],
      tips: ['Validate JSON before committing config files to catch trailing commas.', 'Use Minify when measuring exact production network payload sizes.'],
    },
    'base64-converter': {
      name: 'Base64 Encoder / Decoder & JWT Inspector',
      categoryLabel: 'Developer',
      summary: 'Encode or decode text and Data URIs safely with full UTF-8 support and inspect JWT headers & payloads.',
      description: 'Convert strings or small assets into Base64 Data URIs and decode Base64Url JWT tokens locally to inspect claims, expiry timestamps, and algorithms without sending secrets over the network.',
      features: ['Bidirectional UTF-8 safe Base64 encode/decode', 'Image-to-Data URI generator for small inline icons', 'Local JWT header and payload decoder', 'Clear syntax feedback on malformed inputs'],
      tips: ['Remember that decoding a JWT only reads its Base64 payload—never paste sensitive production secrets on untrusted tools.', 'Reserve Data URIs for tiny icons under 4 KB to avoid bloating CSS bundles.'],
    },
    'svg-converter': {
      name: 'Vector Studio (Image to SVG)',
      categoryLabel: 'Design & Media',
      summary: 'Trace raster PNG/JPEG logos and sketches into clean, scalable SVG vector paths in the browser.',
      description: 'Turn crisp monochrome or high-contrast graphics into resolution-independent SVG markup. Fine-tune threshold, curve smoothing, and speck removal before exporting.',
      features: ['Threshold slider for clean foreground extraction', 'Curve smoothing and noise suppression controls', 'Live preview alongside clean SVG code copy', 'Direct download as editable .svg files'],
      tips: ['Start with high-contrast black-and-white artwork for the cleanest paths.', 'Increase noise suppression slightly to eliminate tiny stray vector dots.'],
    },
    calculator: {
      name: 'Smart Scientific Calculator',
      categoryLabel: 'Utility',
      summary: 'Switch seamlessly between everyday arithmetic and full scientific functions with DEG/RAD and memory.',
      description: 'Perform daily calculations or trigonometry, logarithms, exponents, and factorials with full keyboard shortcuts and a persistent calculation history strip.',
      features: ['Standard and Scientific keypad modes', 'DEG/RAD toggle and 2nd inverse functions', 'MC/MR/M+/M- memory registers', 'Clickable calculation history for quick reuse'],
      tips: ['Verify DEG vs. RAD mode before computing trigonometric values.', 'Use your physical keyboard Enter, Backspace, and operator keys for speed.'],
    },
    'dday-calc': {
      name: 'D-Day & Milestone Counter',
      categoryLabel: 'Life & Time',
      summary: 'Track countdowns to launches, exams, trips, and anniversaries with Day-1 inclusive or exclusive counting.',
      description: 'Calculate exact days remaining or elapsed between two dates and generate milestone lists (100, 200, 365, and 1,000 days) automatically.',
      features: ['Countdown (D-) and elapsed (D+) date math', 'Toggle between inclusive (Day 1) and exclusive modes', 'Automatic anniversary milestone timeline', 'Instant zero-install date checks'],
      tips: ['Double-check whether your organization counts the start date as Day 1 for project sprints.', 'Pair long-term D-Day dates with weekly checkpoints in Smart To-Do.'],
    },
    'text-checker': {
      name: 'Word & Character Counter',
      categoryLabel: 'Writing',
      summary: 'Measure words, characters (with/without spaces), sentences, and UTF-8 / EUC-KR byte lengths in real time.',
      description: 'Keep essays, cover letters, meta descriptions, and social posts inside exact character and byte limits with instant live statistics as you type.',
      features: ['Real-time character count with and without spaces', 'Word, line, and paragraph counts', 'Exact UTF-8 and EUC-KR byte-length meter', 'Zero server storage for private drafts'],
      tips: ['Target 140–160 characters for clean SEO meta descriptions.', 'Watch byte counts carefully on legacy forms where non-ASCII characters take 2–3 bytes.'],
    },
  },
  ja: {
    'todo-list': {
      name: 'スマートToDoプランナー',
      categoryLabel: '生産性',
      summary: '優先度（P1〜P3）・サブタスク・期限カウントダウン・ポモドーロ集中を1つにまとめたタスク管理ツール。',
      description: 'アイゼンハワーマトリクスの発想で重要タスクを整理し、サブタスク分割と25分ポモドーロタイマーを組み合わせて毎日の作業を確実に完了させます。',
      features: ['P1〜P3の優先度管理と期限D-Day表示', 'サブタスクによる細分化チェックリスト', '25分ポモドーロ集中タイマー内蔵', '登録不要・ブラウザ内ローカル保存'],
      tips: ['1日の最優先（P1）タスクは3件以内に絞ると完了率が大きく向上します。', '通知を切って25分タイマー単位で1つの作業に集中しましょう。'],
    },
    'qr-generator': {
      name: 'QRコードスタジオ',
      categoryLabel: 'デザイン・実用',
      summary: 'ドット形状・カラー・中央ロゴ・誤り訂正レベル（L〜H）を調整し、PNG/SVGで高精細出力。',
      description: 'URLやWi-Fi情報、テキストから印刷品質のQRコードを作成。誤り訂正レベルや余白（クワイエットゾーン）、コントラスト比を調整して読み取り精度を高めます。',
      features: ['拡大しても劣化しないSVGと高解像度PNG出力', 'ドット形状・配色・中央ロゴ埋め込み対応', 'Reed-Solomon誤り訂正レベル（L/M/Q/H）選択', '視認性を保つコントラスト確認機能'],
      tips: ['中央にロゴを入れる場合は誤り訂正レベルQまたはHを推奨します。', '明るい背景に濃い色のコードと十分な余白を確保してください。'],
    },
    'image-resizer': {
      name: '画像リサイズ・WebP変換',
      categoryLabel: '画像・メディア',
      summary: '画像の拡大縮小、WebP/JPEG/PNG変換、目標KB容量への圧縮をブラウザ内で完結。',
      description: 'Webサイト表示速度（Core Web Vitals）やアップロード制限に合わせて画像を最適化。外部送信せず端末内で単体・一括ZIP処理が行えます。',
      features: ['高品質Lanczos-3リサイズとシャープ補正', 'WebP・PNG・JPEGの高速相互変換', '目標KB指定による自動圧縮', '前後比較スライダー＆一括ZIP保存'],
      tips: ['Web掲載用の写真はWebP（品質75〜85%）に変換すると軽量化に効果的です。', '文字を含む画像は極端な拡大を避け、元の鮮明さを保ちましょう。'],
    },
    ocr: {
      name: 'ブラウザOCR文字抽出',
      categoryLabel: '画像・文書',
      summary: 'Tesseract WebAssemblyを使い、スクリーンショットや書類写真から端末内でテキストを抽出。',
      description: '画像内の文字をコピー可能なテキストへ変換します。多言語パック対応・画像前処理オプション付きで、サーバーに保存せず安全に利用できます。',
      features: ['端末内完結のTesseract WASMエンジン', '日本語・英語・韓国語ほか多言語対応', 'クリップボードからの画像貼り付け対応', '抽出テキストの編集・コピー・保存'],
      tips: ['書類は影や反射が入らないよう正面から明るく撮影すると精度が上がります。', '余白や背景を切り抜くと誤認識を大きく減らせます。'],
    },
    'json-formatter': {
      name: 'JSON整形・構文バリデーター',
      categoryLabel: '開発者',
      summary: 'JSONデータの整形・圧縮・構文エラー検出をブラウザ上で瞬時に実行。',
      description: 'APIレスポンスや設定ファイルの構造を見やすく整形し、カンマ抜けや括弧の不一致など構文エラー箇所を即座に特定します。',
      features: ['整形（Prettify）と圧縮（Minify）のワンクリック切替', 'リアルタイム構文チェックとエラー通知', 'ローカルJSONファイル読込・貼り付け対応', '結果をワンクリックでコピー'],
      tips: ['設定ファイルを反映する前に構文チェックを通すとトラブルを防げます。', '転送量を確認したいときはMinifyモードを活用してください。'],
    },
    'base64-converter': {
      name: 'Base64変換・JWT解析ツール',
      categoryLabel: '開発者',
      summary: 'UTF-8対応のBase64エンコード/デコード、Data URI生成、JWTペイロード確認に対応。',
      description: '文字列や小さな画像をBase64/Data URIへ変換し、JWTトークンのヘッダーとペイロードを外部送信なしでローカル確認できます。',
      features: ['UTF-8安全な双方向Base64エンコード/デコード', '軽量アイコン用の画像→Data URI変換', 'JWTヘッダー・ペイロードのローカルデコード', '不正入力に対する分かりやすいエラー表示'],
      tips: ['JWTデコードはあくまで閲覧機能です。本番の機密トークン管理には十分注意してください。', 'Data URIは4KB以下の極小アイコンに留めるのが性能面で有利です。'],
    },
    'svg-converter': {
      name: 'Vector Studio（画像→SVG変換）',
      categoryLabel: 'デザイン・開発',
      summary: 'PNG・JPEGのロゴや線画を、拡大しても劣化しないSVGベクターパスへ変換。',
      description: 'コントラストの高いイラストやロゴをブラウザ内でトレースし、しきい値・曲線補正・ノイズ除去を調整してクリーンなSVGコードを書き出せます。',
      features: ['しきい値調整による鮮明な抽出', '曲線スムージングと微小ノイズ除去', 'プレビューとSVGコードの同時確認', '.svgファイルとして直接ダウンロード'],
      tips: ['白黒のはっきりした元画像を使うと最も滑らかなベクターデータが得られます。', '細かな点が残る場合はノイズ除去値を少し上げてください。'],
    },
    calculator: {
      name: 'スマート電卓（通常・関数）',
      categoryLabel: '実用',
      summary: '日常計算と三角関数・対数・べき乗の関数電卓モードをシームレスに切替。',
      description: 'DEG/RAD切替、逆関数、メモリ機能（MC/MR/M+/M-）、計算履歴の再呼び出しに対応し、キーボード操作でも快適に計算できます。',
      features: ['通常計算・関数電卓の2モード切替', 'DEG/RAD角度モードと2nd逆関数', 'メモリレジスタ（MC/MR/M+/M-）対応', '計算履歴をクリックして再利用'],
      tips: ['三角関数を計算する前にDEG/RADの設定を必ず確認しましょう。', 'テンキーや演算子キーで高速に入力できます。'],
    },
    'dday-calc': {
      name: 'D-Day・記念日カウンター',
      categoryLabel: '生活・時間管理',
      summary: '試験・旅行・記念日までの残り日数や経過日数を自動計算。100日・1年節目も一覧表示。',
      description: '開始日を1日目として数える方式・翌日から数える方式の両方に対応し、目標管理やイベント計画をシンプルに整理できます。',
      features: ['カウントダウン（D-）と経過日数（D+）計算', '初日を含む/含まない基準の切替', '100日・365日・1000日の節目一覧', '登録不要で即座に確認'],
      tips: ['プロジェクト日程は初日カウント基準をチーム内で統一しておくと安心です。', '長期のD-Dayは週間タスクと組み合わせると進捗管理がしやすくなります。'],
    },
    'text-checker': {
      name: '文字数・バイト数カウンター',
      categoryLabel: 'ライティング',
      summary: '文字数（空白込み/除外）・単語数・行数・UTF-8/EUC-KRバイト数をリアルタイム計測。',
      description: 'レポートやエントリーシート、SNS投稿、SEOメタディスクリプションの文字数制限を、入力しながら正確に確認できます。',
      features: ['空白込み・空白除外のリアルタイム文字数', '単語・行数・段落数の同時カウント', 'UTF-8 / EUC-KRバイト数の精密計算', '入力文はサーバー保存なし'],
      tips: ['SEO用の説明文は日本語で80〜120文字前後を目安にすると収まりやすくなります。', '全角文字は2〜3バイトになるため規定フォームではバイト数も確認しましょう。'],
    },
  },
};

export const GLOBAL_GAME_COPY: Record<'en' | 'ja', Record<string, LocalizedEntityCopy>> = {
  en: {
    'steel-front': {
      name: 'Vera Defense: Steel Front',
      categoryLabel: 'Tower Defense',
      summary: 'Cartoon top-down tactical defense with 10 ally units, 5 upgrade tiers, synergy links, and distinct weapon projectiles.',
      description: 'Hold strategic chokepoints across S-Curve and Y-Branch maps against 9 Chrysalis enemy types. Upgrade defenders up to Lv.5, chain fire-line synergies, and call in airstrikes or EMP support.',
      features: ['11–12 tight strategic deploy slots for intense tactics', '5-tier unit upgrades with Lv.4/Lv.5 visual auras', '10 distinct weapon projectiles with impact sync', 'Full English, Japanese & Korean UI support'],
      tips: ['Cluster units orthogonally to activate the Concentrated Fire (+15% attack speed) link.', 'Pair Pyro Breacher and Cryo Warden to trigger armor-shredding Thermal Shock blasts.'],
    },
    sudoku: {
      name: 'Smart Sudoku',
      categoryLabel: 'Logic Puzzle',
      summary: 'Clean classic 9×9 Sudoku with 4 difficulty tiers, pencil notes, undo history, and local statistics.',
      description: 'Train pure deductive reasoning across Easy, Medium, Hard, and Expert grids with smart conflict highlighting, candidate notes, and full English/Japanese/Korean interface support.',
      features: ['4 calibrated difficulty tiers', 'Pencil candidate notes & smart highlights', 'Undo, hints, and local best-time tracking', 'Keyboard & touch friendly layout'],
      tips: ['Start by scanning rows and boxes with the highest digit density for naked singles.', 'Toggle notes early on Hard/Expert puzzles to spot pairs and X-Wing patterns.'],
    },
    '2048': {
      name: '2048 Classic Puzzle',
      categoryLabel: 'Number Puzzle',
      summary: 'Slide and merge matching tiles to reach 2048 and push your endless high score.',
      description: 'Smooth swipe and arrow-key number merging game with clean visuals, undo comfort, and instant restarts on desktop and mobile.',
      features: ['Responsive swipe and arrow-key controls', 'Crisp animated merges and score tracking', 'Zero installs with local best-score saving', 'Quick retry loop for high-score runs'],
      tips: ['Lock your highest tile into one corner and keep the adjacent edge sorted monotonically.', 'Avoid pressing the direction that pulls your anchor tile away from its corner.'],
    },
    minesweeper: {
      name: 'Classic Minesweeper',
      categoryLabel: 'Logic Puzzle',
      summary: 'Deduce mine locations from numeric clues and clear the board with flags and fast chord clicks.',
      description: 'Faithful classic Minesweeper with Beginner, Intermediate, and Expert boards, safe first-click protection, and crisp touch-friendly flag toggling.',
      features: ['Beginner, Intermediate & Expert board sizes', 'Safe opening move guarantee', 'Fast flag toggle mode for mobile players', 'Timer and clear-rate tracking'],
      tips: ['Learn core 1-2-1 and 1-2-2-1 edge patterns to solve borders rapidly without guessing.', 'Flag confirmed mines cleanly so remaining counts highlight safe neighbors immediately.'],
    },
    freecell: {
      name: 'FreeCell Solitaire',
      categoryLabel: 'Card Game',
      summary: 'Open-information classic card puzzle where almost every deal is solvable through planning.',
      description: 'Use four temporary free cells and eight cascades to sort all 52 cards from Ace to King by suit. Zero hidden luck—pure tactical foresight.',
      features: ['All 52 cards visible from the opening move', 'Smart multi-card move calculation', 'Undo support and smooth card animations', 'Works smoothly on portrait and landscape screens'],
      tips: ['Keep as many free cells empty as possible—each open cell doubles your maneuvering power.', 'Uncover low cards (Aces and 2s) early so foundations begin clearing space.'],
    },
    omok: {
      name: 'Omok (Gomoku AI)',
      categoryLabel: 'Board Strategy',
      summary: 'Classic five-in-a-row strategy with Renju forbidden-move awareness and adaptive AI play.',
      description: 'Face a sharp tactical AI on a clean wooden board. Balance offense and defense by building open threes and open fours while blocking opponent threats.',
      features: ['Adaptive AI opponent for casual or tough matches', 'Clear move highlights and last-stone marker', 'Renju-inspired rule awareness', 'Instant rematch with zero ads interrupting play'],
      tips: ['Always block an opponent’s open three immediately before chasing slow setups.', 'Look for intersecting threats (4-3 forks) that force unavoidable wins.'],
    },
    billiards: {
      name: 'Vera Billiards (4-Ball & 3-Cushion)',
      categoryLabel: 'Sports Arcade',
      summary: 'Top-down carom billiards with realistic spin, chalk control, aiming guidelines, and 3-cushion physics.',
      description: 'Master precision angles in both 4-ball and 3-cushion carom modes. Dial in cue-tip english, power curves, and cushion rebounds right in your browser.',
      features: ['Both 4-Ball and 3-Cushion carom modes', '3D cue-tip spin (english) and power gauge', 'Smooth aiming guide and cushion bounce physics', 'Desktop mouse and mobile touch support'],
      tips: ['Test gentle half-tip side spin first to learn how cushions alter rebound angles.', 'Keep your stroke speed consistent when practicing classic 3-cushion diamond lines.'],
    },
    flight: {
      name: 'Vera Flight 1942',
      categoryLabel: 'Arcade Shooter',
      summary: 'Retro vertical arcade shoot-em-up featuring barrel rolls, bombs, upgrades, and boss waves.',
      description: 'Pilot your squadron through escalating sky formations, dodge dense projectile patterns with barrel-roll invulnerability, and upgrade firepower mid-flight.',
      features: ['Classic vertical scrolling arcade action', 'Barrel roll dodge and tactical bomb clearing', 'Power-up drops and multi-stage boss fights', 'Tight touch and keyboard responsiveness'],
      tips: ['Save barrel rolls for dense boss bursts rather than single stray bullets.', 'Stay near the lower-center third to give yourself maximum reaction space.'],
    },
    'vera-pop': {
      name: 'Vera Pop (60s Match-3)',
      categoryLabel: 'Match-3',
      summary: 'Fast 60-second gem-matching arcade built around chain combos, special blocks, and fever bursts.',
      description: 'Swap vibrant gems to trigger cascades, forge explosive special tiles, and enter Hyper Fever mode before the clock hits zero.',
      features: ['Crisp 60-second score-attack rounds', 'Special line/bomb gems and Hyper Fever mode', 'Chain combo multipliers and juicy feedback', 'Instant play on phones and desktops'],
      tips: ['Match near the bottom of the board to trigger more automatic gravity cascades.', 'Save special gems until Fever activates to maximize point multipliers.'],
    },
    submarine: {
      name: 'Vera Submarine (Naval Grid)',
      categoryLabel: 'Tactical Board',
      summary: 'Coordinate-based naval strategy with salvo chains and sonar reconnaissance skills.',
      description: 'Outsmart the enemy fleet on a crisp paper-tactical coordinate grid. Hunt down hidden submarines, earn salvo bonus shots, and deploy sonar sweeps at key moments.',
      features: ['Tactical grid combat with salvo consecutive shots', 'Active sonar scouting skill for breaking stalemates', 'Smart enemy AI placement and targeting', 'Clean high-contrast paper aesthetic'],
      tips: ['Use a checkerboard spacing pattern when searching to avoid wasting shots.', 'Save sonar sweeps until you have narrowed down the largest remaining vessel.'],
    },
    shuttle: {
      name: 'Vera Shuttle',
      categoryLabel: 'Traffic Puzzle',
      summary: 'Clear jam-packed boarding lanes, chain passenger pickups, and handle mystery riders efficiently.',
      description: 'Plan dispatch order carefully to guide color-coded pods out of tight gridlocks without overflowing your boarding bays.',
      features: ['Escalating gridlock logic stages', 'Chain boarding combos and mystery passenger twists', 'Clean visual readability on mobile screens', 'Instant level retries with zero friction'],
      tips: ['Look two steps ahead before dispatching a pod that exposes a blocked color lane.', 'Keep at least one holding slot open whenever mystery riders remain queued.'],
    },
    baseball: {
      name: 'Vera 9-Inning Number Baseball',
      categoryLabel: 'Deduction Game',
      summary: 'Classic Bulls & Cows logic game—crack the secret 3-digit code using Strike and Ball clues.',
      description: 'Test pure elimination logic across quick innings. Read Strikes (right digit & position) and Balls (right digit, wrong position) to solve the code in minimum guesses.',
      features: ['Crisp Strike/Ball visual scoreboard', 'Guess history table for effortless deduction', 'Unlimited quick replay rounds', 'Great warm-up for analytical thinking'],
      tips: ['Start with three distinct digits to maximize information gain on pitch one.', 'When you hit 3 total Strikes+Balls, you already know the exact digit set—only order remains.'],
    },
  },
  ja: {
    'steel-front': {
      name: 'ベラディフェンス：スチールフロント',
      categoryLabel: 'タワーディフェンス',
      summary: '10種の味方ユニット・5段階強化・シナジーリンク・武器別弾道を備えたポップな戦略ディフェンス。',
      description: 'SカーブとY分岐マップの要衝を守り、9種のクリサリス侵攻軍を迎え撃ちます。Lv.5までの強化やシナジー連携、空爆・EMP支援を駆使して防衛線を維持しましょう。',
      features: ['11〜12マスの厳選された戦略配置ポイント', 'Lv.4/Lv.5オーラ演出付きの5段階強化', '10種の武器ごとに異なる弾道・着弾同期', '日本語・英語・韓国語UI完全対応'],
      tips: ['ユニットを上下左右に隣接させると攻撃速度+15%の集中火力リンクが発動します。', '炎と氷の組み合わせで装甲を削る熱衝撃爆発を起こせます。'],
    },
    sudoku: {
      name: 'スマート数独',
      categoryLabel: 'ロジックパズル',
      summary: '4段階の難易度、メモ機能、取り消し履歴、ローカル記録に対応した定番9×9数独。',
      description: '初級・中級・上級・エキスパートまで論理だけで解ける問題を出題。候補メモと重複ハイライトで快適に遊べます。日本語・英語・韓国語UIに対応。',
      features: ['4段階の難易度バランス', '候補メモ（ペンシル）とスマートハイライト', 'やり直し・ヒント・自己ベスト記録', 'PC・スマホどちらでも快適操作'],
      tips: ['まずは数字が多く埋まっている行やブロックからシングル候補を探しましょう。', '難問では早めにメモを入れて隠れペアやX-Wingを見つけやすくします。'],
    },
    '2048': {
      name: '2048 クラシックパズル',
      categoryLabel: '数字パズル',
      summary: '同じ数字をスライドして合成し、2048とさらなるハイスコアを目指す中毒系パズル。',
      description: '滑らかなスワイプ・矢印キー操作と軽快な合体演出で、スキマ時間にすぐ挑戦できる定番ナンバーパズルです。',
      features: ['スワイプ＆キーボード矢印キー対応', '滑らかなアニメーションとスコア保存', 'ダウンロード不要で即プレイ', 'ハイスコア更新を狙いやすい高速リスタート'],
      tips: ['最大の数字は必ず1つの隅に固定し、端の列を大きい順に並べましょう。', '隅の数字を動かしてしまう方向の入力は極力避けるのが鉄則です。'],
    },
    minesweeper: {
      name: 'クラシック・マインスイーパー',
      categoryLabel: 'ロジックパズル',
      summary: '数字ヒントから地雷位置を推理し、すべての安全マスを開く頭脳パズル。',
      description: '初級・中級・上級に対応し、初手の安全保証とスマホでも押しやすい旗モード切替を備えた王道マインスイーパーです。',
      features: ['初級・中級・上級の3サイズ', '初回クリック安全保証', 'モバイル向け旗モード切替', 'タイム・クリア記録管理'],
      tips: ['1-2-1や1-2-2-1などの基本パターンを覚えると推測なしで高速に解けます。', '確定した地雷には素早く旗を立て、残りの数字を読みやすくしましょう。'],
    },
    freecell: {
      name: 'フリーセル・ソリティア',
      categoryLabel: 'カードゲーム',
      summary: '全カードが見える状態で先読みし、ほぼ全盤面クリア可能な奥深いトランプパズル。',
      description: '4つのフリーセルと8列の場札を使って52枚すべてをA〜Kに揃えます。運に頼らない純粋な計画力が試されます。',
      features: ['開始時点から52枚すべてを公開', 'スマートな連続カード移動対応', '取り消し機能となめらかなカード演出', '縦画面・横画面どちらにも最適化'],
      tips: ['空きフリーセルはできるだけ残しておくほど後半の展開が楽になります。', 'Aや2などの小さいカードを早めに解放して組札へ移しましょう。'],
    },
    omok: {
      name: '五目並べ（AI対戦）',
      categoryLabel: 'ボード戦略',
      summary: '連珠ルールを意識した攻防と、手ごたえあるAI対戦が楽しめる定番ボードゲーム。',
      description: '落ち着いた盤面でAIと五目並べ対戦。三や四の連続を作りつつ相手の伸ばし手を正確に防ぐ読み合いが魅力です。',
      features: ['初心者から中級者まで楽しめるAI', '直前の一手ハイライト表示', '連珠ルールを意識した設計', 'テンポよく再戦可能'],
      tips: ['相手の開き三（片側が空いた三）は最優先で止めましょう。', '四三（フォー・スリー）など同時に2方向へ効く形を狙うと有利です。'],
    },
    billiards: {
      name: 'ベラビリヤード（4つ玉・3クッション）',
      categoryLabel: 'スポーツ・アクション',
      summary: 'スピン（撞点）・強さ・クッション反射を再現したトップビューキャロムビリヤード。',
      description: '4つ玉とスリークッションの両モードを搭載。撞点とショットパワーを細かく調整し、美しいラインで連続得点を狙えます。',
      features: ['4つ玉・3クッションの2モード収録', '3D撞点スピン＆パワーゲージ操作', '分かりやすい狙い線とリアルな反射物理', 'マウス・タッチ両対応'],
      tips: ['まずは弱めの横回転から試して、クッション後の角度変化を掴みましょう。', '安定したショット強度を意識するとライン計算が再現しやすくなります。'],
    },
    flight: {
      name: 'ベラフライト 1942',
      categoryLabel: 'シューティング',
      summary: '宙返り回避・ボム・編隊強化・ボス戦を備えた王道縦スクロールシューティング。',
      description: '迫りくる敵編隊と弾幕を宙返り回避でくぐり抜け、アイテムで火力を強化しながらハイスコアを目指します。',
      features: ['爽快なクラシック縦スクロールSTG', '無敵時間の宙返り回避＆緊急ボム', '段階強化パワーアップとボス戦', 'レスポンシブなタッチ/キー操作'],
      tips: ['宙返りは単発弾ではなくボス戦の濃い弾幕に合わせて使うと効果的です。', '自機は画面下部の中央付近を維持すると回避スペースを広く確保できます。'],
    },
    'vera-pop': {
      name: 'ベラポップ（60秒マッチ3）',
      categoryLabel: 'マッチ3パズル',
      summary: '60秒間で連鎖コンボとフィーバーを炸裂させるハイテンポな宝石パズル。',
      description: '宝石を入れ替えて連鎖を起こし、特殊ブロックの爆発とハイパーフィーバーで一気にスコアを伸ばしましょう。',
      features: ['1プレイ60秒の爽快スコアアタック', '特殊ブロック生成＆ハイパーフィーバー', '連鎖コンボ倍率で爽快感抜群', 'スマホ片手操作にも最適'],
      tips: ['盤面の下側で揃えると落下による自動連鎖が起きやすくなります。', '特殊ブロックはフィーバー中に温存して使うと得点が大きく伸びます。'],
    },
    submarine: {
      name: 'ベラサブマリン（海戦座標ゲーム）',
      categoryLabel: 'タクティカル',
      summary: '連続砲撃（サルボ）とソナー索敵スキルを駆使する紙面風海戦推理ゲーム。',
      description: '相手の艦隊配置を座標推理で突き止め、命中後の連続砲撃とソナー偵察で一気に勝負を決めます。',
      features: ['命中時の連続砲撃（サルボ）システム', '膠着を打開するソナー索敵スキル', '手ごたえのあるAI配置と攻撃', '見やすい紙面デザイン'],
      tips: ['序盤は市松模様（1マス飛ばし）で探索すると無駄打ちを減らせます。', 'ソナーは大型艦の候補が絞れたタイミングで使うと最も有効です。'],
    },
    shuttle: {
      name: 'ベラシャトル',
      categoryLabel: '交通パズル',
      summary: '混雑した発車レーンを順番に捌き、乗客の連続搭乗を決める整理パズル。',
      description: '色別ポッドの発車順序を先読みし、待機スロットをパンクさせずにすべての乗客を効率よく送り出しましょう。',
      features: ['歯ごたえある渋滞解除ステージ', '連続搭乗コンボとミステリー乗客ギミック', 'モバイルでも見やすい明快なUI', 'ストレスなく即リトライ可能'],
      tips: ['発車前に2手先を見て、奥の詰まったレーンが開く順番を選びましょう。', 'ミステリー乗客が残っている間は待機枠を最低1つ空けておくと安全です。'],
    },
    baseball: {
      name: 'ベラ 9イニング数字野球',
      categoryLabel: '推理ゲーム',
      summary: 'ストライクとボールのヒントから3桁の秘密の数字を当て抜く王道推理ゲーム。',
      description: '数字と位置が一致すればストライク、数字だけ一致すればボール。履歴表を見ながら最小手数での完全正解を目指しましょう。',
      features: ['分かりやすいS/Bスコア表示', '推論しやすい入力履歴ログ', '何度でも即プレイ可能', 'ロジカルシンキングのウォーミングアップに最適'],
      tips: ['初手は重複なしの異なる3桁を入れて情報量を最大化しましょう。', 'SとBの合計が3になったら数字の組は確定しているので並び替えに集中できます。'],
    },
  },
};
