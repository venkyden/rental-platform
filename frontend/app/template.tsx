'use client';

import { MotionConfig, motion } from 'framer-motion';

// Each route arrives with a short slide. Opacity is not animated, so text is
// visible in the server-rendered page before any script runs.
export default function Template({ children }: { children: React.ReactNode }) {
    return (
        <MotionConfig reducedMotion="user">
            <motion.div
                initial={{ y: 8 }}
                animate={{ y: 0 }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
            >
                {children}
            </motion.div>
        </MotionConfig>
    );
}
