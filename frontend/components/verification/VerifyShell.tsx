import type { ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import PremiumLayout from '@/components/PremiumLayout';
import ProtectedRoute from '@/components/ProtectedRoute';
import { PageHeader } from '@/components/ui/PageHeader';
import { useLanguage } from '@/lib/LanguageContext';

/** One check on its own page: back, what it is for, the upload, and a way to leave it for later. */
export function VerifyShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
    const router = useRouter();
    const { t } = useLanguage();
    return (
        <ProtectedRoute>
            <PremiumLayout withNavbar={false}>
                <meta name="robots" content="noindex" />
                <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6">
                    <button type="button" onClick={() => router.back()} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-zinc-700 hover:text-zinc-950">
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" />{t('common.actions.back', undefined, 'Back')}
                    </button>
                    <PageHeader title={title} subtitle={subtitle} className="mt-4" />
                    <div className="mt-8">{children}</div>
                    <button type="button" onClick={() => router.push('/dashboard')} className="mt-8 min-h-11 text-sm font-semibold text-zinc-700 underline underline-offset-4 hover:text-zinc-950">
                        {t('onboarding.skip', undefined, 'I will do this later')}
                    </button>
                </div>
            </PremiumLayout>
        </ProtectedRoute>
    );
}
