import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';

// The landing's pill buttons. `primary` is the gold pill, `secondary` the
// outlined pill, `dark` the near-black pill used on paper for a final act
// (signing), `onInk` the outlined pill for dark panels.
type Variant = 'primary' | 'secondary' | 'dark' | 'onInk';

const base =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-bold transition disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-paper';

const variants: Record<Variant, string> = {
  // Disabled gold washes out to an unreadable pale; disabled reads as plain grey instead.
  primary: 'bg-gold-ink text-white hover:-translate-y-0.5 active:translate-y-0 disabled:bg-zinc-200 disabled:text-zinc-600 disabled:opacity-100',
  secondary: 'border border-zinc-300 bg-white text-zinc-800 hover:border-gold',
  dark: 'bg-ink text-white hover:-translate-y-0.5 active:translate-y-0',
  onInk: 'border border-white/25 text-white hover:border-gold',
};

export function buttonClasses(variant: Variant = 'primary', className = '') {
  return `${base} ${variants[variant]} ${className}`;
}

interface Common {
  variant?: Variant;
  /** Adds the landing's trailing arrow. */
  arrow?: boolean;
  children: ReactNode;
  className?: string;
}

export function Button({ variant = 'primary', arrow, children, className, type = 'button', ...rest }: Common & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type={type} className={buttonClasses(variant, className)} {...rest}>
      {children}
      {arrow && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
    </button>
  );
}

export function ButtonLink({ href, variant = 'primary', arrow, children, className, ...rest }: Common & { href: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>) {
  return (
    <Link href={href} className={buttonClasses(variant, className)} {...rest}>
      {children}
      {arrow && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
    </Link>
  );
}

/** An inline gold underlined link, as used under each landing stop. */
export function TextLink({ href, children, className = '' }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link href={href} className={`inline-flex items-center gap-1.5 border-b border-gold pb-0.5 text-sm font-semibold text-gold-text hover:text-zinc-950 ${className}`}>
      {children}
    </Link>
  );
}
