'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { apiClient } from '@/lib/api';
import { apiErrorMessage } from '@/lib/apiError';
import { downloadFile } from '@/lib/downloadPdf';
import { useLanguage } from '@/lib/LanguageContext';
import { useToast } from '@/lib/ToastContext';

const CONSENT = '/verification/biometric-consent';

/** Download a copy of my data; withdraw my consent to the face check (GDPR art. 20 and 7(3)). */
export default function PrivacyChoices() {
    const { t } = useLanguage();
    const { success, error: showError } = useToast();
    const [consent, setConsent] = useState<'loading' | 'given' | 'none' | 'unknown'>('loading');
    const [busy, setBusy] = useState<'copy' | 'consent' | null>(null);

    useEffect(() => {
        apiClient.client.get(CONSENT)
            .then(({ data }) => setConsent(data.consented ? 'given' : 'none'))
            .catch(() => setConsent('unknown'));
    }, []);

    const run = async (what: 'copy' | 'consent', action: () => Promise<unknown>, done: string, failed: string) => {
        setBusy(what);
        try {
            await action();
            success(t(done));
        } catch (err) {
            showError(apiErrorMessage(err, t, t(failed)));
        } finally {
            setBusy(null);
        }
    };

    const download = () => run('copy',
        () => downloadFile('/gdpr/export', t('settings.privacy.copy.filename'), 'application/json'),
        'settings.privacy.copy.done', 'settings.privacy.copy.failed');

    const withdraw = () => run('consent',
        async () => {
            await apiClient.client.delete(CONSENT);
            setConsent('none');
        },
        'settings.privacy.faceCheck.done', 'settings.privacy.faceCheck.failed');

    return (
        <>
            <Card role="region" aria-labelledby="my-copy">
                <h3 id="my-copy" className="text-lg font-bold text-zinc-950">{t('settings.privacy.copy.title')}</h3>
                <p className="mb-5 mt-1 text-[15px] text-zinc-600">{t('settings.privacy.copy.text')}</p>
                <Button variant="secondary" onClick={download} disabled={busy !== null}>
                    {t(busy === 'copy' ? 'settings.privacy.copy.working' : 'settings.privacy.copy.button')}
                </Button>
            </Card>
            {consent !== 'loading' && (
                <Card role="region" aria-labelledby="my-face-check">
                    <h3 id="my-face-check" className="text-lg font-bold text-zinc-950">{t('settings.privacy.faceCheck.title')}</h3>
                    <p className="mt-1 text-[15px] text-zinc-600">{t(`settings.privacy.faceCheck.${consent}`)}</p>
                    {consent === 'given' && (
                        <Button className="mt-5" variant="secondary" onClick={withdraw} disabled={busy !== null}>
                            {t('settings.privacy.faceCheck.withdraw')}
                        </Button>
                    )}
                </Card>
            )}
        </>
    );
}
