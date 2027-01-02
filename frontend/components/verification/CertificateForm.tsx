'use client';

import { useState } from 'react';
import { ExternalLink, Upload } from 'lucide-react';
import { apiClient } from '@/lib/api';
import { useLanguage } from '@/lib/LanguageContext';
import { Button } from '@/components/ui/Button';
import { PaperTips } from '@/components/verification/PaperTips';
import { RefusalNote, refusalText } from '@/components/verification/RefusalNote';

const SITES = { visale: 'https://www.visale.fr', garantme: 'https://garantme.fr' } as const;

/** Upload of a Visale or Garantme certificate: read, checked, then discarded. */
export function CertificateForm({ kind, onDone }: { kind: keyof typeof SITES; onDone: () => void }) {
    const { t } = useLanguage();
    const [file, setFile] = useState<File | null>(null);
    const [consent, setConsent] = useState(false);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState('');
    const [failures, setFailures] = useState(0);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!file || !consent) return;
        setSending(true);
        setError('');
        try {
            const form = new FormData();
            form.append('file', file);
            await apiClient.client.post(`/verification/guarantor/${kind}`, form);
            onDone();
        } catch (err) {
            setFailures((n) => n + 1);
            setError(refusalText(err, t, t('verify.guarantor.verificationFailed')));
        } finally {
            setSending(false);
        }
    };

    return (
        <form onSubmit={submit} className="space-y-6 text-left">
            <div>
                <h2 className="text-zinc-950">{t(`verify.guarantor.${kind}`)}</h2>
                <p className="mt-2 text-[15px] text-zinc-600">{t(`verify.guarantor.certificate.${kind}`)}</p>
                <a href={SITES[kind]} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-gold-text underline underline-offset-4 hover:text-zinc-950">
                    {t(`verify.guarantor.${kind}LinkText`)} <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
            </div>

            <div className="group relative">
                <input type="file" required accept=".pdf,.jpg,.jpeg,.png" aria-label={t('verify.guarantor.uploadCertificate')} onChange={(e) => { setFile(e.target.files?.[0] ?? null); setError(''); }} className="peer absolute inset-0 z-10 cursor-pointer opacity-0" />
                <div className="flex flex-col items-center gap-2 rounded-[1.5rem] border-2 border-dashed border-gold-line bg-paper px-4 py-8 text-center group-hover:border-gold peer-focus-visible:border-gold peer-focus-visible:ring-2 peer-focus-visible:ring-gold/40">
                    <Upload className="h-5 w-5 text-gold-ink" aria-hidden="true" />
                    <p className="max-w-full break-words text-[15px] font-semibold text-zinc-950">{file ? file.name : t('verification.upload.filePick')}</p>
                    <p className="text-[13px] text-zinc-600">{t(file ? 'verification.tips.change' : 'verification.upload.fileFormats')}</p>
                </div>
            </div>

            <PaperTips />

            {error && <RefusalNote message={error} failures={failures} />}

            <label className="flex cursor-pointer items-start gap-3">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-gold-ink" />
                <span className="text-[13px] leading-relaxed text-zinc-600">{t('verification.upload.consent')}</span>
            </label>

            <Button type="submit" disabled={sending || !file || !consent} className="w-full">
                {sending ? t('verification.upload.uploading') : t('verification.upload.submit')}
            </Button>
        </form>
    );
}
