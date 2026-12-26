import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "./globals.css";
import React from "react";
import { PortalNavbar } from "@/components/layout/PortalNavbar";
import { PortalFooter } from "@/components/layout/PortalFooter";
import { MobileTabBar } from "@/components/layout/MobileTabBar";
import { AuthProvider } from "@/context/AuthContext";
import { UserPreferenceProvider } from "@/context/UserPreferenceContext";
import { DrivePlayerProvider } from "@/context/DrivePlayerContext";
import { GlobalMiniPlayerBar } from "@/components/mypage/GlobalMiniPlayerBar";
import { VeraMascotWidget } from "@/components/mascot/VeraMascotWidget";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";
import { LocaleHtmlLangSync } from "@/components/layout/LocaleHtmlLangSync";

const naverSiteVerification = (process.env.NEXT_PUBLIC_NAVER_SITE_VERIFICATION || "").trim();

export const viewport: Viewport = {
  themeColor: "#2563eb",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL("https://veranex.app"),
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "VERA",
  },
  title: {
    default: "VERA (베라) - 스마트 생활·금융 도구 · 무료 미니게임 · 지식 가이드 포털",
    template: "%s | VERA",
  },
  description: "VERA에서 검증된 지식 가이드, 무설치 무료 웹 미니게임(베라 플라이트, 스도쿠, 2048, 지뢰찾기, 오목, 장기, 당구, 프리셀), 16종 스마트 생활·금융 계산기와 정통 만세력 사주 도구를 한곳에서 만나보세요.",
  keywords: ["VERA", "베라", "지식가이드", "생활도구", "퇴직금계산기", "DSR계산기", "배당세계산기", "만나이계산기", "평수변환기", "미니게임", "스도쿠", "2048", "오목", "장기", "정통사주"],
  authors: [{ name: "VERA" }],
  robots: {
    index: true,
    follow: true,
  },
  verification: {
    google: "nRmVAkJwTuYV7_y9MRTl4pAJQSPPe1Mws852he0q_Ec",
    ...(naverSiteVerification
      ? {
          other: {
            "naver-site-verification": naverSiteVerification,
          },
        }
      : {}),
  },
  alternates: {
    types: {
      "application/rss+xml": [
        { url: "https://veranex.app/rss.xml", title: "VERA 지식 가이드 · 도구 RSS 피드" },
      ],
    },
  },
  openGraph: {
    type: "website",
    siteName: "VERA (베라)",
    title: "VERA - 스마트 생활·금융 도구 · 무료 게임 · 지식 가이드",
    description: "검증된 심층 지식 가이드, 무설치 미니게임, 스마트 생활·금융 계산기를 한곳에서 편하게 이용하세요.",
    url: "https://veranex.app/",
    locale: "ko_KR",
    images: [
      {
        url: "/og-default.png",
        width: 1200,
        height: 630,
        alt: "VERA (베라) 스마트 도구 및 지식 가이드 포털",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "VERA - 지식 가이드, 스마트 도구, 미니게임 포털",
    description: "검증된 지식 가이드, 스마트 계산기, 무료 미니게임을 한곳에서.",
    images: ["/og-default.png"],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <head>
        <meta name="google-adsense-account" content="ca-pub-9041638273592776" />
        <script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-9041638273592776"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css"
          precedence="default"
        />
      </head>
      <body className="bg-[#f5f6f7] min-h-screen text-gray-900 antialiased selection:bg-blue-100 selection:text-blue-900 flex flex-col">
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=G-J62JHHDLRY"
          strategy="afterInteractive"
        />
        <Script id="vera-ga4-init" strategy="afterInteractive">
          {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', 'G-J62JHHDLRY');`}
        </Script>
        <AuthProvider>
          <UserPreferenceProvider>
            <DrivePlayerProvider>
              <LocaleHtmlLangSync />
              <PageViewTracker />
              <PortalNavbar />
              <div className="flex-1 flex flex-col">
                {children}
              </div>
              <GlobalMiniPlayerBar />
              <VeraMascotWidget />
              <PortalFooter />
              <MobileTabBar />
            </DrivePlayerProvider>
          </UserPreferenceProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
