'use client';

import { ButtonLink } from '@/components/ui/Button';
import { useLanguage } from '@/lib/LanguageContext';

export default function NotFound() {
  const { t } = useLanguage();

  return (
    <div className="flex min-h-[80vh] items-center justify-center bg-paper px-6 py-16 text-center">
      <div className="w-full max-w-lg">
        <p className="text-sm font-bold text-gold-text">404</p>
        <h1 className="mt-2 text-4xl text-zinc-950">{t('common.error.notFoundTitle', undefined, 'Page not found')}</h1>
        <p className="mt-3 text-zinc-700">{t('common.error.notFoundDesc')}</p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <ButtonLink href="/">{t('navigation.home', undefined, 'Home')}</ButtonLink>
          <ButtonLink href="/search" variant="secondary">{t('dashboard.quickActions.browse.title', undefined, 'See the homes')}</ButtonLink>
        </div>
      </div>
    </div>
  );
}
