export type StepState = 'done' | 'now' | 'later';

export interface Step {
  label: string;
  state: StepState;
}

/**
 * Gold segments for a short flow (the landing's `Segments`), each with its
 * label underneath. The current step is announced with aria-current.
 */
export function StepBar({ steps, label }: { steps: Step[]; label: string }) {
  return (
    <ol aria-label={label} className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
      {steps.map((s) => (
        <li key={s.label} aria-current={s.state === 'now' ? 'step' : undefined}>
          <span className="relative block h-1 overflow-hidden rounded-full bg-zinc-200">
            {s.state !== 'later' && <span className={`absolute inset-y-0 left-0 rounded-full bg-gold ${s.state === 'done' ? 'w-full' : 'w-[45%]'}`} />}
          </span>
          <span className={`mt-1.5 block text-[11px] ${s.state === 'now' ? 'font-bold text-zinc-950' : s.state === 'done' ? 'font-semibold text-gold-text' : 'font-semibold text-zinc-600'}`}>
            {s.label}
          </span>
        </li>
      ))}
    </ol>
  );
}
