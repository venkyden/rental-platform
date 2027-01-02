import { FileText } from 'lucide-react';
import { downloadPdf } from '@/lib/downloadPdf';
import { useLanguage } from '@/lib/LanguageContext';
import { apiClient } from '@/lib/api';
import { buttonClasses } from '@/components/ui/Button';

/** The notice and the diagnostics that go with the lease, and what the landlord still has to add. It never holds up a signature. */
export function LeaseFiles({ leaseId, files, missing, isLandlord, busy, open, added }: {
    leaseId: string; files: string[]; missing: string[]; isLandlord: boolean; busy: boolean;
    added: () => Promise<void>;
    open: (download: () => Promise<unknown>, failure: string) => void;
}) {
    const { t } = useLanguage();
    const add = (kind: string, file: File) => open(async () => {
        const form = new FormData();
        form.append('file', file);
        await apiClient.client.post(`/leases/${leaseId}/files/${kind}`, form);
        await added();
    }, t('esign.document.addFailed'));
    const name = (kind: string) => t(kind === 'notice' ? 'esign.document.notice' : `leaseForm.annexes.names.${kind}`);
    return (
        <>
            {files.length > 0 && (
                <div className="mb-8">
                    <h4 className="text-lg text-zinc-950">{t('esign.document.joined')}</h4>
                    {files.some((kind) => kind !== 'notice') && <p className="mt-1 text-sm text-zinc-600">{t('esign.document.provided')}</p>}
                    <ul className="mt-1">
                        {files.map((kind) => (
                            <li key={kind}>
                                <button type="button" disabled={busy} className="inline-flex min-h-11 items-center gap-2 text-left font-semibold text-gold-text underline underline-offset-4 disabled:opacity-50"
                                    onClick={() => open(() => downloadPdf(`/leases/${leaseId}/files/${kind}`, `${kind}.pdf`), t('esign.error.document'))}>
                                    <FileText className="h-4 w-4 flex-none" aria-hidden="true" />{name(kind)}
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            {missing.length > 0 && (
                <div className="mb-8 rounded-[1.75rem] border border-gold-line bg-gold-wash p-6">
                    <p className="font-semibold text-zinc-950">{t(isLandlord ? 'esign.document.missingYours' : 'esign.document.missing', { reports: missing.map(name).join(', ') })}</p>
                    {isLandlord && (
                        <div className="mt-4 flex flex-wrap gap-3">
                            {missing.map((kind) => (
                                <label key={kind} className={buttonClasses('secondary', 'cursor-pointer focus-within:ring-2 focus-within:ring-gold')}>
                                    {t('esign.document.add', { report: name(kind) })}
                                    <input type="file" accept="application/pdf" className="sr-only" name={`report-${kind}`} disabled={busy}
                                        onChange={(e) => { const f = e.target.files?.[0]; if (f) add(kind, f); e.target.value = ''; }} />
                                </label>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </>
    );
}
