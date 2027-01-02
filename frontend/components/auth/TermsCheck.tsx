'use client';

import Link from 'next/link';
import { useLanguage } from '@/lib/LanguageContext';
import { CheckRow, inlineLink } from './AuthParts';

/** "I am 18 or over, I accept the Terms": the same sentence wherever an account starts. */
export default function TermsCheck({ checked, onChange, invalid }: { checked: boolean; onChange: (checked: boolean) => void; invalid?: boolean }) {
    const { t } = useLanguage();
    // New tab: what was typed on this page stays.
    const link = { target: '_blank', rel: 'noopener', className: inlineLink('underline') };
    return (
        <CheckRow name="gdprConsent" checked={checked} onChange={onChange} invalid={invalid}>
            {t('auth.register.termsBefore')}{' '}
            <Link href="/legal/terms" {...link}>{t('auth.register.termsLink')}</Link>{' '}
            {t('auth.register.termsMiddle')}{' '}
            <Link href="/legal/privacy" {...link}>{t('auth.register.privacyLink')}</Link>.
        </CheckRow>
    );
}
