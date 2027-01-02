import { FileText } from 'lucide-react';
import { downloadPdf } from '@/lib/downloadPdf';
import { useLanguage } from '@/lib/LanguageContext';
import { ButtonLink } from '@/components/ui/Button';

/** The notice and the diagnostics that go with the lease, and what still has to be added before signing. */
export function LeaseFiles({ leaseId, files, missing, isLandlord, busy, open }: {
    leaseId: string; files: string[]; missing: string[]; isLandlord: boolean; busy: boolean;
    open: (download: () => Promise<unknown>, failure: string) => void;
}) {
    const { t } = useLanguage();
    const name = (kind: string) => t(kind === 'notice' ? 'esign.document.notice' : `leaseForm.annexes.names.${kind}`);
    return (
        <>
            {files.length > 0 && (
                <div className="mb-8">
                    <h4 className="text-lg text-zinc-950">{t('esign.document.joined')}</h4>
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
                    <p className="font-semibold text-zinc-950">{t('esign.document.missing', { reports: missing.map(name).join(', ') })}</p>
                    {isLandlord && <ButtonLink href={`/leases/${leaseId}/edit#annexes`} className="mt-4" arrow>{t('esign.document.add')}</ButtonLink>}
                </div>
            )}
        </>
    );
}
