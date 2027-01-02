'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useLanguage } from '@/lib/LanguageContext';
import PremiumLayout from '@/components/PremiumLayout';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';

const STEPS = {
    tenant: ['checks', 'guarantor', 'apply', 'visit', 'lease', 'inventory'],
    landlord: ['film', 'energy', 'deposit', 'applicants', 'lease', 'esign'],
};

export default function GuidePage() {
    const params = useParams();
    const { t, language } = useLanguage();
    const slug = params?.slug;

    return (
        <PremiumLayout withNavbar={true}>
            <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
                {slug === 'tenant' || slug === 'landlord' ? (
                    <>
                        <Link href="/guide" className="inline-flex min-h-11 items-center text-sm font-semibold text-zinc-700 hover:text-zinc-950">← {t('guide.resourceCenter', undefined, 'Guides')}</Link>
                        <PageHeader title={t(`guide.${slug}.title`)} subtitle={t(`guide.${slug}.description`)} className="mb-6 mt-2" />
                        <Card className="space-y-5">
                            {STEPS[slug].map((step) => (
                                <section key={step}>
                                    <h2 className="text-xl text-zinc-950">{t(`guide.${slug}.steps.${step}.title`)}</h2>
                                    <p className="mt-1">{t(`guide.${slug}.steps.${step}.body`)}</p>
                                </section>
                            ))}
                        </Card>
                    </>
                ) : (
                    <>
                        <PageHeader title={t('guide.title', undefined, 'Guides')} subtitle={t('guide.subtitle')} className="mb-6" />
                        <div className="grid gap-4">
                            {(['tenant', 'landlord'] as const).map((side) => (
                                <Link key={side} href={`/guide/${side}`}>
                                    <Card className="hover:border-zinc-400">
                                        <h2 className="text-xl text-zinc-950">{t(`guide.${side}.title`)}</h2>
                                        <p className="mt-1">{t(`guide.${side}.description`)}</p>
                                    </Card>
                                </Link>
                            ))}
                            <Link href={`/blog/${language}`}>
                                <Card className="hover:border-zinc-400">
                                    <h2 className="text-xl text-zinc-950">{t('guide.reading.title')}</h2>
                                    <p className="mt-1">{t('guide.reading.description')}</p>
                                </Card>
                            </Link>
                        </div>
                    </>
                )}
            </div>
        </PremiumLayout>
    );
}

