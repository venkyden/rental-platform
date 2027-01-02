import { useLanguage } from '@/lib/LanguageContext';
import { Card } from '@/components/ui/Card';
import { TickList, TickRow } from '@/components/ui/Tick';
import { buttonClasses } from '@/components/ui/Button';
import { ANNEXES, type Answers } from './leaseFields';

/** The diagnostics joined to the lease. `kept` are those already with the lease being corrected. */
export function LeaseAnnexes({ answers, files, kept, onFile }: {
    answers: Answers; files: Record<string, File>; kept: string[]; onFile: (kind: string, file: File) => void;
}) {
    const { t } = useLanguage();
    return (
        <Card id="annexes">
            <h2 className="text-2xl text-zinc-950">{t('leaseForm.sections.annexes')}</h2>
            <p className="mt-1.5">{t('leaseForm.annexes.intro')}</p>
            <div className="mt-3">
                <TickList ruled label={t('leaseForm.sections.annexes')}>
                    {ANNEXES.map(({ kind, needed }) => {
                        const chosen = files[kind]?.name ?? (kept.includes(kind) ? t('leaseForm.annexes.kept') : '');
                        return (
                            <TickRow
                                key={kind}
                                done={!!chosen}
                                detail={chosen || t(needed(answers) ? 'leaseForm.annexes.beforeSigning' : `leaseForm.annexes.if.${kind}`, undefined, ' ')}
                                action={
                                    <label className={buttonClasses('secondary', 'cursor-pointer !px-4 !py-2 focus-within:ring-2 focus-within:ring-gold')}>
                                        {t(chosen ? 'leaseForm.annexes.replace' : 'leaseForm.annexes.add')}
                                        <span className="sr-only"> {t(`leaseForm.annexes.names.${kind}`)}</span>
                                        <input
                                            type="file" accept="application/pdf" className="sr-only" name={`annex-${kind}`}
                                            onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(kind, f); e.target.value = ''; }}
                                        />
                                    </label>
                                }
                            >
                                {t(`leaseForm.annexes.names.${kind}`)}
                            </TickRow>
                        );
                    })}
                </TickList>
            </div>
            <p className="mt-4 text-sm">
                {t('leaseForm.annexes.erpHelp')}{' '}
                <a href="https://errial.georisques.gouv.fr/" target="_blank" rel="noopener noreferrer" className="font-semibold text-gold-text underline underline-offset-4">{t('leaseForm.annexes.erpLink')}</a>
            </p>
        </Card>
    );
}
