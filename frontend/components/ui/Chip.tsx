import { Check } from 'lucide-react';
import type { ReactNode } from 'react';

type Tone = 'done' | 'todo' | 'plain';

const tones: Record<Tone, string> = {
  done: 'border border-gold-line bg-gold-wash text-gold-text',
  todo: 'border border-dashed border-zinc-400 bg-white text-zinc-600',
  plain: 'border border-zinc-200 bg-white text-zinc-700',
};

/** A small rounded label. `done` carries a tick; `todo` is dashed. */
export function Chip({ tone = 'plain', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${tones[tone]}`}>
      {tone === 'done' && <Check className="h-3 w-3" strokeWidth={3.5} aria-hidden="true" />}
      {children}
    </span>
  );
}
