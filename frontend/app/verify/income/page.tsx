'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLanguage } from '@/lib/LanguageContext';
import { VerifyShell } from '@/components/verification/VerifyShell';
import VerificationUpload from '@/components/VerificationUpload';
import IntlSolvencyUpload from '@/components/IntlSolvencyUpload';
import { useAuth } from '@/lib/useAuth';

export default function IncomeVerifyPage() {
    const router = useRouter();
    const { t } = useLanguage();
    const { user } = useAuth();
    const [intlIncome, setIntlIncome] = useState(false);

    const handleSuccess = () => {
        router.push('/dashboard');
    };

    return (
        <VerifyShell title={t('verify.income.title')} subtitle={t('verify.income.description')}>
            <div className="space-y-6">
                {/* Document-origin toggle — same tiers for everyone, self-selected by documents held */}
                <div className="flex items-center flex-wrap gap-2">
                    <button
                        onClick={() => setIntlIncome(false)}
                        className={`px-5 py-2.5 rounded-full font-bold text-sm transition-all ${!intlIncome ? 'bg-zinc-900 text-white' : 'bg-zinc-100 text-zinc-500 hover:text-zinc-900'}`}
                    >
                        {t('verification.intl.toggle.french', undefined, 'French documents')}
                    </button>
                    <button
                        onClick={() => setIntlIncome(true)}
                        className={`px-5 py-2.5 rounded-full font-bold text-sm transition-all ${intlIncome ? 'bg-zinc-900 text-white' : 'bg-zinc-100 text-zinc-500 hover:text-zinc-900'}`}
                    >
                        {t('verification.intl.toggle.international', undefined, 'International documents')}
                    </button>
                </div>
            
                {intlIncome ? (
                    <IntlSolvencyUpload onSuccessAction={handleSuccess} />
                ) : (
                    <VerificationUpload
                        verificationType="employment"
                        onSuccessAction={handleSuccess}
                        user={user}
                    />
                )}
            </div>
        </VerifyShell>
    );
}
