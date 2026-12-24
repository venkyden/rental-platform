import type { ReactNode } from 'react';

/** The landing's tilted gold stamp: a serif line over a spaced small-caps line. */
export function Stamp({ line1, line2, className = '' }: { line1: ReactNode; line2: ReactNode; className?: string }) {
  return (
    <div className={`inline-block -rotate-2 rounded-[3px] border-2 border-gold px-4 py-2.5 ${className}`}>
      <p className="font-display text-lg font-semibold leading-tight text-gold-text">{line1}</p>
      <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.22em] text-gold-text">{line2}</p>
    </div>
  );
}
