'use client';

import Navbar from '@/components/Navbar';
import { TallLink } from '@/components/tenant/TallLink';
import { buttonClasses } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { useLanguage } from '@/lib/LanguageContext';

const EMAIL = 'contact@roomivo.eu';
const QUESTIONS: [string, string?][] = [
    ['pay'], ['id', '/verification'], ['papers', '/legal/privacy'], ['guarantor', '/verify/guarantor'], ['email'],
    ['lease', '/leases'], ['publish', '/properties'], ['problem', '/leases'], ['delete', '/settings/privacy'],
];

export default function SupportPage() {
    const { t } = useLanguage();
    return (
        <>
            <Navbar />
            <main className="min-h-screen bg-paper px-4 pb-16 pt-36 sm:px-6">
                <div className="mx-auto max-w-3xl space-y-8">
                    <PageHeader title={t('support.title')} accent={t('support.accent')} subtitle={t('support.subtitle')} />
                    <Card>
                        <h2 className="text-[1.4rem] text-zinc-950">{t('support.questions')}</h2>
                        {QUESTIONS.map(([key, href]) => (
                            <details key={key} className="border-b border-zinc-200 last:border-b-0">
                                <summary className="min-h-11 cursor-pointer py-3 text-[15px] font-semibold text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">{t(`support.q.${key}.q`)}</summary>
                                <p className="max-w-[38rem] pb-3 text-[15px] leading-relaxed text-zinc-700">{t(`support.q.${key}.a`)}</p>
                                {href && <div className="pb-2"><TallLink href={href}>{t('support.goThere')}</TallLink></div>}
                            </details>
                        ))}
                    </Card>
                    <Card tone="wash">
                        <h2 className="text-[1.4rem] text-zinc-950">{t('support.writeTitle')}</h2>
                        <p className="mt-2 max-w-[36rem] text-[15px] text-zinc-700">{t('support.writeBody')}</p>
                        <a href={`mailto:${EMAIL}?subject=${encodeURIComponent(t('support.writeSubject'))}`} className={buttonClasses('primary', 'mt-5')}>{EMAIL}</a>
                    </Card>
                </div>
            </main>
        </>
    );
}
