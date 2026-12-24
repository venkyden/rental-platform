'use client';

import { useState } from 'react';
import { Upload } from 'lucide-react';
import { apiClient } from '@/lib/api';
import { useLanguage } from '@/lib/LanguageContext';
import { TickList, TickRow } from '@/components/ui/Tick';
import { RefusalNote, refusalText } from '@/components/verification/RefusalNote';

const STEPS = ['identity', 'address', 'income', 'tax'] as const;
const MAX_BYTES = 10 * 1024 * 1024;

interface Refused { kind: string; code: string }

/** Papers of a person who stands guarantor: one file with everything, or several. Read, then deleted. */
export function GuarantorPapers({ missing: startMissing, onDone }: { missing?: string[]; onDone: () => void }) {
    const { t } = useLanguage();
    const [missing, setMissing] = useState<string[]>(startMissing ?? [...STEPS]);
    const [consent, setConsent] = useState(false);
    const [reading, setReading] = useState('');
    const [refused, setRefused] = useState<Refused[]>([]);
    const [error, setError] = useState('');
    const [failures, setFailures] = useState(0);

    const send = async (files: File[]) => {
        setError('');
        setRefused([]);
        let left = missing;
        const problems: Refused[] = [];
        try {
            for (const file of files) {
                if (file.size > MAX_BYTES) throw { response: { data: { detail: t('verify.guarantor.papers.tooBig', { name: file.name }) } } };
                setReading(file.name);
                const form = new FormData();
                form.append('file', file);
                form.append('consent', 'true');
                const { data } = await apiClient.client.post('/verification/guarantor/papers', form);
                left = data.missing;
                problems.push(...data.refused);
                setMissing(left);
                if (left.length === 0) return onDone();
            }
            if (problems.length) setFailures((n) => n + 1);
        } catch (err) {
            setFailures((n) => n + 1);
            setError(refusalText(err, t, t('verify.guarantor.papers.failed')));
        } finally {
            setRefused(problems);
            setReading('');
        }
    };

    const unique = refused.filter((r, i) => refused.findIndex((o) => o.kind === r.kind && o.code === r.code) === i);

    return (
        <div className="space-y-6 text-left">
            <div>
                <h2 className="text-zinc-950">{t('verify.guarantor.papers.title')}</h2>
                <p className="mt-2 text-[15px] text-zinc-600">{t('verify.guarantor.papers.intro')}</p>
            </div>

            <TickList ruled label={t('verify.guarantor.papers.title')}>
                {STEPS.map((step) => (
                    <TickRow key={step} done={!missing.includes(step)} detail={t(`verify.guarantor.papers.steps.${step}How`)}>
                        {t(`verify.guarantor.papers.steps.${step}`)}
                    </TickRow>
                ))}
            </TickList>

            <label className="flex cursor-pointer items-start gap-3">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-gold-ink" />
                <span className="text-[13px] leading-relaxed text-zinc-600">{t('verify.guarantor.papers.consent')}</span>
            </label>

            <div className={`group relative ${consent && !reading ? '' : 'opacity-50'}`}>
                <input
                    type="file"
                    multiple
                    disabled={!consent || Boolean(reading)}
                    accept=".pdf,.jpg,.jpeg,.png,.heic,.heif"
                    aria-label={t('verify.guarantor.papers.pick')}
                    onChange={(e) => {
                        const files = Array.from(e.target.files ?? []);
                        e.target.value = '';
                        if (files.length) void send(files);
                    }}
                    className="peer absolute inset-0 z-10 cursor-pointer opacity-0 disabled:cursor-not-allowed"
                />
                <div className="flex flex-col items-center gap-2 rounded-[1.5rem] border-2 border-dashed border-gold-line bg-paper px-4 py-8 text-center group-hover:border-gold peer-focus-visible:border-gold peer-focus-visible:ring-2 peer-focus-visible:ring-gold/40">
                    <Upload className="h-5 w-5 text-gold-ink" aria-hidden="true" />
                    <p role="status" className="max-w-full break-words text-[15px] font-semibold text-zinc-950">
                        {reading ? t('verify.guarantor.papers.reading', { name: reading }) : t('verify.guarantor.papers.pick')}
                    </p>
                    <p className="text-[13px] text-zinc-600">{t('verify.guarantor.papers.formats')}</p>
                </div>
            </div>

            {error && <RefusalNote message={error} failures={failures} />}
            {unique.length > 0 && (
                <div role="alert" className="rounded-2xl border border-gold-line bg-gold-wash px-4 py-3 text-sm text-zinc-800">
                    <p className="font-semibold">{t('verify.guarantor.papers.notCounted')}</p>
                    <ul className="mt-1 list-disc space-y-1 pl-5">
                        {unique.map((r) => (
                            <li key={`${r.kind}-${r.code}`}>
                                {t('verify.guarantor.papers.refusal', { kind: t(`verify.guarantor.papers.kinds.${r.kind}`), reason: t(`verify.guarantor.papers.reasons.${r.code}`) })}
                            </li>
                        ))}
                    </ul>
                    {failures >= 2 && (
                        <p className="mt-2">
                            {t('verification.upload.stuck')}{' '}
                            <a href="mailto:contact@roomivo.eu" className="font-semibold underline underline-offset-2">contact@roomivo.eu</a>
                        </p>
                    )}
                </div>
            )}
        </div>
    );
}
