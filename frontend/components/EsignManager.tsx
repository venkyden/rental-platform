'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import SignatureCanvas from 'react-signature-canvas';
import { apiClient } from '@/lib/api';
import { downloadPdf, sha256Hex } from '@/lib/downloadPdf';
import { useLanguage } from '@/lib/LanguageContext';
import { Button } from '@/components/ui/Button';
import { TallLink } from '@/components/tenant/TallLink';
import { FirstPayment } from '@/components/lease/FirstPayment';
import { LeaseBlocked, RedoLease, type ForbiddenPassage } from '@/components/lease/LeaseBlocked';
import { LeaseChanges } from '@/components/lease/LeaseChanges';
import { LeaseFiles } from '@/components/lease/LeaseFiles';
import { Loader2, FileText, ShieldCheck, UploadCloud, PenLine, Clock, Download, AlertTriangle, BadgeCheck } from 'lucide-react';

interface EsignStatus {
    lease_id: string;
    status: string;
    your_party: 'landlord' | 'tenant';
    for_owner?: boolean;
    you_signed: boolean;
    document_present: boolean;
    document_source: string | null;
    files?: string[];
    reports_missing?: string[];
    legality_status: string | null;
    legality_flags: string[];
    legality_notes: string[];
    blocked?: ForbiddenPassage[];
    review?: string | null;
    lease_type?: string;
    signed_parties: string[];
    fully_signed: boolean;
}

interface EsignManagerProps {
    leaseId: string;
}

export default function EsignManager({ leaseId }: EsignManagerProps) {
    const { t, language } = useLanguage();
    const fr = language === 'fr';
    const [status, setStatus] = useState<EsignStatus | null>(null);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    // signing inputs
    const sigPadRef = useRef<SignatureCanvas | null>(null);
    const [typedName, setTypedName] = useState('');
    const [consent, setConsent] = useState(false);
    const [mandate, setMandate] = useState(false);
    // step-up: a one-time code emailed to the signer, required by /sign
    const [code, setCode] = useState('');
    const [codeSent, setCodeSent] = useState(false);

    // SHA-256 of the lease this person opened: the server refuses a code or a
    // signature if the landlord has replaced the file since.
    const [readHash, setReadHash] = useState('');

    const readLease = () => handleDownload(async () => {
        const bytes = await downloadPdf(`/leases/${leaseId}/download`, `Bail_${leaseId}.pdf`);
        setReadHash(await sha256Hex(bytes));
    }, t('esign.error.document'));

    /** The lease was replaced or its state moved on: start again from the current one. */
    const restartIfStale = async (err: any) => {
        if (err.response?.status !== 409) return;
        setReadHash('');
        setConsent(false);
        setCode('');
        setCodeSent(false);
        await loadStatus();
    };

    const requestCode = async () => {
        if (!readHash) {
            setError(t('esign.error.notRead'));
            return;
        }
        setBusy(true);
        setError('');
        try {
            await apiClient.client.post(`/esign/leases/${leaseId}/sign-code`, { document_hash: readHash });
            setCodeSent(true);
        } catch (err: any) {
            setError(err.response?.data?.detail || t('esign.code.sendFailed', undefined, fr ? "Le code n'a pas pu être envoyé" : 'The code could not be sent'));
            await restartIfStale(err);
        } finally {
            setBusy(false);
        }
    };

    const loadStatus = useCallback(async () => {
        try {
            const res = await apiClient.client.get(`/esign/leases/${leaseId}/status`);
            setStatus(res.data);
        } catch (err: any) {
            setError(err.response?.data?.detail || t('esign.error.load', undefined, 'Could not load the signing status'));
        } finally {
            setLoading(false);
        }
    }, [leaseId, t]);

    useEffect(() => { loadStatus(); }, [loadStatus]);

    const handleUpload = async (file: File) => {
        if (file.type !== 'application/pdf') {
            setError(t('esign.error.notPdf', undefined, 'The lease must be a PDF file'));
            return;
        }
        setBusy(true);
        setError('');
        try {
            const form = new FormData();
            form.append('file', file);
            await apiClient.client.post(`/esign/leases/${leaseId}/document`, form);
            await loadStatus();
        } catch (err: any) {
            setError(err.response?.data?.detail || t('esign.error.upload', undefined, 'Upload failed'));
        } finally {
            setBusy(false);
        }
    };

    const handleSign = async () => {
        if (!readHash) {
            setError(t('esign.error.notRead'));
            return;
        }
        const drawn = sigPadRef.current && !sigPadRef.current.isEmpty()
            ? sigPadRef.current.getCanvas().toDataURL('image/png')
            : null;
        if (!drawn && !typedName.trim()) {
            setError(t('esign.error.noSignature', undefined, 'Draw or type your signature'));
            return;
        }
        if (!consent) {
            setError(t('esign.error.noConsent', undefined, 'You must consent to sign electronically'));
            return;
        }
        if (status?.for_owner && !mandate) {
            setError(t('agency.lease.mandateMissing'));
            return;
        }
        if (!/^\d{6}$/.test(code.trim())) {
            setError(t('esign.code.missing', undefined, fr ? 'Saisissez le code à 6 chiffres reçu par e-mail' : 'Enter the 6-digit code from your email'));
            return;
        }
        setBusy(true);
        setError('');
        try {
            await apiClient.client.post(`/esign/leases/${leaseId}/sign`, {
                signature_image: drawn,
                typed_name: drawn ? null : typedName.trim(),
                consent: true,
                mandate: Boolean(status?.for_owner) && mandate,
                code: code.trim(),
                document_hash: readHash,
            });
            setCode('');
            setCodeSent(false);
            setTypedName('');
            sigPadRef.current?.clear();
            await loadStatus();
        } catch (err: any) {
            setError(err.response?.data?.detail || t('esign.error.sign', undefined, 'Signing failed'));
            await restartIfStale(err);
        } finally {
            setBusy(false);
        }
    };

    const handleDownload = async (download: () => Promise<unknown>, failure: string) => {
        setBusy(true);
        setError('');
        try {
            await download();
        } catch {
            setError(failure);
        } finally {
            setBusy(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center gap-3 text-zinc-400 py-8">
                <Loader2 className="w-5 h-5 animate-spin" />
                {t('esign.loading', undefined, 'Loading signing status…')}
            </div>
        );
    }

    if (!status) {
        return <div className="text-rose-600 py-8">{error || t('esign.error.load', undefined, 'Could not load the signing status')}</div>;
    }

    const isLandlord = status.your_party === 'landlord';
    if (status.status === 'cancelled') return <p className="py-8">{t('esign.cancelled')}</p>;

    const needsUpload = !status.document_present;
    const missing = status.reports_missing ?? [];
    const blocked = status.blocked ?? [];
    const canSignNow = blocked.length === 0 && status.document_present && !status.you_signed && !status.fully_signed;
    // The official model exists for every type but the mobility lease.
    const redo = isLandlord && !status.fully_signed && status.document_source === 'uploaded' && status.lease_type !== 'mobilite';
    const waitingForOther = blocked.length === 0 && status.you_signed && !status.fully_signed;

    return (
        <div className="mt-6 border-t border-zinc-100 pt-10">
            <h3 className="text-2xl font-black text-zinc-900 mb-2 flex items-center gap-4 uppercase tracking-tighter">
                <PenLine className="w-6 h-6" />
                {t('esign.title', undefined, 'Electronic signature')}
            </h3>
            <p className="text-sm text-zinc-500 mb-8 max-w-2xl">
                {t(status.document_source === 'generated' ? 'esign.subtitleOfficial' : 'esign.subtitle')}
            </p>

            {error && (
                <div className="mb-6 px-4 py-3 bg-rose-50 border border-rose-200 text-rose-700 text-sm rounded">
                    {error}
                </div>
            )}

            {/* Step state banner */}
            <div className="mb-8 flex flex-wrap gap-2 text-xs font-black uppercase tracking-widest">
                <span className={`px-3 py-1.5 rounded ${status.document_present && blocked.length === 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-zinc-100 text-zinc-400'}`}>
                    1. {t('esign.step.document', undefined, 'Lease uploaded')}
                </span>
                <span className={`px-3 py-1.5 rounded ${status.signed_parties.includes('landlord') ? 'bg-emerald-100 text-emerald-700' : 'bg-zinc-100 text-zinc-400'}`}>
                    2. {t('esign.step.landlord', undefined, 'Landlord signed')}
                </span>
                <span className={`px-3 py-1.5 rounded ${status.signed_parties.includes('tenant') ? 'bg-emerald-100 text-emerald-700' : 'bg-zinc-100 text-zinc-400'}`}>
                    3. {t('esign.step.tenant', undefined, 'Tenant signed')}
                </span>
                <span className={`px-3 py-1.5 rounded ${status.fully_signed ? 'bg-emerald-100 text-emerald-700' : 'bg-zinc-100 text-zinc-400'}`}>
                    4. {t('esign.step.evidence', undefined, 'Proof issued')}
                </span>
            </div>

            {blocked.length > 0 && (
                <LeaseBlocked leaseId={leaseId} passages={blocked} review={status.review} isLandlord={isLandlord} redo={redo} busy={busy} replace={handleUpload} reload={loadStatus} />
            )}

            {/* Legality red-line result (§5.6): both people see the points before they sign (LU-6) */}
            {status.document_present && status.legality_status === 'VALIDATED' && (
                <div className="mb-8 flex items-center gap-3 px-4 py-3 bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm rounded">
                    <BadgeCheck className="w-5 h-5 shrink-0" />
                    {t('esign.legality.validated')}
                </div>
            )}
            {blocked.length === 0 && status.document_present && status.legality_status !== 'VALIDATED' && (status.legality_flags?.length ?? 0) > 0 && (
                <div className="mb-8 px-4 py-3 bg-amber-50 border border-amber-200 text-amber-800 text-sm rounded">
                    <div className="flex items-center gap-2 font-black uppercase tracking-tight mb-2">
                        <AlertTriangle className="w-5 h-5 shrink-0" />
                        {t('esign.legality.flaggedTitle')}
                    </div>
                    <p className="mb-2">
                        {t('esign.legality.flaggedBody')}
                    </p>
                    <ul className="list-disc pl-5 space-y-1">
                        {status.legality_notes?.map((note, i) => (<li key={i}>{note}</li>))}
                    </ul>
                    {redo && <RedoLease leaseId={leaseId} />}
                </div>
            )}

            {/* The exact file being signed: read it before signing, keep it after. */}
            {status.document_present && (
                <button
                    type="button"
                    onClick={readLease}
                    disabled={busy}
                    className="mb-8 inline-flex items-center gap-2 min-h-11 border border-zinc-300 text-zinc-900 font-bold px-5 py-2 rounded-lg disabled:opacity-50"
                >
                    <FileText className="w-4 h-4" aria-hidden="true" />
                    {t(status.fully_signed ? 'esign.document.keep' : 'esign.document.read')}
                </button>
            )}

            <LeaseFiles leaseId={leaseId} files={status.files ?? []} missing={missing} isLandlord={isLandlord} busy={busy} open={handleDownload} added={loadStatus} />

            {/* Upload — landlord only */}
            {needsUpload && isLandlord && (
                <label className="block border-2 border-dashed border-zinc-300 rounded-xl p-8 text-center cursor-pointer hover:border-zinc-900 transition-colors">
                    <UploadCloud className="w-8 h-8 mx-auto mb-3 text-zinc-400" />
                    <span className="block font-black uppercase tracking-tight text-zinc-900">
                        {t('esign.upload.cta', undefined, 'Upload your lease (PDF)')}
                    </span>
                    <span className="block text-xs text-zinc-400 mt-1">
                        {t('esign.upload.hint', undefined, 'Your own lease document. Roomivo does not modify it.')}
                    </span>
                    <input
                        type="file"
                        accept="application/pdf"
                        className="hidden"
                        disabled={busy}
                        onChange={(e) => { const f = e.target.files?.[0]; if (f) handleUpload(f); }}
                    />
                </label>
            )}

            {/* Upload pending — tenant waiting */}
            {needsUpload && !isLandlord && (
                <div className="flex items-center gap-3 text-zinc-500 py-6">
                    <Clock className="w-5 h-5" />
                    {t('esign.upload.waiting', undefined, 'Waiting for the landlord to upload the lease.')}
                </div>
            )}

            {/* Sign */}
            {canSignNow && (
                <div className="max-w-xl">
                    <div className="flex items-center gap-2 mb-3 text-sm text-zinc-600">
                        <FileText className="w-4 h-4" />
                        {t('esign.sign.ready', undefined, 'The lease is ready for your signature.')}
                    </div>

                    <label className="block text-xs font-black uppercase tracking-widest text-zinc-400 mb-2">
                        {t('esign.sign.draw', undefined, 'Draw your signature')}
                    </label>
                    <div className="border border-zinc-300 rounded-lg overflow-hidden bg-white mb-2">
                        <SignatureCanvas
                            ref={sigPadRef}
                            penColor="#1A3C6E"
                            canvasProps={{ className: 'w-full h-40' }}
                        />
                    </div>
                    <button
                        type="button"
                        onClick={() => sigPadRef.current?.clear()}
                        className="text-xs text-zinc-400 hover:text-zinc-900 mb-6"
                    >
                        {t('esign.sign.clear', undefined, 'Clear')}
                    </button>

                    <div className="text-xs font-black uppercase tracking-widest text-zinc-400 mb-2">
                        {t('esign.sign.orTyped', undefined, 'Or type your full name')}
                    </div>
                    <input
                        type="text"
                        value={typedName}
                        onChange={(e) => setTypedName(e.target.value)}
                        placeholder={t('esign.sign.typedPlaceholder', undefined, 'Full legal name')}
                        className="w-full border border-zinc-300 rounded-lg px-4 py-3 mb-6 text-sm"
                    />

                    <label className="flex items-start gap-3 mb-6 text-sm text-zinc-600 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={consent}
                            onChange={(e) => setConsent(e.target.checked)}
                            className="mt-1"
                        />
                        <span>{t('esign.sign.consent', undefined, 'I consent to signing this lease electronically (eIDAS simple signature). I confirm my identity has been verified by Roomivo.')}</span>
                    </label>

                    {status.for_owner && (
                        <label className="mb-6 flex cursor-pointer items-start gap-3 text-sm text-zinc-600">
                            <input type="checkbox" checked={mandate} onChange={(e) => setMandate(e.target.checked)} className="mt-1" />
                            <span>{t('agency.lease.mandate')}</span>
                        </label>
                    )}

                    <div className="text-xs font-black uppercase tracking-widest text-zinc-400 mb-2">
                        {t('esign.code.label', undefined, fr ? 'Code de confirmation' : 'Confirmation code')}
                    </div>
                    <p className="text-sm text-zinc-600 mb-3">
                        {codeSent
                            ? t('esign.code.sent', undefined, fr ? 'Code envoyé à votre adresse e-mail. Il expire dans 10 minutes.' : 'Code sent to your email. It expires in 10 minutes.')
                            : t('esign.code.why', undefined, fr ? 'Pour signer, nous vous envoyons un code par e-mail : votre session seule ne suffit pas.' : 'To sign, we email you a code, so your session alone is not enough.')}
                    </p>
                    <div className="flex gap-3 mb-6">
                        <input
                            type="text"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            maxLength={6}
                            value={code}
                            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                            placeholder="123456"
                            className="w-36 border border-zinc-300 rounded-lg px-4 py-3 text-sm tracking-widest"
                        />
                        <button
                            type="button"
                            onClick={requestCode}
                            disabled={busy}
                            className="text-sm font-bold text-zinc-900 underline disabled:opacity-50"
                        >
                            {codeSent
                                ? t('esign.code.resend', undefined, fr ? 'Renvoyer un code' : 'Send a new code')
                                : t('esign.code.send', undefined, fr ? 'Recevoir le code par e-mail' : 'Email me a code')}
                        </button>
                    </div>

                    <button
                        type="button"
                        onClick={handleSign}
                        disabled={busy}
                        className="inline-flex items-center gap-2 bg-zinc-900 text-white font-black uppercase tracking-tight px-6 py-3 rounded-lg disabled:opacity-50"
                    >
                        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <PenLine className="w-4 h-4" />}
                        {t('esign.sign.submit', undefined, 'Sign the lease')}
                    </button>
                </div>
            )}

            {/* Waiting for the other party */}
            {waitingForOther && (
                <div className="flex items-center gap-3 text-zinc-500 py-6">
                    <Clock className="w-5 h-5" />
                    {t('esign.sign.waitingOther', undefined, 'You have signed. Waiting for the other party to sign.')}
                </div>
            )}

            {isLandlord && !status.fully_signed && (
                <LeaseChanges leaseId={leaseId} written={status.document_source === 'generated'} signed={status.signed_parties.length > 0} />
            )}

            {/* Fully signed */}
            {status.fully_signed && (
                <div className="rounded-[1.75rem] border border-gold-line bg-gold-wash p-6">
                    <h2 className="flex items-center gap-3 text-xl text-zinc-950">
                        <ShieldCheck className="h-6 w-6 shrink-0 text-gold-ink" aria-hidden="true" />
                        {t('esign.done.title', undefined, 'Lease signed by both parties')}
                    </h2>
                    <p className="mt-2 max-w-2xl text-[15px] text-zinc-700">{t('esign.done.body')}</p>
                    <p className="mb-5 mt-2 max-w-2xl text-[15px] text-zinc-700">{t('esign.done.next')}</p>
                    <Button
                        onClick={() => handleDownload(() => downloadPdf(`/esign/leases/${leaseId}/evidence.pdf`, `Roomivo_signature_${leaseId}.pdf`), t('esign.error.evidence'))}
                        disabled={busy}
                    >
                        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                        {t('esign.done.download', undefined, 'Download proof of signature')}
                    </Button>
                    <TallLink href={`/leases/${leaseId}/inventory`} className="ml-0 mt-3 sm:ml-5 sm:mt-0">{t('inventory.link')}</TallLink>
                </div>
            )}
            {status.fully_signed && <FirstPayment leaseId={leaseId} />}
        </div>
    );
}
