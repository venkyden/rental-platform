'use client';

import { useState, useEffect } from 'react';
import { apiClient } from '@/lib/api';
import { motion, Variants } from 'framer-motion';
import { useLanguage } from '@/lib/LanguageContext';
import { listsHomes } from '@/lib/roles';
import { useAuth } from '@/lib/useAuth';
import { shownName } from '@/lib/names';

import { ListSkeleton } from '@/components/SkeletonLoaders';
import { Search } from 'lucide-react';

const containerVariants: Variants = {
    hidden: { opacity: 0 },
    show: {
        opacity: 1,
        transition: {
            staggerChildren: 0.05
        }
    }
};

const itemVariants: Variants = {
    hidden: { opacity: 0, x: -10 },
    show: { opacity: 1, x: 0, transition: { type: 'spring', stiffness: 300, damping: 24 } }
};

interface ConversationSummary {
    id: string;
    property_id: string;
    property_title: string | null;
    property_address: string | null;
    other_party_name: string | null;
    subject: string | null;
    status: string;
    last_message_preview: string | null;
    last_message_at: string;
    unread_count: number;
    created_at: string;
}

interface UnifiedInboxProps {
    onSelectConversation?: (conversationId: string) => void;
    selectedConversationId?: string | null;
}

export default function UnifiedInbox({ onSelectConversation, selectedConversationId }: UnifiedInboxProps) {
    const [conversations, setConversations] = useState<ConversationSummary[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState<'all' | 'active' | 'archived'>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const { t } = useLanguage();
    const { user } = useAuth();

    useEffect(() => {
        loadConversations();
    }, [filter]);

    const loadConversations = async () => {
        try {
            const params = filter !== 'all' ? `?status=${filter}` : '';
            const response = await apiClient.client.get(`/inbox${params}`);
            setConversations(response.data);
        } catch (error) {
            console.error('Error loading inbox:', error);
        } finally {
            setLoading(false);
        }
    };

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        const now = new Date();
        const diffMs = now.getTime() - date.getTime();
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
        const locale = t('common.locale', undefined, 'en-GB');

        if (diffDays === 0) {
            return date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
        } else if (diffDays === 1) {
            return t('dashboard.inbox.time.yesterday', undefined, 'Yesterday');
        } else if (diffDays < 7) {
            return date.toLocaleDateString(locale, { weekday: 'short' });
        } else {
            return date.toLocaleDateString(locale, { day: '2-digit', month: '2-digit' });
        }
    };

    const nameOf = (conv: ConversationSummary) =>
        shownName(conv.other_party_name, listsHomes(user?.role) ? 'tenant' : 'landlord', t);

    const filteredConversations = conversations.filter(conv => {
        if (!searchQuery) return true;
        const query = searchQuery.toLowerCase();
        return (
            nameOf(conv).toLowerCase().includes(query) ||
            conv.property_title?.toLowerCase().includes(query) ||
            conv.subject?.toLowerCase().includes(query)
        );
    });

    const groupedByProperty = filteredConversations.reduce((acc, conv) => {
        const key = conv.property_id;
        if (!acc[key]) {
            acc[key] = {
                property_title: conv.property_title,
                property_address: conv.property_address,
                conversations: []
            };
        }
        acc[key].conversations.push(conv);
        return acc;
    }, {} as Record<string, { property_title: string | null; property_address: string | null; conversations: ConversationSummary[] }>);

    if (loading) {
        return (
            <div className="bg-white/80 backdrop-blur-xl rounded-3xl border border-white/50 overflow-hidden h-full shadow-2xl">
                <div className="p-8 border-b border-zinc-100 bg-zinc-50/50">
                    <div className="h-8 bg-zinc-200 rounded-lg w-1/3 mb-4 animate-pulse" />
                    <div className="h-14 bg-zinc-200 rounded-2xl w-full animate-pulse" />
                </div>
                <div className="p-6">
                    <ListSkeleton count={6} />
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full overflow-hidden">
            {/* Header */}
            <div className="p-4 border-b border-zinc-200">
                {/* Search */}
                <div className="relative group">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 group-focus-within:text-zinc-900 transition-colors" />
                    <input
                        type="text"
                        placeholder={t('dashboard.inbox.searchPlaceholder', undefined, 'Search messages...')}
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full px-5 py-3 pl-11 rounded-full border border-zinc-300 bg-white text-zinc-900 placeholder:text-zinc-500 text-sm"
                    />
                </div>
            </div>

            {/* Filter Tabs */}
            <div className="flex gap-1 border-b border-zinc-200 p-2">
                {[
                    { key: 'all', label: t('dashboard.inbox.filters.all', undefined, 'All') },
                    { key: 'active', label: t('dashboard.inbox.filters.active', undefined, 'Active') },
                    { key: 'archived', label: t('dashboard.inbox.filters.archived', undefined, 'Archived') }
                ].map(({ key, label }) => (
                    <button
                        key={key}
                        onClick={() => setFilter(key as typeof filter)}
                        className={`min-h-11 flex-1 rounded-full text-sm font-semibold ${filter === key
                            ? 'bg-ink text-white'
                            : 'text-zinc-700 hover:bg-zinc-100'
                            }`}
                    >
                        {label}
                    </button>
                ))}
            </div>

            {/* Conversations List */}
            <motion.div
                variants={containerVariants}
                initial="hidden"
                animate="show"
                className="flex-1 overflow-y-auto no-scrollbar"
            >
                {Object.keys(groupedByProperty).length === 0 ? (
                    <div className="px-5 py-12 text-center">
                        <p className="text-lg font-bold text-zinc-950">{t('dashboard.inbox.status.noConversations')}</p>
                        <p className="mt-1 text-sm text-zinc-600">{t('dashboard.inbox.status.noConversationsDesc')}</p>
                    </div>
                ) : (
                    Object.entries(groupedByProperty).map(([propertyId, group]) => (
                        <motion.div variants={itemVariants} key={propertyId} className="group/property">
                            {/* Property Header */}
                            <div className="sticky top-0 z-10 border-b border-zinc-200 bg-gold-wash px-4 py-3">
                                <div className="text-sm font-bold text-zinc-950">
                                     {group.property_title || t('inbox.propertyFallback', undefined, 'Property')}
                                </div>
                                <div className="truncate text-xs text-zinc-600">
                                    {group.property_address}
                                </div>
                            </div>

                            {/* Conversations for this property */}
                            <div className="divide-y divide-zinc-50">
                                {group.conversations.map(conv => (
                                    <button
                                        key={conv.id}
                                        onClick={() => onSelectConversation?.(conv.id)}
                                        className={`w-full p-4 text-left transition-all relative ${selectedConversationId === conv.id 
                                            ? 'bg-zinc-100 shadow-inner' 
                                            : 'hover:bg-zinc-50/50'
                                            }`}
                                    >
                                        {selectedConversationId === conv.id && (
                                            <div className="absolute left-0 top-6 bottom-6 w-1 bg-zinc-900 rounded-r-full shadow-[0_0_12px_rgba(24,24,27,0.5)]" />
                                        )}
                                        <div className="flex items-center gap-3">
                                            {/* Avatar */}
                                            <div className={`w-11 h-11 flex-none rounded-full flex items-center justify-center text-base font-bold ${
                                                conv.unread_count > 0 
                                                ? 'bg-zinc-900 text-white ' 
                                                : 'bg-zinc-100 text-zinc-700'
                                            }`}>
                                                {nameOf(conv).charAt(0).toUpperCase()}
                                            </div>

                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center justify-between gap-4 mb-1">
                                                    <span className={`text-base truncate ${conv.unread_count > 0 ? 'font-bold text-zinc-950' : 'font-bold text-zinc-700'}`}>
                                                        {nameOf(conv)}
                                                    </span>
                                                    <span className="text-xs text-zinc-600 whitespace-nowrap">
                                                        {formatDate(conv.last_message_at)}
                                                    </span>
                                                </div>

                                                <div className="flex items-center justify-between gap-4">
                                                    <p className={`text-sm truncate ${conv.unread_count > 0 ? 'text-zinc-900 font-bold' : 'text-zinc-500 font-medium'}`}>
                                                        {conv.last_message_preview || conv.subject}
                                                    </p>
                                                     {conv.unread_count > 0 && (
                                                        <span className="flex-shrink-0 w-6 h-6 bg-zinc-900 text-white text-xs font-black rounded-full flex items-center justify-center shadow-lg shadow-zinc-900/10">
                                                            {conv.unread_count}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </motion.div>
                    ))
                )}
            </motion.div>
        </div>
    );
}
