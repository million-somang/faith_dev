'use client';

import React from 'react';
import { useAppLauncher } from '@/hooks/useAppLauncher';
import type { NonDefaultLocale } from '@/i18n/config';

interface LocalizedLaunchButtonProps {
  readonly url: string;
  readonly appId: string;
  readonly locale: NonDefaultLocale;
  readonly label: string;
  readonly className?: string;
  readonly iconClass?: string;
}

export const LocalizedLaunchButton: React.FC<LocalizedLaunchButtonProps> = ({
  url,
  appId,
  locale,
  label,
  className = '',
  iconClass = 'fas fa-arrow-up-right-from-square',
}) => {
  const { launchApp } = useAppLauncher();

  return (
    <button
      type="button"
      onClick={() => launchApp(url, appId, { locale })}
      className={
        className ||
        'inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold transition-colors shadow-xs cursor-pointer'
      }
    >
      <i className={iconClass} aria-hidden="true"></i>
      <span>{label}</span>
    </button>
  );
};
