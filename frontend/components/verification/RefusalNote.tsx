'use client';

import { useLanguage } from '@/lib/LanguageContext';

type Translate = ReturnType<typeof useLanguage>['t'];

/** Why the server refused a document, in the reader's language (codes from backend document_rules.py). */
export function refusalText(err: unknown, t: Translate, fallback: string): string {
    const detail = (err as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
    if (typeof detail === 'string') return detail;
    const first = (Array.isArray(detail) ? detail[0] : detail) as { code?: string; msg?: string } | null | undefined;
    if (first?.code) return t(`verification.upload.refusals.${first.code}`, undefined, first.msg || fallback);
    return first?.msg || fallback;
}

/** From the second failure in a row, a person to write to. */
export function StuckHelp({ failures }: { failures: number }) {
    const { t } = useLanguage();
    if (failures < 2) return null;
    return (
        <p className="mt-2">
            {t('verification.upload.stuck')}{' '}
            <a href="mailto:contact@roomivo.eu" className="font-semibold underline underline-offset-2">contact@roomivo.eu</a>
        </p>
    );
}

/** The refusal, and from the second one in a row, a person to write to. */
export function RefusalNote({ message, failures }: { message: string; failures: number }) {
    return (
        <div role="alert" className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            <p>{message}</p>
            <StuckHelp failures={failures} />
        </div>
    );
}
