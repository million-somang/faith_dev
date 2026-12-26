import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  BASE_URL,
  OG_LOCALE_MAP,
  getHreflangAlternates,
  isNonDefaultLocale,
  localizePath,
} from '@/i18n/config';

export async function generateMetadata({
  params,
}: {
  params: { locale: string };
}): Promise<Metadata> {
  if (!isNonDefaultLocale(params.locale)) return {};
  const isJa = params.locale === 'ja';
  const title = isJa ? '利用規約' : 'Terms of Service';
  const description = isJa
    ? 'VERAのガイド、ブラウザツール、Webアプリ、無料ゲームをご利用いただく際の規約です。'
    : 'Terms and conditions governing use of VERA guides, browser utilities, web apps, and HTML5 games.';
  const canonicalUrl = `${BASE_URL}${localizePath('/terms', params.locale)}`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
      ...getHreflangAlternates('/terms', ['ko', 'en', 'ja']),
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      locale: OG_LOCALE_MAP[params.locale],
      type: 'website',
    },
  };
}

export default function LocalizedTermsPage({ params }: { params: { locale: string } }) {
  if (!isNonDefaultLocale(params.locale)) notFound();
  const locale = params.locale;
  const isJa = locale === 'ja';

  return (
    <main className="flex-1 max-w-6xl mx-auto px-3 sm:px-4 py-12 w-full">
      <div className="bg-white rounded-3xl p-8 sm:p-12 shadow-sm border border-slate-200 space-y-8">
        <div>
          <h1 className="text-3xl font-black text-slate-900 mb-2">
            {isJa ? '利用規約' : 'Terms of Service'}
          </h1>
          <p className="text-sm text-slate-500 border-b border-slate-100 pb-4">
            {isJa ? '施行日: 2026年12月26日' : 'Effective date: December 26, 2026'}
          </p>
        </div>

        <div className="space-y-6 text-slate-700 text-sm sm:text-base leading-relaxed">
          <section>
            <h2 className="text-xl font-bold text-slate-900 mb-2">
              {isJa ? '1. サービスの範囲' : '1. Scope of Service'}
            </h2>
            <p>
              {isJa
                ? 'VERAは無料の解説ガイド、ブラウザ完結型ユーティリティ、Webアプリ、HTML5ゲームを提供します。サービス内容は保守・品質向上のため随時更新または一時停止される場合があります。'
                : 'VERA provides free educational guides, client-side utilities, web apps, and HTML5 browser games. Features may be updated, improved, or temporarily suspended for maintenance.'}
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-slate-900 mb-2">
              {isJa ? '2. 著作権と利用制限' : '2. Intellectual Property'}
            </h2>
            <p>
              {isJa
                ? '本サイト内の文章・デザイン・コード・ゲームアセットの著作権はVERAに帰属します。無断での複製・再配布・商用転載はご遠慮ください。'
                : 'Original articles, layouts, source code, and game assets on VERA belong to VERA. Unauthorized mass scraping, redistribution, or commercial republication is prohibited.'}
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-slate-900 mb-2">
              {isJa ? '3. 免責事項' : '3. Disclaimer'}
            </h2>
            <p>
              {isJa
                ? '掲載されている解説や計算結果は一般的な参考情報です。投資・税務・法律上の最終判断は必ず専門家の助言を受けた上で行ってください。'
                : 'Guides and calculator outputs are provided for informational purposes only and do not constitute legal, tax, or investment advice. Always verify critical decisions with a qualified professional.'}
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-slate-900 mb-2">
              {isJa ? '4. 広告配信および外部リンク' : '4. Advertising & Third-Party Links'}
            </h2>
            <p>
              {isJa
                ? 'VERAは無料サービスの運営・維持のため、Google AdSense等の第三者広告配信事業者が提供する広告を表示する場合があります。また、参考情報として外部ウェブサイトへのリンクを含むことがありますが、リンク先の内容やプライバシー保護方針については各提供元の規約に従ってください。'
                : 'To support free access to our tools and guides, VERA may display advertisements served by third-party networks such as Google AdSense. Pages may also link to external reference sites; VERA is not responsible for the content, availability, or privacy practices of those third-party services.'}
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-slate-900 mb-2">
              {isJa ? '5. 禁止事項および規約の変更' : '5. Acceptable Use & Updates to Terms'}
            </h2>
            <p>
              {isJa
                ? 'サービスへの過度な自動リクエスト、不正アクセス、サーバーや他利用者の利用を妨げる行為を禁止します。本規約は法令改正やサービス改善に応じて改定される場合があり、重要な変更時は本ページ上に最新の施行日を明記して公開します。ご質問は contact@veranex.app までご連絡ください。'
                : 'Users must not abuse automated scrapers, attempt unauthorized access, or interfere with service stability for other visitors. VERA may revise these terms as features evolve or legal requirements change; the latest effective date will always appear on this page. Questions may be directed to contact@veranex.app.'}
            </p>
          </section>
        </div>

        <div className="pt-6 border-t border-slate-100 flex items-center justify-between gap-3">
          <Link
            href={localizePath('/', locale)}
            className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs sm:text-sm hover:bg-slate-50"
          >
            {isJa ? 'ホームへ戻る' : 'Back to Home'}
          </Link>
          <Link
            href={localizePath('/privacy', locale)}
            className="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-xs sm:text-sm hover:bg-blue-700"
          >
            {isJa ? 'プライバシーポリシー' : 'Privacy Policy'}
          </Link>
        </div>
      </div>
    </main>
  );
}
