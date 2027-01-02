'use client';

/**
 * International solvency upload — the frontend entry point for the INTL rails.
 *
 * Two document paths, selected by what the applicant HOLDS (never by nationality):
 *  - Foreign income  → POST /verification/intl/solvency  (FX-normalised income ratio)
 *  - Funds / sponsor → POST /verification/intl/funds      (banded funds coverage)
 *
 * Both are MEDIUM assurance. Documents are analysed transiently then discarded
 * (verify-and-forget); only the banded claim is kept. Consent is required.
 */

import { useState } from 'react';
import { apiClient } from '@/lib/api';
import { useLanguage } from '@/lib/LanguageContext';
import { Upload, ArrowRight, CheckCircle2 } from 'lucide-react';
import { PaperTips } from '@/components/verification/PaperTips';
import { RefusalNote, refusalText } from '@/components/verification/RefusalNote';

interface Props {
    onSuccessAction: () => void;
}

type Path = 'funds' | 'income';

const FUNDS_DOC_TYPES = ['bank_statement', 'scholarship_letter', 'sponsorship_letter', 'loan_approval'] as const;
const FUNDS_BANDS = ['covers_12m_plus', 'covers_6m', 'covers_3m', 'covers_under_3m', 'amount_only', 'loan_approved'] as const;

export default function IntlSolvencyUpload({ onSuccessAction }: Props) {
    const { t } = useLanguage();
    const [path, setPath] = useState<Path>('funds');
    const [documentType, setDocumentType] = useState('bank_statement');
    const [fundsSource, setFundsSource] = useState<'self' | 'sponsor'>('self');
    const [monthlyRent, setMonthlyRent] = useState('');
    const [file, setFile] = useState<File | null>(null);
    const [consent, setConsent] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [failures, setFailures] = useState(0);
    const [result, setResult] = useState<string | null>(null);

    // An approval is a promise: it is never compared with a rent.
    const isLoan = path === 'funds' && documentType === 'loan_approval';

    const bandText = (band: string) =>
        FUNDS_BANDS.includes(band as (typeof FUNDS_BANDS)[number])
            ? t(`verification.intl.bands.${band}`, undefined, 'Funds verified')
            : t('verification.intl.bands.amount_only', undefined, 'Funds verified');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!file) { setError(t('verification.intl.errors.noFile', undefined, 'Please select a document')); return; }
        if (!consent) { setError(t('verification.intl.errors.noConsent', undefined, 'Please consent to automated document analysis to continue')); return; }
        setSubmitting(true);
        setError('');
        try {
            const fd = new FormData();
            fd.append('file', file);
            if (monthlyRent && !isLoan) fd.append('monthly_rent', monthlyRent);

            if (path === 'funds') {
                fd.append('document_type', documentType);
                fd.append('funds_source', isLoan ? 'self' : fundsSource);
                const res = await apiClient.client.post('/verification/intl/funds', fd);
                const d = res.data;
                if (d.assurance === 'UNVERIFIED') {
                    setError(t('verification.intl.errors.fundsCurrency', undefined, 'Could not verify funds — currency unsupported. Try a EUR document.'));
                } else {
                    setResult(bandText(d.funds_band));
                    onSuccessAction();
                }
            } else {
                const res = await apiClient.client.post('/verification/intl/solvency', fd);
                const d = res.data;
                if (d.solvency_assurance === 'UNVERIFIED') {
                    setError(t('verification.intl.errors.incomeCurrency', undefined, 'Could not verify income — currency unsupported. Try a EUR document.'));
                } else {
                    setResult(t('verification.intl.incomeVerified', undefined, 'Income verified (fiscal capacity)'));
                    onSuccessAction();
                }
            }
        } catch (err: any) {
            setFailures((n) => n + 1);
            setError(refusalText(err, t, t('verification.intl.errors.generic', undefined, 'Verification failed. Please try again.')));
        } finally {
            setSubmitting(false);
        }
    };

    if (result) {
        return (
            <div className="text-center py-16 space-y-6">
                <div className="w-16 h-16 bg-gold-ink text-white rounded-full flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
                </div>
                <p className="font-display text-2xl text-zinc-950">{result}</p>
                <p className="text-zinc-600 max-w-sm mx-auto">
                    {t('verification.intl.successNote', undefined, 'Your document was analysed and discarded — only the verified band is kept.')}
                </p>
            </div>
        );
    }

    const inputCls = 'w-full min-h-11 px-4 py-3 rounded-[14px] border border-zinc-200 bg-white text-base focus:outline-none focus:border-gold';
    const labelCls = 'block text-[13px] font-semibold text-zinc-700 mb-1.5';

    return (
        <form onSubmit={handleSubmit} className="space-y-8 max-w-2xl mx-auto">
            <div>
                <h3 className="text-2xl text-zinc-950 mb-1">
                    {t('verification.intl.title', undefined, 'International solvency')}
                </h3>
                <p className="text-zinc-600 text-sm">
                    {t('verification.intl.subtitle', undefined, 'Use documents from outside France — foreign income, savings, scholarship, sponsorship or a student loan.')}
                </p>
            </div>

            {/* Path selector */}
            <div className="grid grid-cols-2 gap-3">
                <button type="button" onClick={() => setPath('funds')}
                    className={`py-4 rounded-2xl text-sm font-bold border transition-all ${path === 'funds' ? 'bg-gold-wash text-zinc-950 border-2 border-gold' : 'bg-white text-zinc-600 border-zinc-200 hover:border-gold'}`}>
                    {t('verification.intl.paths.funds', undefined, 'Funds / sponsorship')}
                </button>
                <button type="button" onClick={() => setPath('income')}
                    className={`py-4 rounded-2xl text-sm font-bold border transition-all ${path === 'income' ? 'bg-gold-wash text-zinc-950 border-2 border-gold' : 'bg-white text-zinc-600 border-zinc-200 hover:border-gold'}`}>
                    {t('verification.intl.paths.income', undefined, 'Foreign income')}
                </button>
            </div>

            {path === 'funds' && (
                <div className="space-y-4">
                    <div>
                        <label className={labelCls}>{t('verification.intl.docTypeLabel', undefined, 'Document type')}</label>
                        <select value={documentType} onChange={(e) => setDocumentType(e.target.value)} className={inputCls}>
                            {FUNDS_DOC_TYPES.map((v) => (
                                <option key={v} value={v}>{t(`verification.intl.docTypes.${v}`, undefined, v)}</option>
                            ))}
                        </select>
                    </div>
                    {isLoan ? (
                        <p className="text-sm text-zinc-600">{t('verification.intl.loanHint')}</p>
                    ) : (<div>
                        <label className={labelCls}>{t('verification.intl.fundsSourceLabel', undefined, 'Whose funds?')}</label>
                        <div className="grid grid-cols-2 gap-3">
                            <button type="button" onClick={() => setFundsSource('self')}
                                className={`py-3 rounded-2xl text-sm font-bold border ${fundsSource === 'self' ? 'bg-gold-wash text-zinc-950 border-2 border-gold' : 'bg-white text-zinc-600 border-zinc-200 hover:border-gold'}`}>
                                {t('verification.intl.fundsSource.self', undefined, 'Mine')}
                            </button>
                            <button type="button" onClick={() => setFundsSource('sponsor')}
                                className={`py-3 rounded-2xl text-sm font-bold border ${fundsSource === 'sponsor' ? 'bg-gold-wash text-zinc-950 border-2 border-gold' : 'bg-white text-zinc-600 border-zinc-200 hover:border-gold'}`}>
                                {t('verification.intl.fundsSource.sponsor', undefined, 'Sponsor / parent')}
                            </button>
                        </div>
                    </div>)}
                </div>
            )}

            {!isLoan && <div>
                <label className={labelCls}>{t('verification.intl.rentLabel', undefined, 'Monthly rent (€) — optional')}</label>
                <input type="number" min="0" step="1" value={monthlyRent} onChange={(e) => setMonthlyRent(e.target.value)}
                    placeholder={t('verification.intl.rentPlaceholder', undefined, 'e.g. 700')} className={inputCls} />
                <p className="text-xs text-zinc-600 mt-1">{t('verification.intl.rentHint', undefined, 'The rent you are aiming for. Landlords see your result only for places at or below it.')}</p>
            </div>}

            {/* File */}
            <label className="flex flex-col items-center justify-center gap-3 w-full py-10 rounded-[1.25rem] border-2 border-dashed border-gold bg-[#fffaf0] text-gold-text cursor-pointer">
                <Upload className="w-7 h-7" aria-hidden="true" />
                <span className="text-sm font-bold break-all px-4 text-center">
                    {file ? file.name : t('verification.intl.fileSelect', undefined, 'Select document')}
                </span>
                <span className="text-xs text-zinc-600">{t(file ? 'verification.tips.change' : 'verification.upload.fileFormats')}</span>
                <input type="file" accept="application/pdf,image/jpeg,image/png,image/heic,image/heif"
                    onChange={(e) => setFile(e.target.files?.[0] || null)} className="hidden" />
            </label>

            <PaperTips />

            {/* Consent */}
            <label className="flex items-start gap-3 px-1 cursor-pointer select-none">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 h-5 w-5 shrink-0 accent-[#946608]" />
                <span className="text-[13px] text-zinc-600 leading-relaxed">
                    {t('verification.upload.consent', undefined,
                        'I consent to secure, automated analysis of my uploaded document to extract only the information required for verification. Documents are processed transiently and permanently deleted immediately after — they are never stored.')}{' '}
                    <a href="/legal/privacy" target="_blank" rel="noopener noreferrer" className="underline text-zinc-700 hover:text-zinc-900">
                        {t('verification.upload.consentLink', undefined, 'Privacy Policy')}
                    </a>
                </span>
            </label>

            {error && <RefusalNote message={error} failures={failures} />}

            <button type="submit" disabled={submitting || !file || !consent}
                className="btn-primary w-full">
                {submitting
                    ? t('verification.intl.submitting', undefined, 'Verifying…')
                    : <>{t('verification.intl.submit', undefined, 'Submit for verification')} <ArrowRight className="w-4 h-4" aria-hidden="true" /></>}
            </button>
        </form>
    );
}
