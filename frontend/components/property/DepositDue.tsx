import { Choice } from '@/app/properties/new/steps/fields';
import { useLanguage } from '@/lib/LanguageContext';

export type DepositMoment = 'signing' | 'keys';

/** When the deposit is paid: the lease keeps the answer given when it was created. */
export function DepositDue({ value, onChange }: { value?: DepositMoment; onChange: (value: DepositMoment) => void }) {
    const { t } = useLanguage();
    return (
        <Choice
            label={t('payment.when.question')} value={value ?? 'signing'} onChange={onChange}
            options={(['signing', 'keys'] as const).map((moment) => ({ value: moment, label: t(`payment.when.${moment}`) }))}
        />
    );
}
