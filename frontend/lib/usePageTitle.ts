import { useEffect } from 'react';

/** The browser tab's title. Next.js puts the site's own title back while the page starts, so keep this one in place. */
export function usePageTitle(title: string) {
    useEffect(() => {
        const full = `${title} | Roomivo`;
        const keep = () => {
            if (document.title !== full) document.title = full;
        };
        keep();
        const watch = new MutationObserver(keep);
        watch.observe(document.head, { childList: true, characterData: true, subtree: true });
        return () => watch.disconnect();
    }, [title]);
}
