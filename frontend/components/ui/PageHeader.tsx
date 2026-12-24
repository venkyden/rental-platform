import type { ReactNode } from 'react';

interface PageHeaderProps {
  /** Small italic serif line above the title, e.g. a greeting. */
  eyebrow?: ReactNode;
  title: ReactNode;
  /** The italic gold end of the title ("front door."), as on the landing. */
  accent?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function PageHeader({ eyebrow, title, accent, subtitle, actions, className = '' }: PageHeaderProps) {
  return (
    <header className={`flex flex-wrap items-end justify-between gap-6 ${className}`}>
      <div className="min-w-0 max-w-3xl">
        {eyebrow && <p className="font-display text-lg italic text-gold-text sm:text-xl">{eyebrow}</p>}
        <h1 className="mt-1 text-zinc-950">
          {title}
          {accent && <> <span className="italic text-gold-deep">{accent}</span></>}
        </h1>
        {subtitle && <p className="mt-3 max-w-[38rem] text-base text-zinc-600 sm:text-lg">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </header>
  );
}
