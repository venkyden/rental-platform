"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { Loader2, ShieldCheck, Trash2, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { apiClient } from '@/lib/api';
import { useLanguage } from '@/lib/LanguageContext';

interface BiometricConsentScreenProps {
    loading?: boolean;
    onConsentedAction: () => void;
    /** Explicit exit for refusal — defaults to dashboard (history.back() is inert on direct entry) */
    onRefuseAction?: () => void;
}

/**
 * GDPR Art. 9 explicit-consent screen. Show BEFORE any selfie capture UI —
 * backend refuses selfie uploads without recorded consent.
 */
export default function BiometricConsentScreen({ loading, onConsentedAction, onRefuseAction }: BiometricConsentScreenProps) {
    const { t } = useLanguage();
    const router = useRouter();
    const [checked, setChecked] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const consent = async () => {
        setSubmitting(true);
        try {
            await apiClient.client.post('/verification/biometric-consent');
            onConsentedAction();
        } catch {
            toast.error(t('verify.biometricConsent.error', undefined, 'Could not record your consent. Please try again.'));
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return (
            <div className="flex py-10" role="status">
                <Loader2 className="h-6 w-6 animate-spin text-gold-ink motion-reduce:animate-none" aria-hidden="true" />
            </div>
        );
    }

    const points = [
        {
            icon: <ShieldCheck className="h-5 w-5 text-gold-ink" aria-hidden="true" />,
            text: t('verify.biometricConsent.point1', undefined,
                'To verify your identity, we compare your selfie with the photo on your ID document. This is a biometric face-match.'),
        },
        {
            icon: <Trash2 className="h-5 w-5 text-gold-ink" aria-hidden="true" />,
            text: t('verify.biometricConsent.point2', undefined,
                'Your images are processed transiently and deleted immediately after the check — whatever the outcome. Nothing biometric is stored.'),
        },
        {
            icon: <XCircle className="h-5 w-5 text-gold-ink" aria-hidden="true" />,
            text: t('verify.biometricConsent.point3', undefined,
                'You can refuse. Without the selfie step your identity simply stays unverified — you keep full access to your account.'),
        },
    ];

    return (
        <div className="w-full max-w-xl space-y-5">
            <div>
                <h3 className="text-zinc-950">
                    {t('verify.biometricConsent.title', undefined, 'Your Explicit Consent')}
                </h3>
                <p className="mt-1 text-[15px] text-zinc-600">
                    {t('verify.biometricConsent.subtitle', undefined,
                        'European law (GDPR Art. 9) requires your explicit consent before any biometric processing.')}
                </p>
            </div>

            <ul className="rounded-[1.5rem] border border-zinc-200 bg-white px-5 py-1">
                {points.map((p, i) => (
                    <li key={i} className="flex items-start gap-3 border-b border-zinc-200 py-4 last:border-b-0">
                        <span className="mt-0.5 shrink-0">{p.icon}</span>
                        <p className="text-sm text-zinc-700">{p.text}</p>
                    </li>
                ))}
            </ul>

            <label className="flex cursor-pointer select-none items-start gap-3 rounded-[1.5rem] border border-gold-line bg-gold-wash p-5">
                <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => setChecked(e.target.checked)}
                    className="mt-0.5 h-5 w-5 shrink-0 accent-gold-ink"
                />
                <span className="text-sm font-semibold leading-relaxed text-zinc-900">
                    {t('verify.biometricConsent.checkbox', undefined,
                        'I explicitly consent to the processing of my biometric data (selfie face-match) for this identity verification.')}
                </span>
            </label>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <Button onClick={consent} disabled={!checked || submitting}>
                    {submitting && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
                    {submitting
                        ? t('verify.biometricConsent.submitting', undefined, 'Recording…')
                        : t('verify.biometricConsent.accept', undefined, 'I Consent — Continue')}
                </Button>
                <Button variant="secondary" onClick={onRefuseAction ?? (() => router.push('/dashboard'))}>
                    {t('verify.biometricConsent.refuse', undefined, 'Not now')}
                </Button>
            </div>
        </div>
    );
}
