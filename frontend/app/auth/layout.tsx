'use client';

import React from 'react';
import PremiumLayout from '@/components/PremiumLayout';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import { AuthBrand } from '@/components/auth/AuthParts';

/**
 * Shell for every /auth screen: the landing's paper, the logo with its serif
 * wordmark, the language switch, and one narrow column. No card, no blur.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
    return (
        <PremiumLayout withNavbar={false}>
            <div className="mx-auto flex w-full max-w-[440px] flex-col pb-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <AuthBrand />
                    <LanguageSwitcher />
                </div>
                <div className="mt-8 sm:mt-10">{children}</div>
            </div>
        </PremiumLayout>
    );
}
