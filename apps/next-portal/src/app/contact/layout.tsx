import React from 'react';
import type { Metadata } from 'next';
import { getHreflangAlternates } from '@/i18n/config';

export const metadata: Metadata = {
  title: '문의하기 (Contact Us)',
  description:
    'VERA(베라) 서비스 이용 문의, 콘텐츠 오류 제보, 기능 개선 제안 및 공식 이메일(contact@veranex.app) 안내 페이지입니다.',
  alternates: {
    canonical: 'https://veranex.app/contact',
    ...getHreflangAlternates('/contact'),
  },
  openGraph: {
    title: '문의하기 (Contact Us) | VERA',
    description:
      'VERA(베라) 서비스 이용 문의, 콘텐츠 오류 제보 및 기능 개선 제안을 접수하는 공식 안내 페이지입니다.',
    url: 'https://veranex.app/contact',
    type: 'website',
  },
};

export default function ContactLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
