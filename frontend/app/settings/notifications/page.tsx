'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { User, Shield, Bell, Settings, Eye, ArrowLeft, Loader2, Mail, MessageSquare, Phone } from 'lucide-react';
import { useRouter } from 'next/navigation';
import PremiumLayout from '@/components/PremiumLayout';
import { SettingsMenu } from '@/components/settings/SettingsMenu';
import NotificationPreferences from '@/components/NotificationPreferences';
import { useLanguage } from '@/lib/LanguageContext';

export default function NotificationSettingsPage() {
    const { t } = useLanguage();
    const router = useRouter();

    return (
        <PremiumLayout withNavbar={true}>
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div className="flex flex-col md:flex-row gap-8 md:gap-12">
                    <SettingsMenu current="notifications" />

                    {/* Content */}
                    <div className="flex-1 max-w-2xl">
                        <NotificationPreferences />
                    </div>
                </div>
            </div>
        </PremiumLayout>
    );
}
