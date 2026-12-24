import Link from 'next/link';
import type { ReactNode } from 'react';

/**
 * The landing's gold underlined text link with a 44px tall hit area. The
 * shared TextLink is only as tall as its text, so the underline sits on an
 * inner span here and the anchor itself carries the touch target.
 */
export function TallLink({ href, children, className = '' }: { href: string; children: ReactNode; className?: string }) {
    return (
        <Link
            href={href}
            className={`group inline-flex min-h-11 items-center rounded-sm text-sm font-semibold text-gold-text hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${className}`}
        >
            <span className="border-b border-gold pb-0.5">{children}</span>
        </Link>
    );
}
