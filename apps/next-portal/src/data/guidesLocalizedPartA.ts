import type { GuideArticle } from './guidesData';
import type { NonDefaultLocale } from '@/i18n/config';

export type RawLocalizedGuideArticle = Omit<
  GuideArticle,
  'categoryColor' | 'summary' | 'tableOfContents'
> & {
  readonly summary?: string;
  readonly categoryColor?: string;
  readonly tableOfContents?: { id: string; title: string }[];
};

export interface LocalizedGuideBundle {
  readonly slug: string;
  readonly category: GuideArticle['category'];
  readonly publishedAt: string;
  readonly updatedAt: string;
  readonly en: RawLocalizedGuideArticle;
  readonly ja: RawLocalizedGuideArticle;
}

export const GLOBAL_GUIDES_PART_A: readonly LocalizedGuideBundle[] = [
  {
    slug: 'magic-of-compound-interest-and-dollar-cost-averaging',
    category: 'finance',
    publishedAt: '2026-08-15',
    updatedAt: '2026-12-26',
    en: {
      slug: 'magic-of-compound-interest-and-dollar-cost-averaging',
      category: 'finance',
      categoryLabel: 'Finance & Investing',
      title: 'The Power of Compound Interest and Dollar-Cost Averaging: Building Long-Term Wealth',
      description: 'Understand the exact math behind compounding, the Rule of 72, and why steady dollar-cost averaging outperforms emotional market timing over long horizons.',
      readTime: '6 min read',
      publishedAt: '2026-08-15',
      updatedAt: '2026-12-26',
      author: 'VERA Financial Research Team',
      tags: ['Compound Interest', 'DCA', 'Investing', 'Personal Finance'],
      content: `## Why Time Beats Timing in Long-Term Investing

Compound interest works by generating returns not only on your original principal, but also on every previously earned return. Over short spans of one or two years, the curve feels almost flat. Over ten, twenty, or thirty years, the curve turns sharply upward because growth scales proportionally to your accumulated balance.

The standard future-value formula for a lump sum invested at annual rate **r** compounded annually for **n** years is **FV = PV × (1 + r)^n**. Even small differences in annual return create dramatic gaps after two decades: $10,000 compounding at 5% reaches $26,533 after 20 years, whereas 8% grows to $46,610.

## Estimating Doubling Time with the Rule of 72

When evaluating savings accounts, bonds, or broad equity indices, the Rule of 72 offers an immediate mental estimate: divide **72** by the annual percentage return to approximate how many years it takes to double your capital.

- **At 3% annual return:** roughly **24 years** to double.
- **At 6% annual return:** roughly **12 years** to double.
- **At 8% annual return:** roughly **9 years** to double.
- **At 10% annual return:** roughly **7.2 years** to double.

While exact compounding uses logarithms (**ln(2) / ln(1 + r)**), the Rule of 72 remains accurate within a fraction of a year across typical returns between 4% and 12%.

## How Dollar-Cost Averaging Reduces Behavioral Risk

Dollar-cost averaging (DCA) means investing a fixed amount on a set schedule—weekly, biweekly, or monthly—regardless of headlines or short-term price swings. When prices fall, your fixed contribution automatically buys more shares; when prices rise, it buys fewer shares.

This discipline eliminates the hardest failure mode for individual investors: sitting in cash during selloffs and buying aggressively after rallies. According to historical broad-market studies from sources such as [Vanguard Research](https://investor.vanguard.com/), consistent long-term participation paired with low fees and automatic reinvestment captures the vast majority of market wealth creation.

## Practical Checklist Before Starting

- Build an emergency cash reserve (3–6 months of core expenses) so market drawdowns never force you to sell investments at a loss.
- Minimize annual fund expense ratios and unnecessary trading commissions—every 0.5% saved compounds back into your future balance.
- Enable automatic dividend reinvestment (DRIP) so cash payouts immediately purchase additional compounding shares.
- Review asset allocation once or twice per year rather than reacting to daily market noise.

*Note: This article is educational only and does not constitute personalized financial or tax advice.*`,
    },
    ja: {
      slug: 'magic-of-compound-interest-and-dollar-cost-averaging',
      category: 'finance',
      categoryLabel: '金融・投資',
      title: '複利の力とドルコスト平均法の基礎：長期で資産を育てる仕組み',
      description: '複利計算の数式、72の法則、そして感情に左右されない積立投資（ドルコスト平均法）が長期の資産形成に強い理由を解説します。',
      readTime: '読了目安 6分',
      publishedAt: '2026-08-15',
      updatedAt: '2026-12-26',
      author: 'VERA 金融リサーチチーム',
      tags: ['複利', 'ドルコスト平均法', '積立投資', '資産形成'],
      content: `## 長期投資で「タイミング」より「時間」が効く理由

複利とは、元本だけでなくそれまでに得た利息やリターンにも再びリターンが生まれる仕組みです。最初の1〜2年は伸びが緩やかに見えますが、10年・20年と続けるほど雪だるま式に増加ペースが加速します。

年率リターン **r**、運用年数 **n** の将来価値は **FV = PV × (1 + r)^n** で表せます。たとえば100万円を20年間運用した場合、年率3%では約181万円ですが、年率7%なら約387万円と2倍以上の差が生まれます。

## 72の法則で「2倍になる年数」を暗算する

金融商品やインデックス投資の目安を素早く比較したいときは、**72 ÷ 年率（%）**で元本がおよそ2倍になる年数を求められます。

- **年率3%の場合：** 約 **24年**
- **年率6%の場合：** 約 **12年**
- **年率8%の場合：** 約 **9年**
- **年率10%の場合：** 約 **7.2年**

厳密には対数計算を用いますが、一般的な4〜12%の範囲であれば日常判断として十分な精度で機能します。

## ドルコスト平均法が感情のブレを抑える

ドルコスト平均法（定額積立）は、価格が高いか安いかを予測せず、毎月同じ金額で定期的に買い付ける手法です。価格が下がった局面では多くの口数を、上がった局面では少ない口数を自動的に購入するため、平均取得単価を平準化できます。

[金融庁の投資基礎資料](https://www.fsa.go.jp/)でも強調されているように、長期・積立・分散を習慣化し、低コストな商品を選び続けることが、個人投資家にとって再現性の高い王道です。

## 始める前に確認したい4つの習慣

- 生活防衛資金（生活費の3〜6か月分）を現金で確保し、下落局面で慌てて売却しない体制を作る。
- 信託報酬や売買手数料を徹底的に抑える。年0.5%の差も20年単位では大きな差になる。
- 分配金は可能な限り再投資し、複利の回転数を落とさない。
- 毎日の値動きを追いかけるのではなく、年1〜2回のリバランスに留める。

※本記事は一般的な情報提供を目的としており、特定の金融商品の売買を推奨するものではありません。`,
    },
  },
  {
    slug: 'sp500-index-fund-dollar-investing-principles',
    category: 'finance',
    publishedAt: '2026-08-18',
    updatedAt: '2026-12-26',
    en: {
      slug: 'sp500-index-fund-dollar-investing-principles',
      category: 'finance',
      categoryLabel: 'Finance & Investing',
      title: 'S&P 500 Index Investing Principles: Why Broad, Low-Cost Exposure Works',
      description: 'Learn how market-cap-weighted S&P 500 index funds work, why low expense ratios matter, and how international investors think about currency and diversification.',
      readTime: '6 min read',
      publishedAt: '2026-08-18',
      updatedAt: '2026-12-26',
      author: 'VERA Financial Research Team',
      tags: ['S&P 500', 'Index Funds', 'ETF', 'Diversification'],
      content: `## What the S&P 500 Actually Measures

The S&P 500 tracks 500 leading U.S. publicly traded companies across technology, healthcare, financials, consumer goods, and industrials, weighted by free-float market capitalization. Maintained by [S&P Dow Jones Indices](https://www.spglobal.com/spdji/en/indices/equity/sp-500/), the index automatically rebalances as companies grow or shrink—strong winners gain weight while struggling firms eventually drop out.

Because individual stock picking carries sharp company-specific risk, broad index ownership lets long-term investors participate in corporate earnings growth across an entire economy in a single ticker.

## Why Expense Ratios Matter More Than Predictions

Actively managed funds charge higher annual fees to pay research teams and cover frequent trading. Over long periods, high fees create a guaranteed drag relative to a low-cost benchmark. Comparing two funds with identical gross returns of 7.5% over 25 years:

- **0.03% index ETF:** preserves nearly the full compounding stream.
- **1.00% active fee:** surrenders more than **20% of potential ending wealth** solely to fees.

This mathematical certainty is why index investing emphasizes keeping costs near zero, automating deposits, and holding through full market cycles.

## Currency Exposure and Rebalancing for Global Investors

Investors living outside the United States hold both the underlying equity return and the USD exchange-rate movement. Over short quarters, currency swings can amplify volatility; over multi-decade windows, productive corporate assets historically drive the bulk of total return.

- Decide whether you want unhedged USD exposure (often acts as a partial cushion during global downturns) or hedged exposure for shorter horizons.
- Combine equities with cash or high-grade bonds aligned with your drawdown tolerance.
- Avoid concentrating 100% of your net worth in a single sector—even inside the S&P 500, check top-10 holding weights periodically.

*Note: Past performance never guarantees future results. Always verify tax reporting rules in your country of residence.*`,
    },
    ja: {
      slug: 'sp500-index-fund-dollar-investing-principles',
      category: 'finance',
      categoryLabel: '金融・投資',
      title: 'S&P 500インデックス投資の原則：低コスト・分散・長期保有の強み',
      description: '時価総額加重平均の仕組み、信託報酬が長期リターンに与える影響、為替リスクとの向き合い方をわかりやすく整理します。',
      readTime: '読了目安 6分',
      publishedAt: '2026-08-18',
      updatedAt: '2026-12-26',
      author: 'VERA 金融リサーチチーム',
      tags: ['S&P 500', 'インデックス投資', 'ETF', '分散投資'],
      content: `## S&P 500が自動的に新陳代謝する仕組み

S&P 500は[S&Pダウ・ジョーンズ・インデックス](https://www.spglobal.com/spdji/en/indices/equity/sp-500/)が算出する、米国を代表する主要約500社で構成された株価指数です。浮動株調整後の時価総額加重型であるため、成長企業の比率は自然と高まり、競争力を失った企業は入れ替えルールによって除外されます。

個別株投資では決算1つで大きく下落するリスクがありますが、指数連動ファンドなら1本でテクノロジー・ヘルスケア・金融・消費財など幅広い産業に分散投資できます。

## 予測より確実に効く「低コスト」の威力

同じ運用成績でも、毎年かかる信託報酬の差は20〜30年の複利で大きな開きを生みます。たとえばグロス年率7.5%で25年間運用した場合:

- **信託報酬0.03%の低コストETF：** リターンの大半が手元に残る。
- **信託報酬1.00%のアクティブ投信：** 手数料だけで**最終資産の2割以上を失う**計算になる。

将来の相場を正確に当てることは困難ですが、手数料を下げることは投資家が自分で100%コントロールできる確実な最適化です。

## 日本・海外投資家が意識したい為替とリスク管理

日本円や他通貨で生活する投資家がS&P 500に投資する場合、株式の値動きに加えて米ドル為替の変動が損益に加わります。

- **長期保有なら為替ヘッジなしの選択も多い：** 為替ヘッジには短期金利差に応じたコストがかかるため、長期投資ではコスト負担に注意する。
- **現金・債券とのバランスを維持：** 株式が30〜40%下落しても生活に影響が出ない配分にする。
- **上位構成銘柄の偏りを確認：** 時価総額加重では大型テック企業の比率が高くなりやすい点も理解しておく。

※過去のパフォーマンスは将来の結果を保証するものではありません。税制はお住まいの国の最新規定をご確認ください。`,
    },
  },
  {
    slug: 'd-day-time-management-and-goal-setting-guide',
    category: 'lifestyle',
    publishedAt: '2026-08-22',
    updatedAt: '2026-12-26',
    en: {
      slug: 'd-day-time-management-and-goal-setting-guide',
      category: 'lifestyle',
      categoryLabel: 'Productivity & Life',
      title: 'D-Day Countdown Planning: Turning Long Deadlines into Daily Action',
      description: 'Use backward scheduling, milestone anchoring, and inclusive/exclusive date math to finish exams, product launches, and personal projects calmly.',
      readTime: '5 min read',
      publishedAt: '2026-08-22',
      updatedAt: '2026-12-26',
      author: 'VERA Productivity Lab',
      tags: ['Time Management', 'D-Day', 'Goal Setting', 'Planning'],
      content: `## Why Far-Off Deadlines Feel Invisible

Human planning suffers from the planning fallacy: when a deadline sits 90 days away, it feels abundant, so urgent low-value tasks quietly consume the first 60 days. Tracking a concrete **D-Day countdown** makes remaining time tangible every single morning.

## Backward Scheduling from the Finish Line

Instead of asking "What should I do today?", begin at **D-0** and step backward in realistic blocks:

- **D-0 (Launch / Exam Day):** Zero new features or heavy cramming—only verification and rest.
- **D-7 (Buffer Week):** Reserve the final week strictly for review, QA, and unexpected delays.
- **D-30 (Core Completion):** Finish the main draft, core study syllabus, or minimum viable product.
- **D-60 (Midpoint Check):** Confirm 40–50% real output is complete; cut scope early if behind.

Adding a visible buffer between D-7 and D-0 protects quality when life inevitably interrupts your calendar.

## Day-1 Inclusive vs. Exclusive Counting

One common source of schedule confusion is whether the starting date counts as **Day 1** or **Day 0**:

- **Exclusive (difference mode):** Jan 1 to Jan 10 equals **9 days** remaining—standard for deadlines and travel countdowns.
- **Inclusive (Day-1 mode):** Jan 1 to Jan 10 equals **10 days** inclusive—common for sprint durations and 100-day habit streaks.

Use our [D-Day & Milestone Counter](/en/tools/dday-calc) to toggle both conventions cleanly and generate 100-day or 365-day checkpoints in seconds.

## Keep Your Countdown Actionable

A countdown works only when tied to a daily input. Pair each active D-Day with one concrete next action inside your [Smart To-Do Planner](/en/tools/todo-list) and protect 25-minute focus blocks with [Vera Alarm](/en/apps/alarm).`,
    },
    ja: {
      slug: 'd-day-time-management-and-goal-setting-guide',
      category: 'lifestyle',
      categoryLabel: '生産性・生活',
      title: 'D-Day逆算スケジューリング：遠い締切を行動に変える目標管理術',
      description: '試験・資格・プロジェクトの締切から逆算し、バッファ確保と節目管理で無理なく達成するD-Day活用法を解説します。',
      readTime: '読了目安 5分',
      publishedAt: '2026-08-22',
      updatedAt: '2026-12-26',
      author: 'VERA 生産性ラボ',
      tags: ['時間管理', 'D-Day', '目標設定', '逆算スケジュール'],
      content: `## なぜ締切が遠いほど先延ばししてしまうのか

締切が90日先にあると時間に十分な余裕があるように感じ、目の前の小さな連絡や雑務に最初の60日を奪われがちです。残日数を**D-Dayカウントダウン**として可視化すると、「残り時間」を毎日リアルに把握できます。

## ゴールから逆算して中間地点を固定する

「今日何をするか」から考えるのではなく、**D-0（本番日）**を起点に逆算してマイルストーンを置きます。

- **D-0（本番・提出日）：** 新しい作業は入れず、最終確認と体調管理に集中。
- **D-7（予備バッファ）：** 遅延や見直しを吸収する調整期間として最初から確保。
- **D-30（主要パート完了）：** 原稿・開発・試験範囲の一巡目を終える目標日。
- **D-60（中間チェック）：** 進捗が4〜5割に達しているか点検し、必要なら範囲を絞る。

あらかじめ予備週を組み込むだけで、直前の徹夜や品質低下を大幅に防げます。

## 「初日を含む」と「翌日から数える」の違い

日数計算でよく起きるズレがカウント基準です。

- **差分基準（初日を含まない）：** 1月1日〜1月10日は**残り9日**。試験や締切のカウントダウンで一般的。
- **初日算入基準（初日を1日目とする）：** 1月1日〜1月10日は**10日間**。学習習慣や100日チャレンジで使用。

[D-Day・記念日カウンター](/ja/tools/dday-calc)を使えば両基準を切り替えて正確な日数と節目を確認できます。

## 日次タスクとセットで回す

残日数を眺めるだけでは計画は進みません。進行中のD-Dayごとに「今日終わらせる1タスク」を[スマートToDoプランナー](/ja/tools/todo-list)へ落とし込み、[ベラアラーム](/ja/apps/alarm)の25分タイマーで着手ハードルを下げましょう。`,
    },
  },
  {
    slug: 'eisenhower-matrix-and-time-blocking-todo-system',
    category: 'lifestyle',
    publishedAt: '2026-11-05',
    updatedAt: '2026-12-26',
    en: {
      slug: 'eisenhower-matrix-and-time-blocking-todo-system',
      category: 'lifestyle',
      categoryLabel: 'Productivity & Life',
      title: 'The Eisenhower Matrix & Time Blocking: A Practical Weekly To-Do System',
      description: 'Stop mistaking busyness for progress. Combine the 4-quadrant Eisenhower Matrix with focused calendar time blocks to finish high-leverage work.',
      readTime: '6 min read',
      publishedAt: '2026-11-05',
      updatedAt: '2026-12-26',
      author: 'VERA Productivity Lab',
      tags: ['Eisenhower Matrix', 'Time Blocking', 'To-Do List', 'Focus'],
      content: `## Separating Urgent Noise from Important Work

Most overflowing to-do lists mix tiny 2-minute chores with strategic projects that take hours. When everything looks equally urgent, the brain naturally picks quick low-impact wins and postpones demanding work.

The **Eisenhower Matrix** solves this by sorting every task along two axes—**Urgency** and **Importance**:

- **Quadrant 1 — Do Now (Urgent & Important):** True deadlines, production incidents, critical client deliverables.
- **Quadrant 2 — Schedule (Not Urgent & Important):** Skill building, long-term planning, architecture, preventive health. This is where compounding progress happens.
- **Quadrant 3 — Delegate / Batch (Urgent & Not Important):** Routine notifications, non-critical meetings, administrative follow-ups.
- **Quadrant 4 — Drop (Neither):** Low-value busywork and endless scrolling.

## Turning Priorities into Time Blocks

A task list tells you *what* matters; a calendar tells you *when* it will happen. Assign specific 60–90 minute deep-work blocks to Quadrant 2 tasks during your highest-energy hours, and group email or chat replies into two short batch windows per day.

## Weekly Reset Routine (15 Minutes Every Friday)

- Archive completed items and delete stale tasks older than 30 days.
- Pick **at most three P1 priorities** for the upcoming week.
- Break any task longer than 90 minutes into smaller concrete subtasks before Monday morning.
- Protect one buffer block each afternoon to absorb surprises without breaking your schedule.

Try organizing your board with [Smart To-Do Planner](/en/tools/todo-list) and running distraction-free sprints alongside [Vera Alarm](/en/apps/alarm).`,
    },
    ja: {
      slug: 'eisenhower-matrix-and-time-blocking-todo-system',
      category: 'lifestyle',
      categoryLabel: '生産性・生活',
      title: 'アイゼンハワーマトリクスとタイムブロッキングで組む週間ToDo管理術',
      description: '「忙しいのに進まない」を解消するために、重要度×緊急度の4象限仕分けと時間ブロック術を組み合わせた実践ワークフローを紹介します。',
      readTime: '読了目安 6分',
      publishedAt: '2026-11-05',
      updatedAt: '2026-12-26',
      author: 'VERA 生産性ラボ',
      tags: ['アイゼンハワーマトリクス', 'タイムブロッキング', 'ToDo管理', '集中術'],
      content: `## 「緊急」と「重要」を切り分ける4象限思考

やるべきことが増えすぎると、2分で終わる雑務と数時間かかる重要課題が同じリストに並び、手をつけやすい作業ばかり消化してしまいます。**アイゼンハワーマトリクス**では、すべてのタスクを「緊急度」と「重要度」で4つに分類します。

- **第1象限（緊急かつ重要）：すぐ実行。** 締切直前の提出物、障害対応、必須の連絡。
- **第2象限（緊急ではないが重要）：時間を予約して実行。** 学習、長期設計、業務改善、健康管理。将来の成果を最も生み出す領域。
- **第3象限（緊急だが重要でない）：まとめて処理・委任。** 急ぎ風の定型確認や不要な通知。
- **第4象限（どちらでもない）：削減・削除。** 目的のない巡回や習慣的な雑務。

## タスクリストを「カレンダーの枠」へ変換する

ToDoリストは「何をやるか」を示すだけで、「いつやるか」は決まりません。集中力の高い午前中に第2象限の作業を**60〜90分のブロック**として確保し、メール・チャット返信は1日2回の決まった時間帯にまとめましょう。

## 毎週15分のリセット習慣

- 30日以上放置されたタスクは思い切って見直すか削除する。
- 翌週の最優先（P1）タスクは**最大3件**に絞り込む。
- 90分以上かかる作業は、着手しやすい小さなサブタスクに分割する。
- 予期せぬ割り込みを吸収するバッファ枠を午後に1つ残しておく。

実践には優先度・サブタスク・ポモドーロを備えた[スマートToDoプランナー](/ja/tools/todo-list)と[ベラアラーム](/ja/apps/alarm)の併用が便利です。`,
    },
  },
  {
    slug: 'json-formatting-and-syntax-validation-guide',
    category: 'tech',
    publishedAt: '2026-08-02',
    updatedAt: '2026-12-26',
    en: {
      slug: 'json-formatting-and-syntax-validation-guide',
      category: 'tech',
      categoryLabel: 'Web Tech & Dev',
      title: 'JSON Formatting & Syntax Validation: Practical Debugging Tips for Developers',
      description: 'Master strict RFC 8259 JSON rules, eliminate the five most common syntax errors, and understand when to prettify vs. minify payloads.',
      readTime: '5 min read',
      publishedAt: '2026-08-02',
      updatedAt: '2026-12-26',
      author: 'VERA Technical Lab',
      tags: ['JSON', 'API', 'Web Development', 'Validation'],
      content: `## Strict Syntax Rules Defined by RFC 8259

JSON (JavaScript Object Notation) is the backbone of modern REST APIs and configuration files, yet its grammar is deliberately stricter than JavaScript object literals. According to [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259), valid JSON requires:

- **Double quotes only** around every object key and string value—single quotes fail validation.
- **No trailing commas** after the last item in an object or array.
- **No comments** (\`//\` or \`/* */\`) inside standard JSON documents.
- **Strict numbers:** no leading zeros (e.g., \`01\`) and no \`NaN\` or \`Infinity\`.

## The Five Fastest-to-Miss JSON Bugs

When an API consumer throws \`SyntaxError: Unexpected token\`, check these spots first:

- Unescaped newlines or double quotes inside a string value.
- A stray comma right before \`}\` or \`]\`.
- Unquoted keys copied straight from JavaScript source code.
- Invisible Unicode zero-width characters or a UTF-8 BOM pasted from rich-text editors.
- Truncated network responses ending mid-object.

## Prettify vs. Minify: Use Both Intentionally

Use **2-space indentation (Prettify)** when reviewing diffs, inspecting nested API payloads, or editing config files. Switch to **Minify** when estimating real wire payload size or embedding compact JSON payloads in headers and tests.

Validate and format payloads locally without uploading private data using our [Pro JSON Formatter & Validator](/en/tools/json-formatter).`,
    },
    ja: {
      slug: 'json-formatting-and-syntax-validation-guide',
      category: 'tech',
      categoryLabel: 'Web技術・開発',
      title: 'JSON整形・構文バリデーション実践ガイド：よくあるエラーと解決法',
      description: 'RFC 8259に基づく厳格なJSON構文ルール、頻出する5つのパースエラー原因、整形（Prettify）と圧縮（Minify）の使い分けを解説します。',
      readTime: '読了目安 5分',
      publishedAt: '2026-08-02',
      updatedAt: '2026-12-26',
      author: 'VERA 技術ラボ',
      tags: ['JSON', 'API', 'Web開発', 'バリデーション'],
      content: `## RFC 8259が定める厳格なJSONルール

JSONはREST APIや設定ファイルで広く使われていますが、JavaScriptのオブジェクト記法よりはるかに厳格です。[RFC 8259](https://www.rfc-editor.org/rfc/rfc8259)では次のルールが必須となります。

- **キーと文字列はダブルクォート限定：** シングルクォートは構文エラー。
- **末尾カンマ（トレーリングカンマ）禁止：** 最後の要素の後ろにカンマは置けない。
- **コメント不可：** 標準JSONでは \`//\` や \`/* */\` は使用できない。
- **数値の厳密化：** \`NaN\`、\`Infinity\`、先頭ゼロ付きの数値（\`01\`）は不可。

## 見落としやすい5つの頻出エラー

\`SyntaxError\` が出たときは、次のポイントを順に確認すると素早く解決できます。

- 文字列内の改行やダブルクォートのエスケープ漏れ。
- \`}\` や \`]\` の直前に残った不要なカンマ。
- JavaScriptコードからそのままコピーした引用符なしのキー。
- チャットや文書エディタ経由で混入した不可視文字やBOM。
- 通信途中で切れて閉じ括弧が不足しているレスポンス。

## PrettifyとMinifyの使い分け

差分レビューやネスト構造の確認には**2スペース整形（Prettify）**が最適です。一方、実際の転送サイズ計測やコンパクトなテストデータ作成には**圧縮（Minify）**を使いましょう。

機密データを外部送信せず手元で整形・検証したいときは[JSON整形・構文バリデーター](/ja/tools/json-formatter)を活用してください。`,
    },
  },
];

export type { NonDefaultLocale };
