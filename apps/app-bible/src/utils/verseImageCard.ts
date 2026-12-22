import type { BiblePaperTheme, BibleTranslationMode } from '../types/bible';

export interface VerseImageCardParams {
  readonly krName: string;
  readonly enName: string;
  readonly chapter: number;
  readonly verse: number;
  readonly krText: string;
  readonly enText: string;
  readonly translation: BibleTranslationMode;
  readonly theme: BiblePaperTheme;
}

const THEME_PALETTE: Record<
  BiblePaperTheme,
  { readonly bg: string; readonly card: string; readonly border: string }
> = {
  'warm-beige': { bg: '#FAF8F5', card: '#FFFFFF', border: '#EBE6DD' },
  'cream-paper': { bg: '#F7F4EE', card: '#FFFDF9', border: '#E4DEC9' },
  'clean-white': { bg: '#FFFFFF', card: '#FFFFFF', border: '#EBE6DD' },
};

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  splitByChar: boolean
): string[] {
  const lines: string[] = [];
  if (splitByChar) {
    let current = '';
    for (const ch of text) {
      const test = current + ch;
      if (ctx.measureText(test).width > maxWidth && current.length > 0) {
        lines.push(current.trimEnd());
        current = ch === ' ' ? '' : ch;
      } else {
        current = test;
      }
    }
    if (current.trim().length > 0) lines.push(current.trim());
    return lines;
  }

  const words = text.split(/\s+/);
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current.length > 0) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current.length > 0) lines.push(current);
  return lines;
}

export async function renderVerseCardPng(params: VerseImageCardParams): Promise<Blob> {
  const width = 960;
  const palette = THEME_PALETTE[params.theme];

  const tempCanvas = document.createElement('canvas');
  const tempCtx = tempCanvas.getContext('2d');
  if (!tempCtx) {
    throw new Error('캔버스 컨텍스트를 생성할 수 없습니다.');
  }

  const showKr = params.translation === 'kr' || params.translation === 'parallel';
  const showEn = params.translation === 'en' || params.translation === 'parallel';
  const innerWidth = 760;

  tempCtx.font = '600 34px "Pretendard Variable", Pretendard, sans-serif';
  const krLines = showKr ? wrapCanvasText(tempCtx, params.krText, innerWidth, true) : [];

  tempCtx.font = '400 24px "Pretendard Variable", Pretendard, sans-serif';
  const enLines = showEn ? wrapCanvasText(tempCtx, params.enText, innerWidth, false) : [];

  const krHeight = krLines.length * 54;
  const enHeight = enLines.length * 38;
  const gapBetween = showKr && showEn ? 40 : 0;
  const contentHeight = krHeight + gapBetween + enHeight;
  const height = Math.max(960, 420 + contentHeight);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('캔버스 2D 컨텍스트 초기화에 실패했습니다.');
  }

  // Outer paper background
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle dot pattern
  ctx.fillStyle = '#EBE6DD';
  for (let x = 24; x < width; x += 28) {
    for (let y = 24; y < height; y += 28) {
      ctx.fillRect(x, y, 2, 2);
    }
  }

  // Card frame
  const cardX = 56;
  const cardY = 56;
  const cardW = width - 112;
  const cardH = height - 112;
  const radius = 24;

  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, radius);
  ctx.fillStyle = palette.card;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = palette.border;
  ctx.stroke();

  // Top indigo bar inside card
  ctx.fillStyle = '#4F46E5';
  ctx.beginPath();
  ctx.roundRect(cardX + 44, cardY + 44, 68, 8, 4);
  ctx.fill();

  // Verse reference header
  ctx.fillStyle = '#4F46E5';
  ctx.font = '700 22px "Pretendard Variable", Pretendard, sans-serif';
  ctx.fillText(
    `${params.krName} ${params.chapter}장 ${params.verse}절`,
    cardX + 44,
    cardY + 98
  );

  ctx.fillStyle = '#6C655B';
  ctx.font = '600 18px "Pretendard Variable", Pretendard, sans-serif';
  ctx.fillText(
    `${params.enName.toUpperCase()} ${params.chapter}:${params.verse}`,
    cardX + 44,
    cardY + 130
  );

  // Hairline divider
  ctx.strokeStyle = '#EBE6DD';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cardX + 44, cardY + 158);
  ctx.lineTo(cardX + cardW - 44, cardY + 158);
  ctx.stroke();

  let cursorY = cardY + 220;

  if (showKr) {
    ctx.fillStyle = '#2D2A26';
    ctx.font = '600 34px "Pretendard Variable", Pretendard, sans-serif';
    for (const line of krLines) {
      ctx.fillText(line, cardX + 44, cursorY);
      cursorY += 54;
    }
  }

  if (showKr && showEn) {
    cursorY += 20;
  }

  if (showEn) {
    ctx.fillStyle = '#6C655B';
    ctx.font = '400 24px "Pretendard Variable", Pretendard, sans-serif';
    for (const line of enLines) {
      ctx.fillText(line, cardX + 44, cursorY);
      cursorY += 38;
    }
  }

  // Footer hairline + watermark
  const footerY = cardY + cardH - 68;
  ctx.strokeStyle = '#EBE6DD';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cardX + 44, footerY);
  ctx.lineTo(cardX + cardW - 44, footerY);
  ctx.stroke();

  ctx.fillStyle = '#2D2A26';
  ctx.font = '700 19px "Pretendard Variable", Pretendard, sans-serif';
  ctx.fillText('Vera Bible · VeraNex', cardX + 44, footerY + 38);

  ctx.fillStyle = '#6C655B';
  ctx.font = '500 17px "Pretendard Variable", Pretendard, sans-serif';
  const domainText = 'veranex.app/apps/bible';
  const domainWidth = ctx.measureText(domainText).width;
  ctx.fillText(domainText, cardX + cardW - 44 - domainWidth, footerY + 38);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('말씀 이미지 생성에 실패했습니다.'));
        return;
      }
      resolve(blob);
    }, 'image/png');
  });
}

export async function shareOrDownloadVersePng(
  params: VerseImageCardParams
): Promise<'shared' | 'downloaded'> {
  const blob = await renderVerseCardPng(params);
  const fileName = `vera-bible-${params.enName.toLowerCase().replace(/\s+/g, '-')}-${params.chapter}-${params.verse}.png`;
  const file = new File([blob], fileName, { type: 'image/png' });

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        title: `${params.krName} ${params.chapter}장 ${params.verse}절 — 베라 바이블`,
        text: params.krText,
        files: [file],
      });
      return 'shared';
    } catch {
      // fallback to download if user dismissed share sheet or browser rejected file share
    }
  }

  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
  return 'downloaded';
}
