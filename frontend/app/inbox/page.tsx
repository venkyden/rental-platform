'use client';

import { useEffect, useState } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import PremiumLayout from '@/components/PremiumLayout';
import UnifiedInbox from '@/components/UnifiedInbox';
import ConversationView from '@/components/ConversationView';
import { Mail } from 'lucide-react';
import { useLanguage } from '@/lib/LanguageContext';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';

export default function InboxPage() {
    const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
    const [isMobileViewingConversation, setIsMobileViewingConversation] = useState(false);
    const { t } = useLanguage();

    // /inbox?conversation=<id> opens that conversation (links from notifications and the question box).
    useEffect(() => {
        const id = new URLSearchParams(window.location.search).get('conversation');
        if (id) {
            setSelectedConversationId(id);
            setIsMobileViewingConversation(true);
        }
    }, []);

    const handleSelectConversation = (conversationId: string) => {
        setSelectedConversationId(conversationId);
        setIsMobileViewingConversation(true);
    };

    const handleCloseConversation = () => {
        setIsMobileViewingConversation(false);
    };

    const handleArchive = () => {
        setSelectedConversationId(null);
        setIsMobileViewingConversation(false);
    };

    return (
        <ProtectedRoute>
            <PremiumLayout withNavbar={true}>
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-8 relative z-10">
                    <PageHeader title={t('dashboard.inbox.title')} subtitle={t('dashboard.inbox.subtitle')} className={`mb-8 ${isMobileViewingConversation ? 'hidden lg:flex' : ''}`} />

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100dvh-180px)] min-h-[520px]">
                        {/* Inbox List - Hidden on mobile when viewing conversation */}
                        <div className={`lg:col-span-4 ${isMobileViewingConversation ? 'hidden lg:block' : ''} h-full`}>
                            <div className="h-full overflow-hidden rounded-[1.75rem] border border-zinc-200 bg-white">
                                <UnifiedInbox
                                    onSelectConversation={handleSelectConversation}
                                    selectedConversationId={selectedConversationId}
                                />
                            </div>
                        </div>

                        {/* Conversation View */}
                        <div className={`lg:col-span-8 h-full ${!isMobileViewingConversation && !selectedConversationId ? 'hidden lg:block' : ''}`}>
                            {selectedConversationId ? (
                                <div className="h-full overflow-hidden rounded-[1.75rem] border border-zinc-200 bg-white">
                                    <ConversationView
                                        conversationId={selectedConversationId}
                                        onClose={handleCloseConversation}
                                        onArchive={handleArchive}
                                    />
                                </div>
                            ) : (
                                <Card tone="dashed" className="flex h-full flex-col items-center justify-center text-center">
                                    <Mail className="h-9 w-9 text-gold-deep" aria-hidden="true" />
                                    <h2 className="mt-4 text-2xl text-zinc-950">{t('dashboard.inbox.selectPrompt')}</h2>
                                    <p className="mt-2 max-w-sm">{t('dashboard.inbox.selectDesc')}</p>
                                </Card>
                            )}
                        </div>
                    </div>
                </div>
            </PremiumLayout>
        </ProtectedRoute>
    );
}
