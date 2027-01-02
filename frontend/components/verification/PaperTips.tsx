'use client';

import { Check } from 'lucide-react';
import { useLanguage } from '@/lib/LanguageContext';

// Papers where people send the wrong page or the wrong copy, with what to send instead.
const EXPLAINED = ['payslip', 'tax_return', 'scholarship', 'student_id', 'bank_statement', 'property_tax_notice'];

/** What to send for this paper, and how to photograph it so that it can be read. */
export function PaperTips({ of }: { of?: string }) {
    const { t } = useLanguage();
    const lines = [...(of && EXPLAINED.includes(of) ? [`papers.${of}`] : []), 'original', 'photo'];
    return (
        <ul className="space-y-2" data-testid="paper-tips">
            {lines.map((line) => (
                <li key={line} className="flex items-start gap-2.5 text-sm leading-relaxed text-zinc-700">
                    <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-gold-ink" aria-hidden="true" />
                    <span>{t(`verification.tips.${line}`)}</span>
                </li>
            ))}
        </ul>
    );
}
