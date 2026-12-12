import React from 'react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
    title: '베라포인트 리워드 센터 | VERA',
    description: '보유한 베라포인트(VP) 잔액, 출석·활동 적립 현황 및 리워드 교환 안내를 확인하세요.',
    robots: {
        index: false,
        follow: false,
    },
};

export default function RewardLayout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}
