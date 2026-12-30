'use client';

import { useParams } from 'next/navigation';
import ProtectedRoute from '@/components/ProtectedRoute';
import PremiumLayout from '@/components/PremiumLayout';
import LeaseForm from '@/components/lease/LeaseForm';

export default function CorrectLeasePage() {
    const { id } = useParams<{ id: string }>();
    return (
        <ProtectedRoute>
            <PremiumLayout withNavbar={true}>
                <LeaseForm leaseId={id} />
            </PremiumLayout>
        </ProtectedRoute>
    );
}
