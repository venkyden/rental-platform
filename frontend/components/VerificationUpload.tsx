"use client";

import { useState, useEffect, useRef, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import { Camera, Upload, ArrowRight, RefreshCcw, ChevronDown, Loader2 } from 'lucide-react';
import { apiClient } from '@/lib/api';
import { QRCodeSVG } from 'qrcode.react';
import { useLanguage } from '@/lib/LanguageContext';
import { useAuth } from '@/lib/useAuth';
import BiometricConsentScreen from '@/components/BiometricConsentScreen';
import { Button } from '@/components/ui/Button';
import { TallLink } from '@/components/tenant/TallLink';
import { RefusalNote, refusalText } from '@/components/verification/RefusalNote';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { localeOf } from '@/lib/format';

// Quiet form parts in the landing look: a small sentence-case label over a
// white field with a gold focus ring.
const labelClass = 'block text-sm font-semibold text-zinc-800';
const selectClass = 'mt-2 block min-h-12 w-full cursor-pointer appearance-none rounded-2xl border border-zinc-300 bg-white py-3 pl-4 pr-11 text-[15px] text-zinc-950 outline-none transition-colors hover:border-gold focus-visible:border-gold focus-visible:ring-2 focus-visible:ring-gold/40 disabled:opacity-50';

function SelectField({ children, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement>) {
    return (
        <div className="relative">
            <select className={selectClass} {...rest}>{children}</select>
            <ChevronDown className="pointer-events-none absolute right-4 top-1/2 mt-1 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
        </div>
    );
}

interface VerificationUploadProps {
    verificationType: 'identity' | 'employment' | 'property';
    propertyId?: string;
    onSuccessAction: () => void;
    user?: any;
}

function isMobileDevice(): boolean {
    if (typeof window === 'undefined') return false;
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
        || (navigator.maxTouchPoints > 0 && window.innerWidth < 1024);
}

// ─── Document type helpers ───────────────────────────────────────────────────

const IDENTITY_DOC_TYPES = [
    { value: 'passport',         label: 'Passport',                   icon: '🌍' },
    { value: 'id_card',          label: 'National ID Card',            icon: '🆔' },
    { value: 'drivers_license',  label: "Driver's License",            icon: '🚗' },
    { value: 'residence_permit', label: 'Residence Permit / Receipt',  icon: '🏠' },
];

// Drives getEmploymentDocumentTypes() branching below — kept in sync with the
// 'situation' question in frontend/components/onboarding/onboardingQuestions.ts
const SITUATION_OPTIONS = [
    { value: 'student', label: 'Student' },
    { value: 'young_professional', label: 'Young Professional' },
    { value: 'self_employed', label: 'Self-Employed' },
    { value: 'retired', label: 'Retired' },
    { value: 'other', label: 'Other' },
];

// ─── Inline selfie-with-ID guide illustration ────────────────────────────────

function IdSelfieIllustration() {
    return (
        <div className="relative w-full aspect-video bg-zinc-900 rounded-3xl overflow-hidden flex items-center justify-center">
            <div className="absolute top-4 left-4 w-7 h-7 border-t-2 border-l-2 border-white/40 rounded-tl-md" />
            <div className="absolute top-4 right-4 w-7 h-7 border-t-2 border-r-2 border-white/40 rounded-tr-md" />
            <div className="absolute bottom-4 left-4 w-7 h-7 border-b-2 border-l-2 border-white/40 rounded-bl-md" />
            <div className="absolute bottom-4 right-4 w-7 h-7 border-b-2 border-r-2 border-white/40 rounded-br-md" />

            <div className="flex items-center gap-5">
                {/* Face silhouette */}
                <div className="flex flex-col items-center gap-1">
                    <div className="w-16 h-16 rounded-full bg-zinc-700 border-2 border-white/20 flex items-center justify-center overflow-hidden relative">
                        <div className="absolute top-3 w-12 h-8 rounded-full bg-zinc-600" />
                        <div className="absolute bottom-0 w-full h-7 rounded-t-[50%] bg-zinc-600" />
                        <div className="absolute top-5 flex gap-3">
                            <div className="w-2 h-2 rounded-full bg-white/50" />
                            <div className="w-2 h-2 rounded-full bg-white/50" />
                        </div>
                    </div>
                    <div className="w-20 h-4 rounded-t-full bg-zinc-700 border-t-2 border-x-2 border-white/20" />
                </div>
                <div className="text-white/30 text-xl font-black">+</div>
                {/* ID card mockup */}
                <div className="w-28 h-[4.5rem] bg-zinc-700 rounded-xl border-2 border-white/40 p-2 flex gap-2">
                    <div className="w-10 h-full rounded-lg bg-zinc-600 border border-white/20 flex items-center justify-center shrink-0">
                        <div className="w-5 h-5 rounded-full bg-white/20" />
                    </div>
                    <div className="flex-1 flex flex-col justify-center gap-1.5">
                        <div className="h-1.5 bg-white/40 rounded-full w-full" />
                        <div className="h-1.5 bg-white/25 rounded-full w-3/4" />
                        <div className="h-1.5 bg-white/25 rounded-full w-full" />
                        <div className="h-1 bg-white/15 rounded-full mt-1 w-full" />
                        <div className="h-1 bg-white/15 rounded-full w-full" />
                    </div>
                </div>
            </div>

            <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-white/10 backdrop-blur-sm px-3 py-1 rounded-full">
                <span className="text-xs font-black text-white uppercase tracking-[0.25em]">Example</span>
            </div>
        </div>
    );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function VerificationUpload({ verificationType, propertyId, onSuccessAction, user }: VerificationUploadProps) {
    const { t, language } = useLanguage();
    const { checkAuth } = useAuth();

    // Common state
    const [files, setFiles] = useState<File[]>([]);
    const [documentType, setDocumentType] = useState('');
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState('');
    const [failures, setFailures] = useState(0);
    const [consent, setConsent] = useState(false);
    const [isMobile, setIsMobile] = useState(false);
    // GDPR Art. 9 — selfie face-match requires recorded explicit consent
    const [bioConsented, setBioConsented] = useState<boolean | null>(null);
    const [savingSituation, setSavingSituation] = useState(false);



    // QR code session (desktop identity)
    const [qrSession, setQrSession] = useState<{ code: string; captureUrl: string; expiresAt: string } | null>(null);
    const [qrLoading, setQrLoading] = useState(false);
    const pollRef = useRef<NodeJS.Timeout | null>(null);
    const eventSourceRef = useRef<EventSource | null>(null);

    // Property verification
    const [properties, setProperties] = useState<any[]>([]);
    const [selectedPropertyId, setSelectedPropertyId] = useState(propertyId || '');
    const [loadingProps, setLoadingProps] = useState(false);

    useEffect(() => { setIsMobile(isMobileDevice()); }, []);

    useEffect(() => {
        if (verificationType !== 'identity') return;
        apiClient.client.get('/verification/biometric-consent')
            .then(res => setBioConsented(!!res.data.consented))
            .catch(() => setBioConsented(false));
    }, [verificationType]);

    useEffect(() => {
        if (verificationType === 'property' && !propertyId) {
            setLoadingProps(true);
            apiClient.getProperties()
                .then(data => {
                    setProperties(data);
                    if (data.length === 1) setSelectedPropertyId(data[0].id);
                })
                .catch(() => setError(t('verification.upload.errors.properties')))
                .finally(() => setLoadingProps(false));
        }
    }, [verificationType, propertyId]);

    useEffect(() => {
        // QR session ships the selfie flow to the phone — do not bootstrap it
        // (or open SSE/polling) before Art. 9 consent is loaded AND granted
        if (verificationType === 'identity' && !isMobile && !qrSession && bioConsented === true) {
            createQrSession();
        }
        if (!documentType) {
            const types = getDocumentTypes();
            const recommended = types.find(t => (t as any).recommended);
            if (recommended) setDocumentType(recommended.value);
        }
        return () => {
            if (pollRef.current) clearInterval(pollRef.current);
            if (eventSourceRef.current) eventSourceRef.current.close();
        };
    }, [verificationType, isMobile, user, bioConsented]);



    // ── QR session helpers ────────────────────────────────────────────────

    const createQrSession = async () => {
        setQrLoading(true);
        try {
            const res = await apiClient.client.post('/verification/identity/session');
            const data = res.data;
            if (isMobile) {
                window.location.href = data.capture_url;
                return;
            }
            setQrSession({ code: data.verification_code, captureUrl: data.capture_url, expiresAt: data.expires_at });
            startSseConnection(data.verification_code);
        } catch {
            setError(t('verification.upload.errors.session'));
            setQrLoading(false);
        }
    };

    const startSseConnection = (code: string) => {
        if (eventSourceRef.current) eventSourceRef.current.close();
        if (pollRef.current) clearInterval(pollRef.current);
        const url = `${process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000'}/api/v1/verification/identity/session/${code}/stream`;
        const es = new EventSource(url);
        eventSourceRef.current = es;
        es.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                if (data.completed) { es.close(); eventSourceRef.current = null; onSuccessAction(); }
            } catch {}
        };
        es.onerror = () => { es.close(); eventSourceRef.current = null; startPolling(code); };
    };

    const startPolling = (code: string) => {
        if (pollRef.current) clearInterval(pollRef.current);
        pollRef.current = setInterval(async () => {
            try {
                const res = await apiClient.client.get(`/verification/identity/session/${code}/status`);
                if (res.data.completed) { clearInterval(pollRef.current!); onSuccessAction(); }
            } catch { clearInterval(pollRef.current!); setError(t('verification.upload.errors.sessionExpired')); }
        }, 3000);
    };

    const copyToClipboard = (url: string) => {
        navigator.clipboard.writeText(url);
        toast.success(t('verification.upload.qr.copied'));
    };


    // ── Document type lists ───────────────────────────────────────────────

    const handleSituationChange = async (value: string) => {
        if (!value) return;
        setSavingSituation(true);
        try {
            await apiClient.updateOnboardingPreferences({ situation: value });
            await checkAuth();
            setDocumentType(''); // re-trigger recommended-doc selection for the new situation
        } catch {
            setError(t('verification.upload.errors.situation'));
        } finally {
            setSavingSituation(false);
        }
    };

    const getEmploymentDocumentTypes = () => {
        const role = user?.role || 'tenant';
        const rolePrefs = user?.preferences?.[role] || user?.preferences || {};
        const contractType = rolePrefs?.contract_type;
        const situation = rolePrefs?.situation;

        if (situation === 'young_professional' || contractType === 'cdi' || contractType === 'cdd' || contractType === 'interim') {
            return [
                { value: 'payslip', label: t('docs.payslip', undefined, 'Last 3 Payslips'), captures: 3, recommended: true },
                { value: 'employer_certificate', label: t('docs.employer_cert', undefined, 'Employer Certificate / Job Promise'), captures: 1, recommended: situation === 'young_professional' || contractType === 'cdd' },
                { value: 'contract', label: t('docs.contract', undefined, 'Employment Contract'), captures: 1 },
                { value: 'tax_return', label: t('docs.tax_return', undefined, 'Latest Tax Return'), captures: 1, recommended: true },
            ];
        }
        if (situation === 'student' || contractType === 'student' || contractType === 'internship') {
            return [
                { value: 'student_id', label: t('docs.student_id', undefined, 'Student ID / Enrollment Certificate'), captures: 1 },
                { value: 'internship_contract', label: t('docs.internship_contract', undefined, 'Internship Agreement'), captures: 1, recommended: contractType === 'internship' },
                { value: 'scholarship', label: t('docs.scholarship', undefined, 'Scholarship Notice'), captures: 1 },
            ];
        }
        if (situation === 'self_employed' || contractType === 'self_employed') {
            return [
                { value: 'kbis', label: t('docs.kbis', undefined, 'Kbis Extract / Auto-entrepreneur cert'), captures: 1, recommended: true },
                { value: 'tax_return', label: t('docs.tax_return', undefined, 'Last 2 Tax Returns'), captures: 1, recommended: true },
                { value: 'accounting', label: t('docs.accounting', undefined, 'Latest Accounting Balance'), captures: 1 },
                { value: 'professional_card', label: t('docs.professional_card', undefined, 'Professional Card / Identity Certificate'), captures: 1 },
            ];
        }
        if (situation === 'retired') {
            return [
                { value: 'pension', label: t('docs.pension', undefined, 'Pension / Retirement Proof'), captures: 1, recommended: true },
                { value: 'tax_return', label: t('docs.tax_return', undefined, 'Latest Tax Return'), captures: 1, recommended: true },
                { value: 'bank_statement', label: t('docs.bank_statement', undefined, 'Last 3 Bank Statements'), captures: 3 },
            ];
        }
        if (situation === 'other' || contractType === 'other') {
            return [
                { value: 'tax_return', label: t('docs.tax_return', undefined, 'Latest Tax Return'), captures: 1, recommended: true },
                { value: 'benefits', label: t('docs.benefits', undefined, 'Social / Family Benefits'), captures: 1 },
                { value: 'bank_funds_certificate', label: t('docs.bank_funds', undefined, 'Bank Funds / Wealth Certificate'), captures: 1 },
                { value: 'foreign_tax_return', label: t('docs.foreign_tax', undefined, 'Foreign Tax Return'), captures: 1 },
            ];
        }
        return [
            { value: 'payslip', label: t('docs.payslip', undefined, 'Last 3 Payslips'), captures: 3, recommended: true },
            { value: 'contract', label: t('docs.contract', undefined, 'Employment Contract / Certificate'), captures: 1 },
            { value: 'tax_return', label: t('docs.tax_return', undefined, 'Latest Tax Return'), captures: 1 },
        ];
    };

    const getDocumentTypes = () => {
        if (verificationType === 'identity') {
            return IDENTITY_DOC_TYPES;
        }
        if (verificationType === 'property') {
            const landlordPrefs = user?.preferences?.landlord || {};
            const isProfessional = landlordPrefs.property_count === '5_100' || landlordPrefs.property_count === '100_plus';
            return [
                // The check matches the owner's name on the tax notice, so that is the one to send.
                { value: 'property_tax_notice', label: t('docs.property_tax_notice', undefined, 'Property Tax Notice (Taxe foncière)'), captures: 1, recommended: true },
                { value: 'property_deed', label: t('docs.property_deed', undefined, 'Property Deed (Titre de propriété)'), captures: 1, recommended: false },
                ...(isProfessional ? [
                    { value: 'kbis', label: t('docs.company_kbis', undefined, 'Company Kbis (Professional Landlord)'), captures: 1, recommended: true },
                    { value: 'management_mandate', label: t('docs.management_mandate', undefined, 'Management Mandate (for Agencies)'), captures: 1 },
                ] : []),
            ];
        }
        return getEmploymentDocumentTypes();
    };

    const documentTypes = getDocumentTypes();
    const selectedDocType = documentTypes.find(dt => dt.value === documentType);

    // ── File upload for employment / property ────────────────────────────

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            const selectedFiles = Array.from(e.target.files);
            const hasHeic = selectedFiles.some(f => /\.heic|\.heif$/i.test(f.name));
            if (hasHeic) toast.success(t('verification.upload.heic'));
            setFiles(selectedFiles);
            setError('');
        }
    };

    const requireConsent = () => {
        if (!consent) {
            setError(t('verification.upload.consentRequired', undefined,
                'Please consent to automated document analysis to continue'));
            return false;
        }
        return true;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!files.length || !documentType) {
            setError(t('verification.upload.errors.missing'));
            return;
        }
        if (!requireConsent()) return;
        setUploading(true);
        setError('');
        try {
            for (let i = 0; i < files.length; i++) {
                const formData = new FormData();
                formData.append('file', files[i]);
                formData.append('document_type', documentType);
                formData.append('side', i === 0 ? 'front' : 'back');
                const endpoint = verificationType === 'property' ? '/verification/property/upload' : '/verification/income/upload';
                const { data } = await apiClient.client.post(endpoint, formData, {
                    params: { document_type: documentType, ...(verificationType === 'property' && { property_id: selectedPropertyId }) }
                });
                // Read, but it doesn't tie the owner to this home: the server answers without an error.
                if (verificationType === 'property' && !data.property_control) {
                    setFailures((n) => n + 1);
                    setError(t('verification.upload.refusals.property_not_matched'));
                    return;
                }
            }
            onSuccessAction();
        } catch (err: any) {
            setFailures((n) => n + 1);
            setError(refusalText(err, t, t('verification.upload.errors.upload')));
        } finally {
            setUploading(false);
        }
    };

    // ════════════════════════════════════════════════════════════════════════
    // RENDER — situation gate (tenants only): asked first, drives the
    // employment-document checklist later in the flow (getEmploymentDocumentTypes)
    // ════════════════════════════════════════════════════════════════════════

    // The hub around this component owns the step's title and intro, so the
    // views below start straight at the form, with no heading of their own.

    if (verificationType === 'identity' && (user?.role || 'tenant') === 'tenant' && !user?.preferences?.tenant?.situation) {
        return (
            <div className="w-full max-w-xl">
                <h3 className="text-zinc-950">{t('verification.upload.situationTitle')}</h3>
                <p className="mt-1 text-[15px] text-zinc-600">{t('verification.upload.situationDesc')}</p>
                <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
                    {SITUATION_OPTIONS.map(opt => (
                        <button
                            key={opt.value}
                            type="button"
                            disabled={savingSituation}
                            onClick={() => handleSituationChange(opt.value)}
                            className="flex min-h-12 items-center rounded-[1.25rem] border border-zinc-200 bg-white px-5 py-3 text-left text-[15px] font-semibold text-zinc-950 transition-colors hover:border-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold disabled:opacity-50">
                            {t(`verification.upload.situations.${opt.value}`, undefined, opt.label)}
                        </button>
                    ))}
                </div>
                {error && <ErrorNote message={error} />}
            </div>
        );
    }

    // ════════════════════════════════════════════════════════════════════════
    // RENDER — desktop identity: QR code
    // ════════════════════════════════════════════════════════════════════════

    // GDPR Art. 9 gate — no selfie UI (QR or direct capture) before consent
    if (verificationType === 'identity' && bioConsented !== true) {
        return (
            <BiometricConsentScreen
                loading={bioConsented === null}
                onConsentedAction={() => setBioConsented(true)}
            />
        );
    }

    if (verificationType === 'identity' && !isMobile) {
        return (
            <div className="w-full">
                {qrLoading && (
                    <p className="flex items-center gap-3 py-10 text-[15px] text-zinc-600" role="status">
                        <Loader2 className="h-5 w-5 animate-spin text-gold-ink motion-reduce:animate-none" aria-hidden="true" />
                        {t('verification.upload.qr.making')}
                    </p>
                )}

                {!qrLoading && !qrSession && error && (
                    <div className="max-w-xl">
                        <ErrorNote message={error} />
                        <Button variant="secondary" className="mt-4" onClick={() => { setError(''); createQrSession(); }}>
                            {t('verification.upload.qr.retry')}
                        </Button>
                    </div>
                )}

                {qrSession && (
                    <div className="grid items-start gap-6 md:grid-cols-[auto_minmax(0,1fr)]">
                        <Card className="flex flex-col items-center">
                            <div className="rounded-2xl bg-white p-2">
                                <QRCodeSVG value={qrSession.captureUrl} size={200} level="H" includeMargin={false} />
                            </div>
                            <p className="mt-4 flex items-center gap-2 text-[13px] font-semibold text-zinc-700" role="status">
                                <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold opacity-60 motion-reduce:animate-none" />
                                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-gold-ink" />
                                </span>
                                {t('verification.upload.qr.live')}
                            </p>
                        </Card>

                        <div className="min-w-0">
                            <p className="text-[15px] text-zinc-700">{t('verification.upload.qr.intro')}</p>
                            <h3 className="mt-5 text-[1.15rem] text-zinc-950">{t('verification.upload.qr.stepsTitle')}</h3>
                            <ol className="mt-3 space-y-3">
                                {[1, 2, 3, 4].map((n) => (
                                    <li key={n} className="flex items-start gap-3 text-[15px] text-zinc-700">
                                        <span className="flex h-6 w-6 flex-none items-center justify-center rounded-full border border-gold-line bg-gold-wash font-display text-[13px] text-gold-text" aria-hidden="true">{n}</span>
                                        <span>{t(`verification.upload.qr.step${n}`)}</span>
                                    </li>
                                ))}
                            </ol>
                            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-zinc-200 pt-4">
                                <p className="text-[13px] text-zinc-600">
                                    {t('verification.upload.qr.expiresAt', { time: new Date(qrSession.expiresAt).toLocaleTimeString(localeOf(language), { hour: '2-digit', minute: '2-digit' }) })}
                                </p>
                                <button
                                    type="button"
                                    onClick={() => copyToClipboard(qrSession.captureUrl)}
                                    className="inline-flex min-h-11 items-center border-b border-gold text-sm font-semibold text-gold-text hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">
                                    {t('verification.upload.qr.copy')}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        );
    }

    // ════════════════════════════════════════════════════════════════════════
    // RENDER — mobile identity redirect
    // ════════════════════════════════════════════════════════════════════════

    if (verificationType === 'identity' && isMobile) {
        return (
            <div className="w-full max-w-xl">
                <p className="text-[15px] text-zinc-700">{t('verification.upload.mobile.intro')}</p>
                {qrLoading ? (
                    <p className="mt-5 flex items-center gap-3 text-[15px] text-zinc-600" role="status">
                        <Loader2 className="h-5 w-5 animate-spin text-gold-ink motion-reduce:animate-none" aria-hidden="true" />
                        {t('verification.upload.mobile.loading')}
                    </p>
                ) : (
                    <Button arrow className="mt-5 w-full sm:w-auto" onClick={createQrSession}>
                        {t('verification.upload.mobile.start')}
                    </Button>
                )}
                {error && <ErrorNote message={error} />}
            </div>
        );
    }

    // ════════════════════════════════════════════════════════════════════════
    // RENDER — employment & property: standard file upload form
    // ════════════════════════════════════════════════════════════════════════

    // Landlords: their profile decides whether company papers are offered.
    // Shown only when it is known, never as a placeholder.
    const profileLine = (() => {
        const role = user?.role || 'tenant';
        const rolePrefs = user?.preferences?.[role] || user?.preferences || {};
        let questionId = 'contract_type';
        if (role === 'landlord' || role === 'property_manager') questionId = 'property_count';
        else if (rolePrefs.situation) questionId = 'situation';
        else if (rolePrefs.contract_type) questionId = 'contract_type';
        const value = rolePrefs[questionId];
        if (!value) return '';
        if (value === '1_4' || value === '5_100' || value === '100_plus') return t(`verification.upload.propertyCount.${value}`);
        const translationRole = (role === 'landlord' || role === 'property_manager') ? 'landlord' : 'tenant';
        const translated = t(`onboarding.questions.${translationRole}.${questionId}.options.${value}`, undefined, '');
        if (translated) return translated;
        return typeof value === 'string' ? value.replace(/_/g, ' ') : String(value);
    })();

    return (
        <form onSubmit={handleSubmit} className="w-full max-w-2xl space-y-5">
            <Card className="space-y-6 p-5 sm:p-6">
                {verificationType === 'property' && !propertyId && (
                    <div>
                        <label htmlFor="vu-property" className={labelClass}>
                            {loadingProps ? t('verification.upload.propertyLoading') : t('verification.upload.propertyLabel')}
                        </label>
                        {properties.length > 0 ? (
                            <SelectField id="vu-property" value={selectedPropertyId} onChange={e => setSelectedPropertyId(e.target.value)} required>
                                <option value="">{t('verification.upload.propertyPlaceholder')}</option>
                                {properties.map(p => <option key={p.id} value={p.id}>{p.title} - {p.city}</option>)}
                            </SelectField>
                        ) : !loadingProps && (
                            <div className="mt-2 rounded-2xl border border-dashed border-zinc-300 p-4">
                                <p className="text-[15px] text-zinc-700">{t('verification.upload.noProperties')}</p>
                                <TallLink href="/properties/new" className="mt-1">{t('verification.upload.addProperty')}</TallLink>
                            </div>
                        )}
                    </div>
                )}

                {/* Profile situation — editable for tenant employment verification, since it
                    drives which KYC documents getEmploymentDocumentTypes() below requests */}
                {verificationType === 'employment' && (user?.role || 'tenant') === 'tenant' ? (
                    <div>
                        <label htmlFor="vu-situation" className={labelClass}>{t('verification.upload.situationLabel')}</label>
                        <SelectField
                            id="vu-situation"
                            value={user?.preferences?.tenant?.situation || ''}
                            onChange={e => handleSituationChange(e.target.value)}
                            disabled={savingSituation}
                            required>
                            <option value="">{t('verification.upload.situationPlaceholder')}</option>
                            {SITUATION_OPTIONS.map(opt => (
                                <option key={opt.value} value={opt.value}>
                                    {t(`verification.upload.situations.${opt.value}`, undefined, opt.label)}
                                </option>
                            ))}
                        </SelectField>
                    </div>
                ) : profileLine ? (
                    <p className="text-sm text-zinc-600">
                        {t('verification.upload.profileLabel')} <span className="font-semibold text-zinc-900">{profileLine}</span>
                    </p>
                ) : null}

                {/* Document types as a short list of choices: long names wrap
                    instead of being clipped inside a select on a phone. */}
                <fieldset>
                    <legend className={labelClass}>{t('verification.upload.docTypeLabel')}</legend>
                    <div className="mt-2 grid gap-2">
                        {documentTypes.map(type => {
                            const picked = documentType === type.value;
                            return (
                                <label
                                    key={type.value}
                                    className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-[1.25rem] px-4 py-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold ${
                                        picked ? 'border-2 border-gold bg-gold-wash' : 'border border-zinc-200 bg-white hover:border-gold'
                                    }`}
                                >
                                    <input
                                        type="radio"
                                        name="vu-document-type"
                                        value={type.value}
                                        checked={picked}
                                        onChange={() => { setDocumentType(type.value); setFiles([]); }}
                                        required
                                        className="sr-only"
                                    />
                                    <span
                                        aria-hidden="true"
                                        className={`h-5 w-5 flex-none rounded-full ${picked ? 'border-[6px] border-gold-ink bg-white' : 'border-2 border-zinc-400'}`}
                                    />
                                    <span className="min-w-0 flex-1 text-[15px] font-semibold leading-snug text-zinc-950">{type.label}</span>
                                    {(type as any).recommended && <Chip tone="done">{t('verification.upload.recommended')}</Chip>}
                                </label>
                            );
                        })}
                    </div>
                </fieldset>

                <div>
                    <p className={labelClass} id="vu-file-label">{t('verification.upload.fileLabel')}</p>
                    <div className="group relative mt-2">
                        <input type="file" onChange={handleFileChange} accept="image/*,application/pdf" aria-labelledby="vu-file-label" className="peer absolute inset-0 z-20 cursor-pointer opacity-0" required />
                        <div className="flex w-full flex-col items-center gap-3 rounded-[1.5rem] border-2 border-dashed border-gold-line bg-paper px-4 py-8 text-center transition-colors group-hover:border-gold peer-focus-visible:border-gold peer-focus-visible:ring-2 peer-focus-visible:ring-gold/40">
                            <span className="flex h-12 w-12 items-center justify-center rounded-full border border-gold-line bg-gold-wash text-gold-ink" aria-hidden="true">
                                <Upload className="h-5 w-5" />
                            </span>
                            <p className="max-w-full break-words text-[15px] font-semibold text-zinc-950">
                                {files.length > 0 ? files[0].name : t('verification.upload.filePick')}
                            </p>
                            <p className="text-[13px] text-zinc-600">{t('verification.upload.fileFormats')}</p>
                        </div>
                    </div>
                </div>

                {documentType === 'student_id' && <p className="text-[13px] text-zinc-600">{t('verification.upload.studentHint')}</p>}
            </Card>

            {error && <RefusalNote message={error} failures={failures} />}

            {/* AI-processing consent (GDPR — documents analysed transiently, then discarded) */}
            <label className="flex cursor-pointer select-none items-start gap-3 px-1 py-1">
                <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 h-5 w-5 shrink-0 accent-gold-ink"
                />
                <span className="text-[13px] leading-relaxed text-zinc-600">
                    {t('verification.upload.consent', undefined,
                        'I consent to secure, automated analysis of my uploaded document to extract only the information required for verification. Documents are processed transiently and permanently deleted immediately after — they are never stored.')}{' '}
                    <a href="/legal/privacy" target="_blank" rel="noopener noreferrer" className="font-semibold text-gold-text underline underline-offset-2 hover:text-zinc-950">
                        {t('verification.upload.consentLink', undefined, 'Privacy Policy')}
                    </a>
                </span>
            </label>

            <Button type="submit" disabled={uploading || files.length === 0 || !consent} className="w-full sm:w-auto">
                {uploading && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
                {uploading ? t('verification.upload.uploading') : t('verification.upload.submit')}
            </Button>
        </form>
    );
}

function ErrorNote({ message }: { message: string }) {
    return (
        <p role="alert" className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {message}
        </p>
    );
}
