'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/lib/useAuth';
import { apiClient } from '@/lib/api';
import { useToast } from '@/lib/ToastContext';
import { useLanguage } from '@/lib/LanguageContext';

const FREQUENCIES = ['instant', 'daily', 'weekly'] as const;

interface Choices {
    email_notifications: boolean;
    email_frequency: typeof FREQUENCIES[number];
}

const DEFAULTS: Choices = { email_notifications: true, email_frequency: 'instant' };

export default function NotificationPreferences() {
    const { t } = useLanguage();
    const { user, checkAuth } = useAuth();
    const toast = useToast();
    const [choices, setChoices] = useState<Choices>(DEFAULTS);
    const [saving, setSaving] = useState(false);
    const [hasChanges, setHasChanges] = useState(false);

    useEffect(() => {
        if (user?.contact_preferences) {
            // The language is kept there too, but useLanguageSync looks after it.
            const { email_notifications, email_frequency } = { ...DEFAULTS, ...user.contact_preferences };
            setChoices({ email_notifications, email_frequency });
        }
    }, [user]);

    const choose = (change: Partial<Choices>) => {
        setChoices((before) => ({ ...before, ...change }));
        setHasChanges(true);
    };

    const save = async () => {
        setSaving(true);
        try {
            await apiClient.client.patch('/auth/me/preferences', { contact_preferences: choices });
            toast.success(t('settings.notifications.saved'));
            setHasChanges(false);
            await checkAuth(); // so this page shows the choice when opened again
        } catch {
            toast.error(t('settings.notifications.error'));
        } finally {
            setSaving(false);
        }
    };

    const channel = 'flex items-center justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-5';
    const text = (key: string) => (
        <span className="min-w-0">
            <span className="block font-semibold text-zinc-950">{t(`settings.notifications.${key}`)}</span>
            <span className="block text-sm text-zinc-600">{t(`settings.notifications.${key}Desc`)}</span>
        </span>
    );

    return (
        <div className="glass-card !p-6 sm:!p-10">
            <h2 className="text-2xl text-zinc-950">{t('settings.notifications.title')}</h2>
            <p className="mt-1 text-sm text-zinc-600">{t('settings.notifications.subtitle')}</p>

            <div className="mt-8 space-y-3">
                <div className={channel}>
                    {text('inApp')}
                    <span className="flex-none text-sm font-semibold text-zinc-700">{t('settings.notifications.alwaysOn')}</span>
                </div>
                <label className={`${channel} cursor-pointer`}>
                    {text('email')}
                    <input
                        type="checkbox"
                        checked={choices.email_notifications}
                        onChange={(e) => choose({ email_notifications: e.target.checked })}
                        className="h-6 w-6 flex-none accent-gold-ink"
                    />
                </label>
                <div className={`${channel} bg-zinc-50`}>
                    {text('whatsapp')}
                    <span className="flex-none text-sm font-semibold text-zinc-600">{t('settings.notifications.notYet')}</span>
                </div>
            </div>

            {choices.email_notifications && (
                <fieldset className="mt-10">
                    <legend className="font-semibold text-zinc-950">{t('settings.notifications.frequency')}</legend>
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                        {FREQUENCIES.map((value) => (
                            <label key={value} className="flex cursor-pointer gap-3 rounded-2xl border border-zinc-200 bg-white p-5 has-[:checked]:border-gold has-[:checked]:bg-gold-wash">
                                <input
                                    type="radio"
                                    name="email_frequency"
                                    checked={choices.email_frequency === value}
                                    onChange={() => choose({ email_frequency: value })}
                                    className="mt-1 h-5 w-5 flex-none accent-gold-ink"
                                />
                                {text(value)}
                            </label>
                        ))}
                    </div>
                    <p className="mt-3 text-sm text-zinc-600">{t('settings.notifications.atOnce')}</p>
                </fieldset>
            )}

            <button
                type="button"
                onClick={save}
                disabled={saving || !hasChanges}
                className="mt-8 min-h-11 rounded-full bg-gold-ink px-6 text-sm font-bold text-white disabled:opacity-50"
            >
                {t(saving ? 'settings.notifications.saving' : 'settings.notifications.saveChanges')}
            </button>

            <p className="mt-10 border-t border-zinc-200 pt-6 text-sm text-zinc-600">{t('settings.notifications.privacyDesc')}</p>
        </div>
    );
}
