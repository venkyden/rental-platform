import type { ReactNode } from 'react';
import Link from 'next/link';
import { Bell, Settings, Shield, User } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { useLanguage } from '@/lib/LanguageContext';

const PAGES = [['account', 'profile', User], ['notifications', 'notifications', Bell], ['privacy', 'privacy', Shield], ['preferences', 'preferences', Settings]] as const;

/** The title and the four pages of the settings. On a phone they wrap, so none is cut off. */
export function SettingsMenu({ current, children }: { current: (typeof PAGES)[number][0]; children?: ReactNode }) {
    const { t } = useLanguage();
    return (
        <div className="w-full shrink-0 md:w-72">
            <PageHeader title={t('settings.title')} subtitle={t('settings.subtitle')} />
            <nav aria-label={t('settings.title')} className="mt-6 grid grid-cols-2 gap-2 md:grid-cols-1">
                {PAGES.map(([page, label, Icon]) => (
                    <Link key={page} href={`/settings/${page}`} aria-current={page === current ? 'page' : undefined}
                        className={`flex min-h-11 min-w-0 items-center gap-2 rounded-full border px-3 py-2.5 text-sm font-semibold ${page === current ? 'border-ink bg-ink text-white' : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400'}`}>
                        <Icon className="h-4 w-4 flex-none" aria-hidden="true" /><span className="min-w-0 truncate">{t(`settings.tabs.${label}`)}</span>
                    </Link>
                ))}
            </nav>
            {children}
        </div>
    );
}
