'use client';

// Phone drawings for the route, one per stop. They are drawings, not screenshots:
// the home, the messages and the applicant are invented. Each phone is a single
// labelled image for assistive technology, and nothing here waits for an animation.

import type { ReactNode } from 'react';
import { Camera, Check, FileText, Lock, ScanLine } from 'lucide-react';
import { useLanguage } from '@/lib/LanguageContext';

function Phone({ label, children, dark = false }: { label: string; children: ReactNode; dark?: boolean }) {
  return (
    <div role="img" aria-label={label} className="relative mx-auto flex aspect-[9/15.5] w-[250px] max-w-full flex-col overflow-hidden rounded-[2.2rem] border-[7px] border-ink bg-white">
      <span className="absolute left-1/2 top-2 z-10 h-1.5 w-14 -translate-x-1/2 rounded-full bg-ink" aria-hidden="true" />
      <div aria-hidden="true" className={`flex flex-1 flex-col px-4 pb-4 pt-8 ${dark ? 'bg-ink text-white' : 'text-ink'}`}>{children}</div>
    </div>
  );
}

/** A line-drawn room (the stroke follows the parent's text colour), standing in for a photo. */
function RoomLines({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 130" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M40 18h120v70H40zM40 88l-22 34M160 88l22 34" />
      <path d="M56 32h34v36H56zM73 32v36M56 50h34" />
      <path d="M108 64h44v20h-44zM108 64c0-9 6-14 14-14h16c8 0 14 5 14 14M113 84v7M147 84v7" />
    </svg>
  );
}

function Segments({ done, total }: { done: number; total: number }) {
  return (
    <div className="flex gap-1">
      {Array.from({ length: total }, (_, i) => <span key={i} className={`h-1 flex-1 rounded-full ${i < done ? 'bg-gold' : 'bg-zinc-300'}`} />)}
    </div>
  );
}

function Tick({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-2 border-b border-zinc-200 py-2 text-[12px] last:border-b-0">
      <span className="grid h-4 w-4 flex-none place-items-center rounded-full bg-gold-ink text-white"><Check className="h-2.5 w-2.5" strokeWidth={4} /></span>
      <span>{children}</span>
    </div>
  );
}

const pill = 'mt-auto rounded-full bg-ink py-3 text-center text-[12px] font-bold text-white';
const heading = 'font-display text-[18px] font-semibold leading-tight text-ink';
const small = 'text-[11px] leading-snug text-zinc-600';

/** Student, stop 1: an ad's photos and filmed walk-through. */
export function PhoneWatch() {
  const { t } = useLanguage();
  const tag = t('landing.home.screens.watch.tag', undefined, 'Photographed on site');
  const title = t('landing.home.screens.watch.title', undefined, 'Studio in Nantes');
  return (
    <Phone label={`${title}. ${tag}.`}>
      <div className="relative -mx-4 -mt-8 flex h-[52%] items-center justify-center bg-gold-wash text-gold-ink">
        <RoomLines className="w-[78%]" />
        <span className="absolute grid h-11 w-11 place-items-center rounded-full bg-ink pl-0.5 text-sm text-white">▶</span>
        <span className="absolute bottom-2 left-4 text-[11px] font-semibold text-ink">{tag}</span>
      </div>
      <div className="mt-3"><Segments done={2} total={5} /></div>
      <p className={`${small} mt-1.5`}>{t('landing.home.screens.watch.rooms', undefined, 'Entrance, kitchen, main room')}</p>
      <p className={`${heading} mt-3`}>{title}</p>
      <p className={small}>{t('landing.home.screens.watch.meta', undefined, 'Furnished, free from 1 September')}</p>
      <div className={pill}>{t('landing.home.screens.watch.button', undefined, 'Apply')}</div>
    </Phone>
  );
}

/** Student, stop 2: a conversation with a landlord whose identity was checked. */
export function PhoneChat() {
  const { t } = useLanguage();
  const name = t('landing.home.screens.chat.name', undefined, 'The landlord');
  const checked = t('landing.home.screens.chat.checked', undefined, 'Identity checked');
  const bubble = 'max-w-[88%] rounded-2xl px-3 py-2 text-[12px] leading-snug';
  return (
    <Phone label={`${name}. ${checked}.`}>
      <div className="border-b border-zinc-200 pb-1">
        <p className={heading}>{name}</p>
        <Tick>{checked}</Tick>
      </div>
      <div className="mt-3 flex flex-1 flex-col gap-2">
        <p className={`${bubble} self-end rounded-br-md bg-ink text-white`}>{t('landing.home.screens.chat.question', undefined, 'Hello! How is the water pressure?')}</p>
        <p className={`${bubble} self-start rounded-bl-md bg-zinc-100 text-ink`}>{t('landing.home.screens.chat.answer', undefined, 'Good question. Strong, and hot in under a minute.')}</p>
        <p className={`${bubble} self-end rounded-br-md bg-ink text-white`}>{t('landing.home.screens.chat.followUp', undefined, 'And the tram stop?')}</p>
        <p className={`${bubble} self-start rounded-bl-md bg-zinc-100 text-ink`}>{t('landing.home.screens.chat.followUpAnswer', undefined, 'At the end of the street.')}</p>
      </div>
      <div className="rounded-full border border-zinc-300 px-4 py-2.5 text-[12px] text-zinc-600">{t('landing.home.screens.chat.field', undefined, 'Your message')}</div>
    </Phone>
  );
}

/** Student, stop 3: a document scan that ends in a short result. */
export function PhoneScan() {
  const { t } = useLanguage();
  const title = t('landing.home.screens.scan.title', undefined, 'Scan your passport');
  const note = t('landing.home.screens.scan.note', undefined, 'Read, checked, then deleted.');
  return (
    <Phone label={`${title}. ${note}`}>
      <p className={heading}>{title}</p>
      <div className="mt-3 flex h-[40%] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-gold bg-gold-wash px-3 text-center text-gold-text">
        <ScanLine className="h-7 w-7" />
        <span className="text-[11px] font-semibold">{t('landing.home.screens.scan.frame', undefined, 'Hold the photo page in the frame')}</span>
      </div>
      <div className="mt-3">
        <Tick>{t('landing.home.screens.scan.identity', undefined, 'Identity checked')}</Tick>
        <Tick>{t('landing.home.screens.scan.income', undefined, 'Income checked')}</Tick>
      </div>
      <p className={`${small} mt-auto text-center`}>{note}</p>
    </Phone>
  );
}

/** Landlord, stop 1: the guided photos, one room at a time. */
export function PhoneCapture() {
  const { t } = useLanguage();
  const prompt = t('landing.home.screens.capture.prompt', undefined, 'Now the kitchen.');
  const hint = t('landing.home.screens.capture.hint', undefined, 'Stand in the doorway. Shutters open.');
  return (
    <Phone dark label={`${prompt} ${hint}`}>
      <p className="font-display text-center text-[18px] leading-tight text-white">{prompt}</p>
      <p className="mt-1 text-center text-[11px] text-white/80">{hint}</p>
      <div className="mt-3 flex flex-1 items-center justify-center rounded-xl border border-dashed border-white/40 text-gold-bright"><RoomLines className="w-[80%]" /></div>
      <div className="mt-4"><Segments done={2} total={5} /></div>
      <span className="mx-auto mt-4 grid h-12 w-12 place-items-center rounded-full border-[3px] border-white"><Camera className="h-5 w-5" /></span>
    </Phone>
  );
}

/** Landlord, stop 2: the ad as visitors see it, without its street. */
export function PhoneListing() {
  const { t } = useLanguage();
  const title = t('landing.home.screens.watch.title', undefined, 'Studio in Nantes');
  const street = t('landing.home.screens.listing.street', undefined, 'Street hidden for now');
  return (
    <Phone label={`${title}. ${street}.`}>
      <div className="-mx-4 -mt-8 flex h-[42%] items-center justify-center bg-gold-wash text-gold-ink"><RoomLines className="w-[78%]" /></div>
      <p className={`${heading} mt-3`}>{title}</p>
      <p className={small}>{t('landing.home.screens.watch.meta', undefined, 'Furnished, free from 1 September')}</p>
      <div className="mt-3 flex items-center gap-2 rounded-xl border border-zinc-300 px-3 py-2.5 text-[12px] font-semibold"><Lock className="h-3.5 w-3.5 flex-none" />{street}</div>
      <div className="mt-auto rounded-xl bg-gold px-3 py-3 text-ink">
        <p className="text-[12px] font-bold text-ink">{t('landing.home.screens.listing.new', undefined, 'A new message')}</p>
        <p className="mt-0.5 text-[12px] leading-snug text-ink">{t('landing.home.screens.listing.message', undefined, 'Hello, I arrive on 1 September. Is the studio still free?')}</p>
      </div>
    </Phone>
  );
}

/** Landlord, stop 3: an application that arrives as results, not a folder. */
export function PhoneApplicant() {
  const { t } = useLanguage();
  const title = t('landing.home.screens.applicant.title', undefined, 'A new application');
  return (
    <Phone label={title}>
      <p className={heading}>{title}</p>
      <p className={`${small} mt-1`}>{t('landing.home.screens.applicant.when', undefined, 'Arriving on 1 September')}</p>
      <p className="mt-3 rounded-2xl rounded-bl-md bg-zinc-100 px-3 py-2 text-[12px] leading-snug text-ink">{t('landing.home.screens.applicant.message', undefined, 'I start my job in Nantes and would like to stay a year.')}</p>
      <div className="mt-2">
        <Tick>{t('landing.home.screens.scan.identity', undefined, 'Identity checked')}</Tick>
        <Tick>{t('landing.home.screens.scan.income', undefined, 'Income checked')}</Tick>
        <Tick>{t('landing.home.screens.applicant.visale', undefined, 'Visale certificate checked')}</Tick>
      </div>
      <div className={pill}>{t('landing.home.screens.applicant.accept', undefined, 'Accept')}</div>
      <div className="mt-2 rounded-full border border-zinc-300 py-2.5 text-center text-[12px] font-bold">{t('landing.home.screens.applicant.decline', undefined, 'Decline')}</div>
    </Phone>
  );
}

/** Both sides, stop 4: the lease, ready to read and sign. */
export function PhoneLease() {
  const { t } = useLanguage();
  const title = t('landing.home.screens.lease.title', undefined, 'Your lease is ready');
  const note = t('landing.home.screens.lease.note', undefined, 'Read it before you sign.');
  return (
    <Phone label={`${title}. ${note}`}>
      <p className={heading}>{title}</p>
      <p className={`${small} mt-1`}>{note}</p>
      <div className="mt-3 space-y-2 rounded-xl border border-zinc-300 p-3">
        <FileText className="h-5 w-5 text-gold-ink" />
        {[100, 100, 82, 100, 64, 90].map((w, i) => <span key={i} className="block h-1 rounded-full bg-zinc-300" style={{ width: `${w}%` }} />)}
      </div>
      <svg viewBox="0 0 200 60" className="mt-3 w-full text-gold" fill="none" strokeLinecap="round">
        <path d="M24 50h152" stroke="#d4d4d8" strokeWidth="1.5" />
        <path d="M30 44c10-26 20-30 24-8s14 12 20-8 14-14 18 4 10 14 24-4 20-10 30 6" stroke="currentColor" strokeWidth="3" />
      </svg>
      <div className={pill}>{t('landing.home.screens.lease.button', undefined, 'Sign')}</div>
    </Phone>
  );
}

/** Both sides, stop 5: the inventory, room by room. */
export function PhoneInventory() {
  const { t } = useLanguage();
  const title = t('landing.home.screens.inventory.title', undefined, 'Move-in inventory');
  const signed = t('landing.home.screens.inventory.signed', undefined, 'Signed by both of you');
  const lines = [
    [t('landing.home.screens.inventory.walls', undefined, 'Walls'), t('landing.home.screens.inventory.good', undefined, 'Good')],
    [t('landing.home.screens.inventory.window', undefined, 'Window'), t('landing.home.screens.inventory.good', undefined, 'Good')],
    [t('landing.home.screens.inventory.table', undefined, 'Table'), t('landing.home.screens.inventory.scratch', undefined, 'A scratch')],
  ];
  return (
    <Phone label={`${title}. ${signed}.`}>
      <p className={heading}>{title}</p>
      <p className={`${small} mt-1`}>{t('landing.home.screens.inventory.room', undefined, 'Main room')}</p>
      <div className="mt-3 border-t border-ink">
        {lines.map(([thing, state]) => (
          <p key={thing} className="flex justify-between gap-2 border-b border-zinc-200 py-2 text-[12px] text-ink"><span>{thing}</span><span className="font-semibold">{state}</span></p>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-gold-ink">
        {[0, 1].map((i) => <div key={i} className="rounded-lg bg-gold-wash p-2"><RoomLines className="w-full" /></div>)}
      </div>
      <div className="mt-auto rounded-xl border border-gold-line bg-gold-wash px-3"><Tick>{signed}</Tick></div>
    </Phone>
  );
}
