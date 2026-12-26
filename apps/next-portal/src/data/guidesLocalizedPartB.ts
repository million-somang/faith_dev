import type { LocalizedGuideBundle } from './guidesLocalizedPartA';

export const GLOBAL_GUIDES_PART_B: readonly LocalizedGuideBundle[] = [
  {
    slug: 'base64-encoding-principles-and-web-optimization',
    category: 'tech',
    publishedAt: '2026-08-20',
    updatedAt: '2026-12-26',
    en: {
      slug: 'base64-encoding-principles-and-web-optimization',
      category: 'tech',
      categoryLabel: 'Web Tech & Dev',
      title: 'Base64 Encoding & Data URIs: Benefits, Overhead & Safe Use Cases',
      description: 'Understand how Base64 converts binary data into ASCII text, why it adds ~33% size overhead, and when inline Data URIs help or hurt web performance.',
      readTime: '5 min read',
      publishedAt: '2026-08-20',
      updatedAt: '2026-12-26',
      author: 'VERA Technical Lab',
      tags: ['Base64', 'Data URI', 'JWT', 'Web Performance'],
      content: `## How Base64 Turns Binary Bytes into Safe Text

Base64 encodes arbitrary binary data into 64 printable ASCII characters (\`A-Z\`, \`a-z\`, \`0-9\`, \`+\`, \`/\`, plus \`=\` padding). Specified in [RFC 4648](https://www.rfc-editor.org/rfc/rfc4648), it packs every **3 bytes (24 bits)** into **4 ASCII characters (6 bits each)** so binary payloads survive text-only protocols like JSON, email MIME headers, and URLs (via the URL-safe \`-\` / \`_\` alphabet).

## The Exact ~33% Size Penalty

Because 3 input bytes become 4 output characters, Base64 strings are mathematically **~33% larger** than the raw binary file (and slightly larger still when trailing \`=\` padding is required).

- A **2 KB** icon becomes roughly **2.7 KB** as a Data URI.
- A **500 KB** photograph balloons to **~667 KB**, blocking CSS/HTML parsing and preventing independent browser caching.

## When Inline Data URIs Make Sense

- **Good fit:** Tiny UI icons, 1×1 placeholder pixels, or critical inline assets under **2–4 KB** where eliminating an extra HTTP round-trip beats the 33% size tax.
- **Poor fit:** Hero images, large banners, PDFs, or reusable photos—serve those as separate cacheable WebP/AVIF files instead.

## Base64 Is Encoding, Not Encryption

One critical security rule: **anyone can decode Base64 in one millisecond**. For example, the header and payload of a JWT token use Base64Url encoding so clients can read claims—never place passwords or private API keys inside unencrypted Base64 payloads.

Test UTF-8 safe strings, Data URIs, and JWT headers locally with our [Base64 Encoder / Decoder & JWT Inspector](/en/tools/base64-converter).`,
    },
    ja: {
      slug: 'base64-encoding-principles-and-web-optimization',
      category: 'tech',
      categoryLabel: 'Web技術・開発',
      title: 'Base64エンコードとData URIの仕組み：容量増加と適切な使いどころ',
      description: 'バイナリをテキスト化するBase64の原理、約33%膨張する理由、JWTとの関係、Webパフォーマンス面で得をする条件と損をする条件を整理します。',
      readTime: '読了目安 5分',
      publishedAt: '2026-08-20',
      updatedAt: '2026-12-26',
      author: 'VERA 技術ラボ',
      tags: ['Base64', 'Data URI', 'JWT', 'Web高速化'],
      content: `## 3バイトを4文字へ変換するBase64の原理

Base64は任意のバイナリデータを64種類の安全なASCII文字（\`A-Z\`, \`a-z\`, \`0-9\`, \`+\`, \`/\` およびパディング \`=\`）へ変換する方式です。[RFC 4648](https://www.rfc-editor.org/rfc/rfc4648)で定義されており、**3バイト（24ビット）を6ビットずつの4文字**に区切って扱います。これによりJSONやメールヘッダーなどテキスト専用経路でもデータを安全に運べます。

## 必ず発生する「約33%のサイズ増加」

入力3バイトが出力4文字になるため、データ量は原理的に**約1.33倍**へ増加します。

- **2 KB** のアイコン → 約 **2.7 KB**
- **500 KB** の写真 → 約 **667 KB**（さらにHTML/CSS解析を遅らせ、個別キャッシュも効かなくなる）

## Data URIを使うべきケース・避けるべきケース

- **向いている用途：** **2〜4 KB未満**の極小アイコンや単色プレースホルダーなど、HTTPリクエスト削減の利点が容量増加を上回る場面。
- **避けたい用途：** ヒーロー画像・写真・大きなバナー。通常のWebP/PNGファイルとして配信し、ブラウザキャッシュを効かせる方が高速です。

## Base64は暗号化ではない

非常に重要な注意点として、**Base64は誰でも瞬時にデコードできる単なる文字変換**です。JWTトークンのヘッダーやペイロードもBase64Urlで読めるため、パスワードや秘密鍵を平文で入れてはいけません。

ローカル環境でUTF-8文字列やData URI・JWTを確認する際は[Base64変換・JWT解析ツール](/ja/tools/base64-converter)をご利用ください。`,
    },
  },
  {
    slug: 'svg-vector-graphics-optimization-and-clean-code',
    category: 'tech',
    publishedAt: '2026-08-20',
    updatedAt: '2026-12-26',
    en: {
      slug: 'svg-vector-graphics-optimization-and-clean-code',
      category: 'tech',
      categoryLabel: 'Web Tech & Dev',
      title: 'SVG Vector Optimization Guide: Smaller Markup, Crisp Scaling & Security',
      description: 'Learn how to slim down exported SVG files, maintain sharp vector icons at any DPI, and sanitize untrusted SVG markup safely.',
      readTime: '5 min read',
      publishedAt: '2026-08-20',
      updatedAt: '2026-12-26',
      author: 'VERA Technical Lab',
      tags: ['SVG', 'Vector Graphics', 'Frontend', 'Optimization'],
      content: `## Why Clean SVGs Outperform Raster Logos

Unlike PNG or JPEG files composed of fixed pixel grids, SVG (Scalable Vector Graphics) describes shapes with XML paths. A well-built logo renders razor-sharp on both standard monitors and 4K/Retina screens while often weighing under 2 KB.

## Five Steps to Trim Bloated Exported SVGs

Design tools frequently embed editor metadata, hidden layers, and excessive decimal precision. Cleaning them typically cuts file size by 40–70%:

- Remove editor-specific namespaces, comments, and unused \`<defs>\` gradients.
- Always declare a clean \`viewBox="0 0 W H"\` so responsive CSS resizing works predictably.
- Round coordinate decimals to 1–2 places instead of 6–8 digits.
- Merge overlapping shapes and simplify redundant Bézier anchor points.
- Replace inline styles with clean attributes or CSS classes for dark-mode/hover theming.

## Security Note: Sanitize Untrusted SVGs

Because SVG is XML rendered by the browser, uploaded raw SVGs can contain embedded \`<script>\` tags or event handlers (\`onload\`, \`onclick\`). Always sanitize untrusted user-uploaded SVGs before rendering them inline on a web page.

Need to trace a clean PNG logo into scalable vector markup? Try our client-side [Vector Studio (Image to SVG)](/en/tools/svg-converter).`,
    },
    ja: {
      slug: 'svg-vector-graphics-optimization-and-clean-code',
      category: 'tech',
      categoryLabel: 'Web技術・開発',
      title: 'SVGベクター最適化ガイド：軽量マークアップ・高精細表示・安全対策',
      description: 'デザインツールから書き出したSVGの無駄を削る5つの手順、拡大しても滲まないviewBox設計、XSSを防ぐ安全な扱い方を紹介します。',
      readTime: '読了目安 5分',
      publishedAt: '2026-08-20',
      updatedAt: '2026-12-26',
      author: 'VERA 技術ラボ',
      tags: ['SVG', 'ベクター画像', 'フロントエンド', '最適化'],
      content: `## ロゴやアイコンでSVGが圧倒的に強い理由

PNGやJPEGは固定のピクセル格子で画像を表しますが、SVGはXMLベースの図形・曲線パスとして描画します。適切に最適化されたロゴはRetinaなどの高精細ディスプレイでも輪郭がくっきり保たれ、容量も数KB以下に収まります。

## 容量を40〜70%削る5つの最適化手順

- 編集ソフト固有のメタデータ、コメント、未使用の \`<defs>\` を削除する。
- レスポンシブに正しく拡縮できるよう \`viewBox="0 0 W H"\` を明示する。
- 座標の小数点桁数を6〜8桁から1〜2桁へ丸める。
- 重なったシェイプを統合し、不要なベジェ制御点を減らす。
- インラインstyleを整理し、CSS変数やホバー配色に対応させる。

## 信頼できないSVGを扱う際のセキュリティ注意

SVGはブラウザ上で解釈されるXMLのため、外部からアップロードされた生SVGには \`<script>\` やイベント属性が紛れ込むリスクがあります。ページ内へ直接埋め込む場合は必ずサニタイズを行いましょう。

高コントラストなロゴや線画を手元でSVG化したいときは[Vector Studio（画像→SVG変換）](/ja/tools/svg-converter)をご活用ください。`,
    },
  },
  {
    slug: 'webp-image-optimization-and-resizing-performance-guide',
    category: 'tech',
    publishedAt: '2026-11-03',
    updatedAt: '2026-12-26',
    en: {
      slug: 'webp-image-optimization-and-resizing-performance-guide',
      category: 'tech',
      categoryLabel: 'Web Tech & Dev',
      title: 'WebP Image Optimization & Resizing Guide for Faster Core Web Vitals',
      description: 'Cut image payloads by 30–60% with WebP compression, exact display dimensions, explicit aspect ratios, and smart LCP optimization.',
      readTime: '6 min read',
      publishedAt: '2026-11-03',
      updatedAt: '2026-12-26',
      author: 'VERA Technical Lab',
      tags: ['WebP', 'Core Web Vitals', 'LCP', 'Image Optimization'],
      content: `## Why Images Dominate Page Weight and LCP

On content and e-commerce sites, unoptimized hero images are the single most common cause of slow **Largest Contentful Paint (LCP)** scores in [Google Core Web Vitals](https://web.dev/articles/vitals). Serving a 4000×3000 phone photo inside a 600px card forces mobile browsers to download and decode millions of invisible pixels.

## Step 1: Resize to Actual Display Width (2× Max)

Match exported image dimensions to the largest rendered container on your layout. For a 600px content card, exporting at **1200px wide** provides crisp Retina sharpness while eliminating 75–90% of wasted pixel data compared to raw camera exports.

## Step 2: Choose the Right Format & Quality

- **WebP (lossy, quality 75–85):** Best general default for photos, banners, and editorial graphics—typically **25–40% smaller** than JPEG at equal visual quality.
- **WebP (lossless) or PNG:** Use for UI screenshots with sharp typography or exact flat colors.
- **SVG:** Use for logos, icons, and simple geometric illustrations.

## Step 3: Prevent Layout Shift (CLS)

Always set explicit \`width\` and \`height\` attributes (or CSS \`aspect-ratio\`) on every image so browsers reserve exact vertical space before downloads finish.

Convert, resize, and batch-compress photos locally to an exact KB target with our [Image Resizer & WebP Converter](/en/tools/image-resizer).`,
    },
    ja: {
      slug: 'webp-image-optimization-and-resizing-performance-guide',
      category: 'tech',
      categoryLabel: 'Web技術・開発',
      title: 'WebP画像最適化とリサイズ実践ガイド：Core Web Vitalsと表示速度を改善する',
      description: '表示サイズに合わせたリサイズ、WebP圧縮（品質75〜85%）、CLS防止の縦横比指定など、LCPを改善する実務テクニックを解説します。',
      readTime: '読了目安 6分',
      publishedAt: '2026-11-03',
      updatedAt: '2026-12-26',
      author: 'VERA 技術ラボ',
      tags: ['WebP', 'Core Web Vitals', 'LCP', '画像最適化'],
      content: `## 画像がLCPと通信量の大半を占める理由

記事サイトやECサイトにおいて、[Google Core Web Vitals](https://web.dev/articles/vitals)の**LCP（最大コンテンツの描画）**を悪化させる最大の原因は未最適化の大きな画像です。横600pxのカードに4000pxの生写真を読み込むと、見えないピクセルのダウンロードと展開に無駄な時間を使います。

## 手順1：実表示幅の最大2倍以内にリサイズする

まずレイアウト上の最大表示幅に合わせましょう。たとえば横600pxで表示する記事サムネイルなら、**横1200px**あれば高精細ディスプレイでも十分シャープで、元写真よりデータ量を大幅に削減できます。

## 手順2：用途に合うフォーマットと品質を選ぶ

- **WebP（非可逆・品質75〜85）：** 写真や記事ビジュアルの第一選択。同等画質のJPEGより**25〜40%軽量**になることが多い。
- **WebP（可逆）またはPNG：** 文字がくっきりした画面キャプチャやフラット図版向け。
- **SVG：** ロゴ・アイコン・単純な図形向け。

## 手順3：CLS（レイアウトのズレ）を防ぐ

\`<img>\` タグには必ず \`width\`・\`height\` 属性またはCSSの \`aspect-ratio\` を指定し、画像読み込み前に高さ領域を確保しましょう。

端末内完結でリサイズ・WebP変換・目標KB圧縮を行える[画像リサイズ・WebP変換](/ja/tools/image-resizer)をぜひ活用してください。`,
    },
  },
  {
    slug: 'sudoku-advanced-solving-techniques-naked-single-to-x-wing',
    category: 'game',
    publishedAt: '2026-08-20',
    updatedAt: '2026-12-26',
    en: {
      slug: 'sudoku-advanced-solving-techniques-naked-single-to-x-wing',
      category: 'game',
      categoryLabel: 'Puzzle & Strategy',
      title: 'Sudoku Solving Techniques: From Naked Singles to X-Wing Logic',
      description: 'Master structured logical deduction in 9×9 Sudoku—no guessing required. Learn Naked/Hidden Singles, Pointing Pairs, Naked Pairs, and X-Wing elimination.',
      readTime: '6 min read',
      publishedAt: '2026-08-20',
      updatedAt: '2026-12-26',
      author: 'VERA Puzzle Strategy Lab',
      tags: ['Sudoku', 'Logic Puzzle', 'X-Wing', 'Strategy'],
      content: `## Start with Systematic Scanning (Singles)

Every clean Sudoku solve begins with **Naked Singles** (a cell with only one legal candidate left) and **Hidden Singles** (a digit that can appear in only one cell inside a row, column, or 3×3 box). Focus on the densest bands first before scattering your gaze across the board.

## Level Up with Box-Line Reduction & Pointing Pairs

When all remaining candidates for a digit inside a 3×3 box lie strictly on a single row or column, that digit *must* live somewhere in that box along that line—so you can safely erase that digit from every other cell in the same row or column outside the box.

## Naked Pairs & Triples

If two cells in the same row, column, or box contain the exact same pair of candidates—say \`{3, 7}\`—then those two digits are locked into those two cells. Eliminate \`3\` and \`7\` from every other cell in that shared unit to unlock immediate singles.

## Spotting the Classic X-Wing Pattern

An **X-Wing** occurs when a single digit has **only two possible columns** in **two different rows**, and those columns line up vertically to form a rectangle. Because the digit must occupy opposite corners of the rectangle, you can safely delete that digit from all other cells inside those two columns!

Practice spotting these patterns with pencil notes enabled in [Smart Sudoku](/en/game/sudoku).`,
    },
    ja: {
      slug: 'sudoku-advanced-solving-techniques-naked-single-to-x-wing',
      category: 'game',
      categoryLabel: 'パズル・戦略',
      title: '数独（ナンプレ）上級攻略法：シングル候補からX-Wingまでの論理手順',
      description: '勘に頼らず論理だけで9×9数独を解き切るための基本〜上級テクニック（隠れシングル・ポインティングペア・ネイキッドペア・X-Wing）を解説します。',
      readTime: '読了目安 6分',
      publishedAt: '2026-08-20',
      updatedAt: '2026-12-26',
      author: 'VERA パズル戦略ラボ',
      tags: ['数独', 'ナンプレ', 'X-Wing', 'ロジックパズル'],
      content: `## まずはシングル候補を確実に拾う

数独の基本は、**ネイキッドシングル**（そのマスに入る候補が1つだけ）と、**ヒドゥンシングル**（行・列・3×3ブロック内で特定の数字が入るマスが1か所だけ）を丁寧に埋めることです。まずは数字が多く並んでいる行やブロックからスキャンしましょう。

## ボックスとラインの交差点を読む（ポインティングペア）

ある3×3ブロック内で特定の数字の候補がすべて同じ1行（または1列）だけに並んでいる場合、その行（列）のブロック外から同じ数字の候補をすべて消去できます。中級問題を一気に動かす強力な手筋です。

## ネイキッドペアで不要な候補を削る

同じ行・列・ブロックの中で2つのマスがまったく同じ2候補（例：\`{3, 7}\`）しか持たない場合、その2つの数字はその2マスで確定占有されます。他のマスから\`3\`と\`7\`を削除すると、隠れていたシングルが現れます。

## 難問を切り開くX-Wingパターン

**X-Wing**は、ある数字が入る候補マスが**2つの異なる行のそれぞれで同じ2列のみ**に現れ、4マスが長方形を作っている形です。対角の組のどちらかに必ずその数字が入るため、その2列の他のマスから同じ候補数字を安全に消去できます。

メモ機能を活用しながら[スマート数独](/ja/game/sudoku)でぜひ実践してみてください。`,
    },
  },
  {
    slug: '2048-tile-puzzle-strategy-corner-method',
    category: 'game',
    publishedAt: '2026-08-20',
    updatedAt: '2026-12-26',
    en: {
      slug: '2048-tile-puzzle-strategy-corner-method',
      category: 'game',
      categoryLabel: 'Puzzle & Strategy',
      title: '2048 Tile Puzzle Strategy: The Corner Anchor Method Explained',
      description: 'Reach 2048 consistently by locking your largest tile in one corner, keeping edges monotonically ordered, and recovering cleanly from forced moves.',
      readTime: '5 min read',
      publishedAt: '2026-08-20',
      updatedAt: '2026-12-26',
      author: 'VERA Puzzle Strategy Lab',
      tags: ['2048', 'Puzzle Strategy', 'Corner Method', 'High Score'],
      content: `## Rule #1: Lock Your Highest Tile in One Corner

Random swiping fills the 4×4 board rapidly and traps large tiles between small \`2\`s and \`4\`s. Instead, pick **one corner**—for example, the bottom-left—and commit to **two primary directions** (Down and Left) plus one secondary direction (Right).

- **Avoid pressing Up** unless the entire leftmost column is completely locked or you have zero legal alternatives.
- Keeping your largest tile anchored protects clean merging chains toward 2048 and 4096.

## Build a Monotonic "Snake" Chain

Keep your bottom row sorted strictly in descending order from your anchor corner (e.g., \`512 → 256 → 128 → 64\`). When the next row wraps neatly back above the \`64\`, a single merge cascades cleanly all the way down the chain into a \`1024\` tile.

## How to Recover If Your Anchor Row Fills Up

Never press Up blindly the moment a row gets stuck. First try sliding Right or Left to free an empty tile *away* from the corner. If you truly must press Up, immediately fill the bottom-left slot with your anchor tile on the very next Down swipe before a random \`2\` spawns underneath it.

Test the corner snake method right now in [2048 Classic Puzzle](/en/game/2048).`,
    },
    ja: {
      slug: '2048-tile-puzzle-strategy-corner-method',
      category: 'game',
      categoryLabel: 'パズル・戦略',
      title: '2048パズル攻略の王道：最大タイルを隅に固定するコーナー法',
      description: '2048を安定して達成するための「隅固定ルール」「単調増加チェーン（スネーク配置）」「詰まり回避とリカバリー手順」を解説します。',
      readTime: '読了目安 5分',
      publishedAt: '2026-08-20',
      updatedAt: '2026-12-26',
      author: 'VERA パズル戦略ラボ',
      tags: ['2048', 'パズル攻略', 'コーナー法', 'ハイスコア'],
      content: `## 鉄則1：最大タイルを1つの隅に絶対固定する

4方向をランダムに操作すると、大きなタイルの間に\`2\`や\`4\`が挟まってすぐ詰まってしまいます。まずは固定する隅（例：**左下**）を1つ決め、普段使う方向を**「下」と「左」**の2方向（補助で「右」）に限定しましょう。

- **「上」は原則禁止**にし、どうしても動かせない状況だけ例外として使います。
- 最大タイルを隅に縛り付けることで、合体ルートが常にシンプルに保たれます。

## 降順スネークチェーンを育てる

固定した下の行を大きい順（例：\`512 → 256 → 128 → 64\`）に並べ、折り返して2段目に次の小さなタイルを繋げます。この形を作ると、1回の合体が連鎖して一気に\`1024\`や\`2048\`へ伸びます。

## どうしても「上」を押すしかないときのリカバリー

下の行が埋まったとき、焦って「上」を押す前にまず「右」で合体余地が作れないか確認します。本当に「上」を使う必要がある場合は、直後に新しい\`2\`が左下へ湧かないよう、すぐ「下」で元の隅へ戻す意識が重要です。

[2048 クラシックパズル](/ja/game/2048)でぜひコーナー法を試してみてください。`,
    },
  },
];
