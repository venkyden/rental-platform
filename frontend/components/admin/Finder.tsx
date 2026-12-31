'use client';

import { useId, useState, type FormEvent, type ReactNode } from 'react';
import useSWR from 'swr';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useLanguage } from '@/lib/LanguageContext';
import { read } from './AdminGate';

interface Props<T> {
    title: string;
    label: string;
    /** The address searched, for example /admin/accounts. */
    path: string;
    children: (found: T, reload: () => void) => ReactNode;
}

export default function Finder<T extends { id: string }>({ title, label, path, children }: Props<T>) {
    const { t } = useLanguage();
    const id = useId();
    const [text, setText] = useState('');
    const [asked, setAsked] = useState('');
    const { data, error, isLoading, mutate } = useSWR<T[]>(asked ? `${path}?q=${encodeURIComponent(asked)}` : null, read);

    const search = (event: FormEvent) => {
        event.preventDefault();
        setAsked(text.trim());
    };
    return (
        <section className="space-y-4">
            <h2 className="text-2xl text-zinc-950">{title}</h2>
            <form onSubmit={search} className="flex flex-wrap items-end gap-3">
                <div className="min-w-0 flex-1 basis-64">
                    <label htmlFor={id} className="block text-sm font-semibold">{label}</label>
                    <input id={id} type="search" value={text} onChange={(e) => setText(e.target.value)}
                        className="mt-1.5 w-full !rounded-2xl border border-zinc-300 px-4 py-3" />
                </div>
                <Button type="submit" disabled={isLoading || text.trim().length < 3}>{t('admin.search')}</Button>
            </form>
            {error && <p role="alert" className="font-semibold">{t('admin.failed')}</p>}
            {data?.length === 0 && <p role="status">{t('admin.nothingFound')}</p>}
            {data?.map((found) => <Card key={found.id}>{children(found, () => void mutate())}</Card>)}
        </section>
    );
}
