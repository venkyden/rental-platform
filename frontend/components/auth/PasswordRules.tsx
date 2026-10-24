'use client';

import { Chip } from '@/components/ui/Chip';
import { useLanguage } from '@/lib/LanguageContext';
import { checkPassword, PASSWORD_SYMBOLS, type PasswordRuleId } from '@/lib/passwordRules';

/**
 * The password rules as live chips: a gold ticked chip once a rule is met, a
 * dashed one while it is still to do. The rules are the backend's own
 * (lib/passwordRules.ts), so a password that shows four ticks is accepted.
 */
export default function PasswordRules({ id, password }: { id: string; password: string }) {
    const { t } = useLanguage();
    const checks = checkPassword(password);
    const labels: Record<PasswordRuleId, string> = {
        length: t('auth.password.rules.length', undefined, '8 characters or more'),
        letters: t('auth.password.rules.letters', undefined, 'A capital and a small letter'),
        digit: t('auth.password.rules.digit', undefined, 'A number'),
        symbol: t('auth.password.rules.symbol', undefined, 'One symbol from the list'),
    };
    const symbols = PASSWORD_SYMBOLS.split('').join(' ');

    return (
        <div id={id} className="mt-2.5">
            <ul aria-label={t('auth.password.rules.label', undefined, 'Password rules')} className="flex flex-wrap gap-1.5">
                {(Object.keys(labels) as PasswordRuleId[]).map((rule) => (
                    <li key={rule}>
                        <Chip tone={checks[rule] ? 'done' : 'todo'}>
                            <span className="sr-only">
                                {checks[rule] ? t('auth.password.rules.met', undefined, 'Done:') : t('auth.password.rules.unmet', undefined, 'To do:')}{' '}
                            </span>
                            {labels[rule]}
                        </Chip>
                    </li>
                ))}
            </ul>
            <p className="mt-2 text-[13px] leading-snug text-zinc-600">
                {t('auth.password.rules.symbols', { symbols }, `Symbols that count: ${symbols}. A hyphen or an underscore does not.`)}
            </p>
        </div>
    );
}
