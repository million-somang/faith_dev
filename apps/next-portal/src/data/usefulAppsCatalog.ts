export type UsefulAppCategory = 'all' | 'time' | 'calc' | 'media';

export interface UsefulAppCategoryOption {
  readonly key: UsefulAppCategory;
  readonly label: string;
}

export const USEFUL_APP_CATEGORIES: readonly UsefulAppCategoryOption[] = [
  { key: 'all', label: '전체' },
  { key: 'time', label: '시간 · 집중' },
  { key: 'calc', label: '계산 · 유틸' },
  { key: 'media', label: '문서 · 이미지' },
];

export interface UsefulAppItem {
  readonly slug: string;
  readonly name: string;
  readonly summary: string;
  readonly category: Exclude<UsefulAppCategory, 'all'>;
  readonly popupUrl: string;
  readonly fullscreenUrl?: string;
  readonly guideHref: string;
  readonly iconClass: string;
  readonly isNew?: boolean;
  readonly keywords: readonly string[];
}

export const USEFUL_APPS_CATALOG: readonly UsefulAppItem[] = [
  {
    slug: 'alarm',
    name: '베라 알람',
    summary: '업무·집중·낮잠·기상 올인원 웹 알람 · 타이머 · 뽀모도로 · 탁상시계',
    category: 'time',
    popupUrl: '/app/alarm/',
    fullscreenUrl: '/app/alarm/?view=fullscreen&quick=1',
    guideHref: '/apps/alarm',
    iconClass: 'fas fa-bell',
    isNew: true,
    keywords: ['알람', '타이머', '뽀모도로', '탁상시계', '파워냅', '수면', '백색소음', 'alarm'],
  },
  {
    slug: 'todo-list',
    name: '스마트 투두(TO-DO)',
    summary: '반복 루틴, 우선순위 정리, 25분 집중 타이머가 결합된 할 일 플래너',
    category: 'time',
    popupUrl: '/app/todo-list/',
    guideHref: '/tools/todo-list',
    iconClass: 'fas fa-list-check',
    keywords: ['투두', '할일', 'todo', '플래너', '루틴', '일정', '집중'],
  },
  {
    slug: 'calculator',
    name: '스마트 다기능 계산기',
    summary: '일반·공학 연산과 수식 히스토리를 바로 띄워 쓰는 웹 계산기',
    category: 'calc',
    popupUrl: '/app/calculator/',
    guideHref: '/apps/calculator',
    iconClass: 'fas fa-calculator',
    keywords: ['계산기', '공학용', '수식', '단위변환', '퍼센트', 'calculator'],
  },
  {
    slug: 'qr-generator',
    name: 'QR 코드 생성기',
    summary: 'URL·와이파이·명함 정보를 고해상도 PNG·SVG QR 코드로 즉시 생성',
    category: 'calc',
    popupUrl: '/app/qr-generator/',
    guideHref: '/tools/qr-generator',
    iconClass: 'fas fa-qrcode',
    keywords: ['qr', '큐알', '와이파이', '명함', '바코드', 'svg', 'png'],
  },
  {
    slug: 'text-checker',
    name: '글자수 · 바이트 세기',
    summary: '자기소개서·원고의 공백 포함/제외 글자수와 UTF-8 바이트 실시간 측정',
    category: 'media',
    popupUrl: '/app/text-checker/',
    guideHref: '/tools/text-checker',
    iconClass: 'fas fa-font',
    keywords: ['글자수', '바이트', '자소서', '원고', '공백', 'text'],
  },
  {
    slug: 'image-resizer',
    name: '이미지 크기 조정 & 변환',
    summary: '서버 업로드 없이 최대 50장 일괄 리사이즈 및 WebP·JPG·PNG 변환',
    category: 'media',
    popupUrl: '/app/image-resizer/',
    guideHref: '/tools/image-resizer',
    iconClass: 'fas fa-image',
    keywords: ['이미지', '리사이즈', '크기조정', 'webp', 'png', 'jpg', '압축', '변환'],
  },
];
