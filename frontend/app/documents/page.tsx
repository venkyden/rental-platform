'use client';

import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import ProtectedRoute from '@/components/ProtectedRoute';
import PremiumLayout from '@/components/PremiumLayout';
import { useAuth } from '@/lib/useAuth';
import { useLanguage } from '@/lib/LanguageContext';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { ButtonLink } from '@/components/ui/Button';
import { TallLink } from '@/components/tenant/TallLink';

/**
 * What happens to the papers a user sends. Each line matches the backend:
 * check papers are read then deleted (only the result is kept), guarantor
 * papers are stored until removed, and rental-file uploads (/documents/upload)
 * are stored until deleted.
 */
export default function DocumentsPage() {
    const { t } = useLanguage();
    const { user } = useAuth();
    const isTenant = user?.role === 'tenant';

    return (
        <ProtectedRoute>
            <PremiumLayout withNavbar={true}>
                <div className="space-y-8 pb-6">
                    <Link
                        href="/dashboard"
                        className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-full px-2 text-sm font-semibold text-zinc-700 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                    >
                        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                        {t('documents.back')}
                    </Link>

                    <PageHeader title={t('documents.title')} accent={t('documents.accent')} subtitle={t('documents.subtitle')} />

                    <div className="grid max-w-2xl gap-4">
                        <Card>
                            <h2 className="text-[1.4rem] text-zinc-950">{t('documents.checks.title')}</h2>
                            <p className="mt-2 text-[15px] text-zinc-600">{t('documents.checks.body')}</p>
                            <ButtonLink href="/verification" arrow className="mt-5">
                                {t('documents.checks.cta')}
                            </ButtonLink>
                        </Card>

                        {isTenant && (
                            <Card>
                                <h2 className="text-[1.4rem] text-zinc-950">{t('documents.guarantor.title')}</h2>
                                <p className="mt-2 text-[15px] text-zinc-600">{t('documents.guarantor.body')}</p>
                                <TallLink href="/verify/guarantor" className="mt-3">
                                    {t('documents.guarantor.cta')}
                                </TallLink>
                            </Card>
                        )}

                        {isTenant && (
                            <Card>
                                <h2 className="text-[1.4rem] text-zinc-950">{t('documents.dossier.title')}</h2>
                                <p className="mt-2 text-[15px] text-zinc-600">{t('documents.dossier.body')}</p>
                                <TallLink href="/dossier" className="mt-3">
                                    {t('documents.dossier.cta')}
                                </TallLink>
                            </Card>
                        )}
                    </div>
                </div>
            </PremiumLayout>
        </ProtectedRoute>
    );
}
