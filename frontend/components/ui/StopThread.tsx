import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import type { StepState } from './StepBar';

export interface Stop {
  title: ReactNode;
  body?: ReactNode;
  state: StepState;
  /** Chips, a link or a button shown under the stop. */
  extra?: ReactNode;
}

/**
 * The landing's gold thread as a progress line: numbered serif circles joined
 * by a line that is solid gold up to the current stop. One ordered list, so
 * assistive technology reads the stops in order with their state.
 */
export function StopThread({ stops, label, stateLabels }: { stops: Stop[]; label: string; stateLabels: Record<StepState, string> }) {
  return (
    <ol aria-label={label} className="relative">
      {stops.map((s, i) => {
        const last = i === stops.length - 1;
        return (
          <li key={i} className="relative pb-6 pl-14 last:pb-0" aria-current={s.state === 'now' ? 'step' : undefined}>
            {!last && (
              <span
                aria-hidden="true"
                className={`absolute left-[19px] top-10 bottom-0 rounded-full ${s.state === 'done' ? 'w-[3px] -ml-px bg-gold' : 'w-px bg-gold/30'}`}
              />
            )}
            <span
              aria-hidden="true"
              className={`font-display absolute left-0 top-0 flex h-10 w-10 items-center justify-center rounded-full text-base font-semibold ${
                s.state === 'done'
                  ? 'bg-gold-ink text-white'
                  : s.state === 'now'
                    ? 'border-2 border-gold bg-paper text-gold-text'
                    : 'border-2 border-gold-line bg-paper text-[#8f7a4d]'
              }`}
            >
              {s.state === 'done' ? <Check className="h-[18px] w-[18px]" strokeWidth={3} /> : i + 1}
            </span>
            <span className="sr-only">{stateLabels[s.state]}: </span>
            <h3 className={`pt-1.5 text-[1.3rem] leading-tight ${s.state === 'later' ? 'text-zinc-700' : 'text-zinc-950'}`}>{s.title}</h3>
            {s.body && <p className="mt-1 text-sm text-zinc-600">{s.body}</p>}
            {s.extra && <div className="mt-2.5 flex flex-wrap gap-1.5">{s.extra}</div>}
          </li>
        );
      })}
    </ol>
  );
}
