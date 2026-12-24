import type { HTMLAttributes, ReactNode } from 'react';

type Tone = 'white' | 'wash' | 'ink' | 'dashed';

const tones: Record<Tone, string> = {
  white: 'border border-zinc-200 bg-white shadow-[0_14px_28px_-22px_rgba(60,42,10,0.45)]',
  wash: 'border border-gold-line bg-gold-wash',
  ink: 'bg-ink text-white',
  dashed: 'border border-dashed border-gold',
};

/** A flat landing-style surface. `ink` is the dark panel used for the one thing to do next. */
export function Card({ tone = 'white', className = '', children, ...rest }: { tone?: Tone; children: ReactNode } & HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`rounded-[1.75rem] p-6 ${tones[tone]} ${className}`} {...rest}>
      {children}
    </div>
  );
}
