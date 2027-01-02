'use client';

import { useRouter } from 'next/navigation';
import { useLanguage } from '@/lib/LanguageContext';
import { VerifyShell } from '@/components/verification/VerifyShell';
import VerificationUpload from '@/components/VerificationUpload';
import { useAuth } from '@/lib/useAuth';

export default function IdentityVerifyPage() {
    const router = useRouter();
    const { t } = useLanguage();
    const { user } = useAuth();

    const handleSuccess = () => {
        router.push('/dashboard');
    };

    return (
        <VerifyShell title={t('verify.identity.title')} subtitle={t('verify.identity.description')}>
            <VerificationUpload verificationType="identity" onSuccessAction={handleSuccess} user={user} />
        </VerifyShell>
    );
}
