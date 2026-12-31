'use client';

import { Card } from '@/components/ui/Card';
import { useLanguage } from '@/lib/LanguageContext';
import { Choice, Hint, inputClass, NumberField } from './fields';
import type { RoomDetails, StepProps } from './types';

/** For a home let by the room: which rooms are free, how large they are, and from when. */
export default function RoomFields({ formData, updateFormData }: StepProps) {
    const { t } = useLanguage();
    const change = (index: number, update: Partial<RoomDetails>) =>
        updateFormData({ room_details: formData.room_details.map((room, i) => (i === index ? { ...room, ...update } : room)) });

    return (
        <div className="space-y-4">
            {formData.room_details.map((room, i) => {
                const name = t('property.create.layout.bedroomTitle', { number: i + 1 });
                const surface = room.surface || room.surface_sqm || room.size_sqm || undefined;
                const taken = room.status === 'occupied';
                return (
                    <Card key={i} className="space-y-5 !p-5">
                        <h3 className="text-xl text-zinc-950">{name}</h3>
                        <Choice
                            name={name} label={t('property.create.layout.roomStatus')} value={room.status ?? 'available'}
                            options={[{ value: 'available', label: t('property.create.layout.roomFree') }, { value: 'occupied', label: t('property.create.layout.roomTaken') }]}
                            onChange={(status) => change(i, { status: status as RoomDetails['status'] })}
                        />
                        {!taken && (
                            <div className="grid gap-5 sm:grid-cols-3">
                                <NumberField name={name} label={t('properties.new.roomSurface')} unit="m²" value={surface} onChange={(value) => change(i, { surface: value ?? 0, surface_sqm: value ?? 0, size_sqm: value ?? 0 })}>
                                    {surface !== undefined && surface < 9 && <Hint alert>{t('property.create.layout.roomDecencyWarning')}</Hint>}
                                </NumberField>
                                <NumberField name={name} label={t('properties.new.roomRent')} unit="€" value={room.monthly_rent} onChange={(monthly_rent) => change(i, { monthly_rent })} />
                                <label className="block space-y-2 text-sm font-semibold text-zinc-950">
                                    {t('properties.new.availableFrom')}
                                    <input type="date" aria-label={`${name} : ${t('properties.new.availableFrom')}`} value={room.available_from ?? ''} onChange={(e) => change(i, { available_from: e.target.value })} className={inputClass} />
                                </label>
                            </div>
                        )}
                    </Card>
                );
            })}
        </div>
    );
}
