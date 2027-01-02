'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import useSWR from 'swr';
import { apiClient } from '@/lib/api';
import { apiErrorMessage } from '@/lib/apiError';
import { euros } from '@/lib/format';
import { useLanguage } from '@/lib/LanguageContext';
import { usePageTitle } from '@/lib/usePageTitle';
import { Button, ButtonLink } from '@/components/ui/Button';
import EnergyLookup from '@/components/EnergyLookup';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { LeaseAnnexes } from './LeaseAnnexes';
import { LeaseQuestion } from './LeaseQuestion';
import { LeaseTypes } from './LeaseTypes';
import { OwnLease } from './OwnLease';
import { FURNISHED_ITEMS, LEASE_DEFAULTS, LEASE_SECTIONS, toSend, withAnswer, withFound, withRoom, type Answer, type Answers, type LeaseField } from './leaseFields';

interface FormStart {
    application_id: string; lease_id: string | null; tenant_name: string; tenant_checked: boolean;
    landlord_name: string; home_title: string; address: string; answers: Answers; annexes: string[];
    /** Only for a home let by the room: what the listing says of each one. */
    rooms?: Answers[];
    agency?: { name: string; fee: string; inventory_fee: string } | null; agency_problem?: string | null;
}

/** The landlord's page for the official lease: a new one from an accepted application, or a correction. */
export default function LeaseForm({ applicationId, leaseId }: { applicationId?: string; leaseId?: string }) {
    const { t } = useLanguage();
    const url = leaseId ? `/leases/official/form?lease_id=${leaseId}` : `/leases/official/form?application_id=${applicationId}`;
    const { data, error, isLoading } = useSWR<FormStart>(url, (u: string) => apiClient.client.get(u).then((r) => r.data),
        { revalidateOnFocus: false, revalidateOnReconnect: false });

    usePageTitle(t('leaseForm.title'));

    if (isLoading) return <p role="status" className="py-12">{t('leaseForm.loading')}</p>;
    if (error || !data) {
        const notChecked = error?.response?.status === 403;
        return (
            <Card tone="dashed">
                <h1 className="text-3xl text-zinc-950">{t(notChecked ? 'leaseForm.checkFirst' : 'leaseForm.unavailable')}</h1>
                <p className="mt-2">{t(notChecked ? 'leaseForm.checkFirstBody' : 'leaseForm.unavailableBody')}</p>
                <ButtonLink href={notChecked ? '/verification' : '/applications/received'} className="mt-4" arrow>
                    {t(notChecked ? 'leaseForm.checkFirstAction' : 'leaseForm.unavailableAction')}
                </ButtonLink>
            </Card>
        );
    }
    if (data.agency_problem) return (
        <div className="mx-auto max-w-3xl space-y-8">
            <PageHeader eyebrow={data.home_title} title={t('leaseForm.title')} />
            <Card tone="dashed">
                <p className="font-semibold text-zinc-950">{data.agency_problem}</p>
                <ButtonLink href="/verification" className="mt-4" arrow>{t('agency.lease.check')}</ButtonLink>
            </Card>
        </div>
    );
    return <Filling key={url} start={data} />;
}

function Filling({ start }: { start: FormStart }) {
    const { t, language } = useLanguage();
    const router = useRouter();
    const correcting = !!start.lease_id;
    // A refresh or a trip to another page keeps what was typed, in this tab only.
    const draftKey = `lease-draft-${start.lease_id ?? start.application_id}`;
    const [answers, setAnswers] = useState<Answers>(() => ({
        ...LEASE_DEFAULTS, ...start.answers,
        // A new lease starts with the landlord choosing its type: the listing only suggests one.
        ...(correcting ? {} : { lease_type: '' }), ...readDraft(draftKey), by_agency: !!start.agency, by_room: !!start.rooms?.length,
    }));
    const [files, setFiles] = useState<Record<string, File>>({});
    const [wrong, setWrong] = useState<string[]>([]);
    const [reasons, setReasons] = useState<string[]>([]);
    const [preview, setPreview] = useState<{ url: string; missing: string[]; later: string[] } | null>(null);
    const [busy, setBusy] = useState(false);
    const problems = useRef<HTMLDivElement>(null);

    useEffect(() => { try { sessionStorage.setItem(draftKey, JSON.stringify(answers)); } catch { /* full or blocked */ } }, [answers, draftKey]);
    useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url); }, [preview]);
    useEffect(() => { if (reasons.length) problems.current?.focus(); }, [reasons]);

    const answer = (name: string, value: Answer) => {
        setPreview(null);
        setWrong((w) => w.filter((f) => f !== name));
        const room = name === 'room' && start.rooms?.find((r) => String(r.room) === value);
        setAnswers((a) => (room ? withRoom(a, room) : withAnswer(a, name, value)));
    };

    const send = async (request: () => Promise<void>) => {
        setBusy(true);
        setWrong([]);
        setReasons([]);
        try {
            await request();
        } catch (err: any) {
            const detail = err.response?.status < 500 && err.response?.data?.detail;
            const fields: string[] = detail?.fields ?? [];
            setWrong(fields);
            const named = fields.filter((f) => f in LABELLED).map((f) => t('leaseForm.checkField', { field: t(`leaseForm.fields.${f}`) }));
            const told = [...(detail?.reasons ?? []), ...named, ...(typeof detail === 'string' ? [detail] : [])];
            setReasons(told.length ? told : [apiErrorMessage(err, t, t('leaseForm.failed'))]);
        } finally {
            setBusy(false);
        }
    };

    const look = () => send(async () => {
        const { data } = await apiClient.client.post('/leases/official/preview', {
            ...(correcting ? { lease_id: start.lease_id } : { application_id: start.application_id }),
            terms: toSend(answers), annexes: [...Object.keys(files), ...start.annexes],
        });
        const bytes = Uint8Array.from(atob(data.pdf), (c) => c.charCodeAt(0));
        setPreview({ url: URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })), missing: data.missing, later: data.reports_missing ?? [] });
    });

    const save = () => send(async () => {
        const body = new FormData();
        body.append('terms', JSON.stringify(toSend(answers)));
        for (const [kind, file] of Object.entries(files)) {
            body.append('kinds', kind);
            body.append('files', file);
        }
        if (correcting) start.annexes.forEach((kind) => body.append('keep', kind));
        else body.append('application_id', start.application_id);
        const { data } = correcting
            ? await apiClient.client.put(`/leases/official/${start.lease_id}`, body)
            : await apiClient.client.post('/leases/official', body);
        try { sessionStorage.removeItem(draftKey); } catch { /* blocked */ }
        router.push(`/leases/${data.lease_id}/sign`);
    });

    const question = (f: LeaseField) => (
        <LeaseQuestion key={f.name} field={f.name === 'room' ? { ...f, choices: start.rooms?.map((r) => String(r.room)) } : f}
            value={answers[f.name]} wrong={wrong.includes(f.name)} onChange={(v) => answer(f.name, v)} />
    );
    const type = String(answers.lease_type ?? '');
    const items = (answers.furnished_items ?? []) as string[];
    return (
        <div className="mx-auto max-w-3xl space-y-8">
            <PageHeader
                eyebrow={start.home_title}
                title={t(correcting ? 'leaseForm.correctTitle' : 'leaseForm.title')}
                subtitle={t(correcting ? 'leaseForm.correctIntro' : 'leaseForm.intro')}
            />
            <Card tone="wash">
                <dl className="grid gap-3 sm:grid-cols-3">
                    {([
                        start.agency ? [t('agency.lease.name'), start.agency.name] : [t('leaseForm.parties.landlord_name'), start.landlord_name],
                        [t('leaseForm.parties.tenant_name'), start.tenant_name], [t('leaseForm.parties.address'), start.address],
                    ]).map(([label, value]) => (
                        <div key={label}><dt className="text-sm">{label}</dt><dd className="break-words font-semibold text-zinc-950">{value}</dd></div>
                    ))}
                </dl>
                {!start.tenant_checked && <p className="mt-3 font-semibold text-zinc-950">{t('leaseForm.parties.notChecked')}</p>}
            </Card>

            <LeaseTypes value={type} suggested={correcting ? undefined : String(start.answers.lease_type ?? '')}
                byRoom={!!start.rooms?.length} onChoose={(chosen) => answer('lease_type', chosen)} />

            {type && type !== 'mobilite' && <form onSubmit={(e) => { e.preventDefault(); save(); }} className="space-y-8">
                {LEASE_SECTIONS.filter(({ key }) => key !== 'agency' || start.agency).map(({ key, fields }) => (
                    <Card key={key}>
                        <h2 className="text-2xl text-zinc-950">{t(key === 'basics' && start.agency ? 'agency.lease.owner' : `leaseForm.sections.${key}`)}</h2>
                        {key === 'agency' && start.agency && (
                            <p className="mt-1.5">{t('agency.lease.fees', { fee: euros(start.agency.fee, language), inventory: euros(start.agency.inventory_fee, language) })}</p>
                        )}
                        {key === 'home' && <div className="mt-5"><EnergyLookup onFound={(_, home) => { setPreview(null); setAnswers((a) => withFound(a, home)); }} /></div>}
                        {key === 'money' && !!answers.listed_total && (
                            <p className="mt-1.5">{t('leaseForm.listedTotal', { total: euros(Number(answers.listed_total), language) })}</p>
                        )}
                        <div className="mt-5 grid gap-5 sm:grid-cols-2">
                            {fields.filter((f) => !f.extra && (!f.when || f.when(answers))).map(question)}
                        </div>
                        {fields.some((f) => f.extra) && (
                            <details className="mt-5">
                                <summary className="min-h-11 cursor-pointer font-semibold text-zinc-950">{t('leaseForm.moreDetails')}</summary>
                                <div className="mt-2 grid gap-5 sm:grid-cols-2">{fields.filter((f) => f.extra).map(question)}</div>
                            </details>
                        )}
                    </Card>
                ))}
                {answers.lease_type !== 'vide' && (
                    <Card>
                        <fieldset>
                            <legend className="font-display text-2xl text-zinc-950">{t('leaseForm.sections.furniture')}</legend>
                            <p className="mt-1.5">{t('leaseForm.furnitureIntro')}</p>
                            <div className="mt-4 grid gap-2 sm:grid-cols-2">
                                {FURNISHED_ITEMS.map((item) => (
                                    <label key={item} className="flex min-h-11 cursor-pointer items-start gap-3">
                                        <input type="checkbox" checked={items.includes(item)} className="mt-1 h-5 w-5 flex-none accent-gold-ink"
                                            onChange={(e) => answer('furnished_items', e.target.checked ? [...items, item] : items.filter((i) => i !== item))} />
                                        <span>{t(`walkthrough.legal.${item}`)}</span>
                                    </label>
                                ))}
                            </div>
                        </fieldset>
                    </Card>
                )}
                <LeaseAnnexes answers={answers} files={files} kept={start.annexes}
                    onFile={(kind, file) => { setPreview(null); setFiles((f) => ({ ...f, [kind]: file })); }} />

                {reasons.length > 0 && (
                    <div ref={problems} tabIndex={-1} role="alert" className="rounded-[1.75rem] border border-rose-300 bg-rose-50 p-6 text-rose-900 focus:outline-none">
                        <p className="font-semibold">{t('leaseForm.toFix')}</p>
                        <ul className="mt-2 list-disc space-y-1 pl-5">{reasons.map((r) => <li key={r}>{r}</li>)}</ul>
                    </div>
                )}
                {preview && (
                    <Card tone="wash" role="status">
                        <a href={preview.url} target="_blank" rel="noopener" className="font-semibold text-gold-text underline underline-offset-4">{t('leaseForm.openPreview')}</a>
                        <p className="mt-2">{t(preview.missing.length ? 'leaseForm.stillMissing' : 'leaseForm.nothingMissing')}</p>
                        {preview.missing.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-5">{preview.missing.map((m) => <li key={m}>{m}</li>)}</ul>}
                        {preview.later.length > 0 && <p className="mt-2">{t('leaseForm.annexes.later', { reports: preview.later.join(', ') })}</p>}
                    </Card>
                )}
                <div className="flex flex-col gap-3 sm:flex-row">
                    <Button variant="secondary" onClick={look} disabled={busy}>{t('leaseForm.preview')}</Button>
                    <Button type="submit" arrow disabled={busy}>{t(busy ? 'leaseForm.working' : correcting ? 'leaseForm.saveCorrection' : 'leaseForm.create')}</Button>
                </div>
            </form>}
            {!correcting && type && <OwnLease key={type} applicationId={start.application_id} answers={withAnswer({ ...LEASE_DEFAULTS, ...start.answers }, 'lease_type', type)} open={type === 'mobilite'} />}
        </div>
    );
}

const LABELLED = Object.fromEntries(LEASE_SECTIONS.flatMap((s) => s.fields).map((f) => [f.name, true]));

function readDraft(key: string): Answers {
    try { return JSON.parse(sessionStorage.getItem(key) ?? '{}'); } catch { return {}; }
}
