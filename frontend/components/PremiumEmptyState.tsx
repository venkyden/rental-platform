'use client';

import React from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LucideIcon } from 'lucide-react';

interface PremiumEmptyStateProps {
    icon: LucideIcon;
    title: string;
    description: string;
    actionLabel?: string;
    onAction?: () => void;
    actionIcon?: LucideIcon;
}

export default function PremiumEmptyState({
    icon: Icon,
    title,
    description,
    actionLabel,
    onAction,
    actionIcon: ActionIcon
}: PremiumEmptyStateProps) {
    return (
        <Card tone="dashed" className="flex flex-col items-center py-12 text-center">
            <Icon className="h-9 w-9 text-gold-deep" strokeWidth={1.5} aria-hidden="true" />
            <h2 className="mt-4 text-2xl text-zinc-950">{title}</h2>
            <p className="mt-2 max-w-sm">{description}</p>
            {actionLabel && onAction && (
                <Button onClick={onAction} className="mt-6">
                    {ActionIcon && <ActionIcon className="h-4 w-4" aria-hidden="true" />}
                    {actionLabel}
                </Button>
            )}
        </Card>
    );
}
