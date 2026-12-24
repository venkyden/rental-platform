import { Check } from 'lucide-react';
import type { ReactNode } from 'react';

/** A gold tick in a filled circle. Decorative: the row's text carries the meaning. */
export function TickMark({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const box = size === 'sm' ? 'h-[18px] w-[18px]' : 'h-[22px] w-[22px]';
  const icon = size === 'sm' ? 'h-2.5 w-2.5' : 'h-3 w-3';
  return (
    <span className={`flex flex-none items-center justify-center rounded-full bg-gold-ink text-white ${box}`} aria-hidden="true">
      <Check className={icon} strokeWidth={4} />
    </span>
  );
}

/** An empty dashed circle for something not done yet. */
export function TodoMark() {
  return <span className="block h-[22px] w-[22px] flex-none rounded-full border-2 border-dashed border-gold-ink" aria-hidden="true" />;
}

interface TickRowProps {
  children: ReactNode;
  /** A second, smaller line: how it was checked, or the band. */
  detail?: ReactNode;
  done?: boolean;
  action?: ReactNode;
}

export function TickRow({ children, detail, done = true, action }: TickRowProps) {
  return (
    <li className="flex items-start gap-3 border-b border-zinc-200 py-3 last:border-b-0">
      <span className="mt-px">{done ? <TickMark /> : <TodoMark />}</span>
      <span className="min-w-0 flex-1">
        <span className={`block text-[15px] font-semibold ${done ? 'text-zinc-950' : 'text-zinc-700'}`}>{children}</span>
        {detail && <span className="mt-0.5 block text-[13px] text-zinc-600">{detail}</span>}
      </span>
      {action}
    </li>
  );
}

/** A ruled list of checks, like the receipt rows on the landing phones. */
export function TickList({ children, ruled = false, label }: { children: ReactNode; ruled?: boolean; label?: string }) {
  return (
    <ul aria-label={label} className={ruled ? 'border-t-2 border-zinc-950' : ''}>
      {children}
    </ul>
  );
}
