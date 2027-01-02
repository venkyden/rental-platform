'use client';

import { useState } from 'react';
import useSWR from 'swr';
import ProtectedRoute from '@/components/ProtectedRoute';
import PremiumLayout from '@/components/PremiumLayout';
import { read } from '@/components/admin/AdminGate';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { apiClient } from '@/lib/api';
import { useLanguage } from '@/lib/LanguageContext';
import type { ForbiddenPassage } from '@/components/lease/LeaseBlocked';

type Review = { lease_id: string; document_hash: string; passages: ForbiddenPassage[] };

/** Was the passage read correctly? Nothing else is decided here: an opinion on the lease would be legal advice. */
export default function LeaseReviewsPage() {
    const { t } = useLanguage();
    const { data, error, mutate } = useSWR<Review[]>('/admin/lease-reviews', read);
    const [failed, setFailed] = useState(false);
    const [saving, setSaving] = useState(false);

    const decide = async (review: Review, misread: boolean) => {
        setSaving(true);
        setFailed(false);
        try {
            await apiClient.client.post(`/admin/lease-reviews/${review.lease_id}`, { misread, document_hash: review.document_hash });
        } catch {
            setFailed(true);
        } finally {
            await mutate();
            setSaving(false);
        }
    };

    return (
        <ProtectedRoute>
            <PremiumLayout withNavbar={true}>
                <div className="mx-auto max-w-4xl space-y-6">
                    <PageHeader title={t('admin.leaseReviews.title')} subtitle={t('admin.leaseReviews.intro')} />
                    {(error || failed) && <p role="alert" className="font-semibold">{t('admin.failed')}</p>}
                    {data?.length === 0 && <p>{t('admin.leaseReviews.empty')}</p>}
                    {data?.map((review) => (
                        <article key={review.lease_id} className="rounded-[1.75rem] border border-gold-line bg-white p-6">
                            {review.passages.map((p) => (
                                <div key={p.code} className="mb-4">
                                    <p className="break-words italic">« …{p.passage}… »</p>
                                    <p className="mt-1 text-sm font-semibold text-zinc-950">{p.note}</p>
                                </div>
                            ))}
                            <div className="flex flex-wrap gap-3">
                                <Button disabled={saving} onClick={() => decide(review, true)}>{t('admin.leaseReviews.misread')}</Button>
                                <Button variant="secondary" disabled={saving} onClick={() => decide(review, false)}>{t('admin.leaseReviews.correct')}</Button>
                            </div>
                        </article>
                    ))}
                </div>
            </PremiumLayout>
        </ProtectedRoute>
    );
}
