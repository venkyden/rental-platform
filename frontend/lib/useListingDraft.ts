import { useEffect, useRef, useState } from 'react';

/**
 * Keeps an unfinished listing form in this browser tab, so a refresh loses nothing.
 * `draft` null means there is nothing to keep (the listing is saved on the server).
 */
export function useListingDraft<T>(userId: string | undefined, draft: T | null, restore: (saved: T) => void) {
    const key = userId ? `roomivo_listing_draft:${userId}` : null;
    const [readFor, setReadFor] = useState<string | null>(null);
    const [resumed, setResumed] = useState(false);
    const text = draft === null ? null : JSON.stringify(draft);
    const untouched = useRef(text);

    useEffect(() => {
        if (!key) return;
        const saved = sessionStorage.getItem(key);
        if (saved) {
            restore(JSON.parse(saved) as T);
            setResumed(true);
        }
        setReadFor(key);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- once per account
    }, [key]);

    useEffect(() => {
        if (!key || readFor !== key) return; // never write before the saved form was read
        if (text === null) sessionStorage.removeItem(key);
        else if (text !== untouched.current) sessionStorage.setItem(key, text);
    }, [key, readFor, text]);

    const startOver = () => {
        if (key) sessionStorage.removeItem(key);
        window.location.reload();
    };

    return { resumed, startOver };
}
