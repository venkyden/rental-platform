import type { ReactNode } from 'react';

interface NextStepProps {
  /** Small spaced label, e.g. "Your next step". */
  label: ReactNode;
  title: ReactNode;
  body?: ReactNode;
  action?: ReactNode;
  children?: ReactNode;
  className?: string;
}

/**
 * The one dark panel on a screen: the single most useful thing to do next.
 * Mirrors the landing's final call. Use at most one per screen.
 */
export function NextStep({ label, title, body, action, children, className = '' }: NextStepProps) {
  return (
    <section className={`rounded-[2rem] bg-ink px-6 py-6 text-white sm:px-8 sm:py-8 ${className}`}>
      <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-gold-bright">{label}</p>
      <h2 className="mt-2 text-[1.65rem] text-white sm:text-[2rem]">{title}</h2>
      {body && <p className="mt-2 max-w-[36rem] text-[15px] leading-relaxed text-zinc-300">{body}</p>}
      {children}
      {action && <div className="mt-5 flex flex-wrap items-center gap-3">{action}</div>}
    </section>
  );
}
