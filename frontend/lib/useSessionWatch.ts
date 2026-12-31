import { useEffect } from 'react';
import { apiClient } from './api';
import { ACCOUNT_KEY, isIdle, lastActive, markActive } from './session';

const RENEW_AFTER_MS = 10 * 60 * 1000;

/** Signs the person out after an hour without activity, and follows what the other tabs do. */
export function useSessionWatch(userId: string | undefined, onIdle: () => void, onOtherAccount: () => void) {
    useEffect(() => {
        const heard = (event: StorageEvent) => {
            if (event.key === ACCOUNT_KEY && (event.newValue ?? '') !== (userId ?? '')) onOtherAccount();
        };
        window.addEventListener('storage', heard);
        return () => window.removeEventListener('storage', heard);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- the callbacks are new at each render
    }, [userId]);

    useEffect(() => {
        if (!userId) return;
        let done = false;
        let marked = Date.now();
        const over = () => {
            if (done || apiClient.stay || !isIdle()) return done;
            done = true;
            onIdle();
            return true;
        };
        // Also when the site is opened again: closing the tab doesn't stop the hour.
        if (over()) return;
        markActive();
        // Coming back after the hour is not activity: the session is already over.
        const active = () => {
            if (over() || Date.now() - marked < 5000) return;
            marked = Date.now();
            markActive();
        };
        const timer = setInterval(() => {
            if (over()) return;
            // Someone writing for a long time sends nothing: keep their session alive.
            if (Date.now() - apiClient.renewedAt > RENEW_AFTER_MS && lastActive() > apiClient.renewedAt) void apiClient.refreshAccessToken();
        }, 30_000);
        const signs = ['pointerdown', 'keydown', 'wheel', 'touchmove'] as const;
        signs.forEach((sign) => window.addEventListener(sign, active, { passive: true, capture: true }));
        return () => {
            clearInterval(timer);
            signs.forEach((sign) => window.removeEventListener(sign, active, { capture: true }));
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- as above
    }, [userId]);
}
