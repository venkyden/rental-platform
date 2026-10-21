"use client";

import React from 'react';
import Navbar from './Navbar';
import { MotionConfig, motion } from 'framer-motion';

interface PremiumLayoutProps {
    children: React.ReactNode;
    withNavbar?: boolean;
    className?: string;
}

/**
 * The page shell for signed-in screens: the landing's cream paper with its
 * grain, the Navbar, and a centred column. Content slides up a few pixels on
 * arrival but is never hidden by the animation, and motion follows the
 * visitor's reduced-motion setting.
 */
export default function PremiumLayout({
    children,
    withNavbar = true,
    className = ""
}: PremiumLayoutProps) {
    return (
        <MotionConfig reducedMotion="user">
            <div className={`relative min-h-screen bg-paper text-zinc-950 ${className}`}>
                <div className="paper-grain pointer-events-none absolute inset-0" aria-hidden="true" />
                <div className="relative flex min-h-screen flex-col">
                    {withNavbar && <Navbar />}
                    <motion.main
                        initial={{ y: 8 }}
                        animate={{ y: 0 }}
                        transition={{ duration: 0.35, ease: "easeOut" }}
                        className={`mx-auto w-full max-w-6xl flex-grow px-4 sm:px-6 lg:px-8 ${withNavbar ? 'pt-24 pb-16' : 'py-12'}`}
                    >
                        {children}
                    </motion.main>
                </div>
            </div>
        </MotionConfig>
    );
}
