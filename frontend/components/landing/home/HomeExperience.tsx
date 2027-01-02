'use client';

import { type ReactNode, type RefObject, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useReducedMotion } from 'framer-motion';
import { Check } from 'lucide-react';
import { useLanguage } from '@/lib/LanguageContext';
import { parseSearch, toSearchUrl } from '@/lib/smartSearch';
import SmartSearch from './SmartSearch';
import Route from './Route';
import { Answer, Closing, Limits, OtherDoor, Price, Questions, Story, wrap } from './sections';

export type Audience = 'tenant' | 'landlord';

/* Ordinary street photos, all CC0. Sources: docs/features/landing/DOSSIER.md. */
const CITIES = [
  { id: 'nantes', name: 'Nantes', focus: '60% 42%' },
  { id: 'paris', name: 'Paris', focus: '50% 50%' },
  { id: 'lyon', name: 'Lyon', focus: '60% 50%' },
  { id: 'lille', name: 'Lille', focus: '48% 50%' },
  { id: 'toulouse', name: 'Toulouse', focus: '50% 50%' },
  { id: 'bordeaux', name: 'Bordeaux', focus: '40% 50%' },
  { id: 'rennes', name: 'Rennes', focus: '60% 50%' },
  { id: 'montpellier', name: 'Montpellier', focus: '72% 50%' },
] as const;
const CITY_SECONDS = 4;
const LANDLORD_PHOTO = 2; // Lyon

/**
 * The home page body, for both audiences: the switch swaps the copy, and the
 * sentence search becomes "List my place" for an owner. `children` is the block
 * of real listings. Nothing is hidden behind an animation. The open stop lives here
 * because the landlord's quick answer opens the one about applications.
 */
export default function HomeExperience({ children }: { children?: ReactNode }) {
  const [audience, setAudience] = useState<Audience>('tenant');
  const [stop, setStop] = useState(0);
  const title = useRef<HTMLHeadingElement>(null);

  const change = (next: Audience) => { setAudience(next); setStop(0); };
  // The door at the bottom of the page: start again from the top, as the other side.
  const enter = (next: Audience) => {
    change(next);
    // The site scrolls smoothly by default, and Safari drops that when the focus moves.
    window.scrollTo({ top: 0, behavior: 'instant' });
    title.current?.focus({ preventScroll: true });
  };

  return (
    <div data-testid="home-experience" className="bg-paper text-ink">
      <Hero audience={audience} onAudience={change} titleRef={title} />
      <Answer audience={audience} onStop={setStop} />
      <Route audience={audience} open={stop} onOpen={setStop} />
      {children}
      <Price audience={audience} />
      <Limits audience={audience} />
      <Story audience={audience} />
      <Questions audience={audience} />
      <Closing audience={audience} />
      <OtherDoor audience={audience} onEnter={enter} />
    </div>
  );
}

/**
 * For a tenant, the headline names a new city every few seconds, with its photo and
 * an example search. Pointing at a city tile shows that city; that, or using the
 * search, stops the change, and it never starts for visitors who ask for reduced
 * motion. The first step is "home". A landlord gets a headline that stays still.
 */
function Hero({ audience, onAudience, titleRef }: { audience: Audience; onAudience: (a: Audience) => void; titleRef: RefObject<HTMLHeadingElement | null> }) {
  const { t } = useLanguage();
  const reduce = useReducedMotion();
  const tenant = audience === 'tenant';
  // Step 0 is "home" over the first city's photo; step n is city n - 1.
  const [step, setStep] = useState(0);
  const [moving, setMoving] = useState(true);

  useEffect(() => {
    if (reduce || !moving || !tenant) return;
    // Nantes already had its photo under "home", so the round goes 0, 2, 3, ... and back.
    const timer = setInterval(() => setStep((s) => (s === 0 ? 2 : (s + 1) % (CITIES.length + 1))), CITY_SECONDS * 1000);
    return () => clearInterval(timer);
  }, [reduce, moving, tenant]);

  const current = tenant ? Math.max(0, step - 1) : LANDLORD_PHOTO;
  const city = CITIES[current];
  const home = tenant
    ? t('landing.home.hero.tenant.place', undefined, 'home.')
    : t('landing.home.hero.landlord.place', undefined, 'in France.');
  const show = (i: number) => { setMoving(false); setStep(i + 1); };

  return (
    <section>
      <div className="grid bg-gold lg:min-h-[640px] lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)]">
        <div className="flex flex-col items-start justify-center px-5 pb-8 pt-28 sm:px-10 lg:pb-20 lg:pl-[max(2.5rem,calc(50vw-36rem))] lg:pr-12 lg:pt-32">
          <AudienceSwitch audience={audience} onAudience={onAudience} />
          <h1 ref={titleRef} tabIndex={-1} className="font-display mt-7 text-[clamp(2.35rem,5.2vw,4.6rem)] font-medium leading-[1.05] tracking-[-0.022em] outline-none">
            {tenant
              ? t('landing.home.hero.tenant.title', undefined, 'Next stop:')
              : t('landing.home.hero.landlord.title', undefined, 'Their first address')}{' '}
            <span className="sr-only">{home}</span>
            <span aria-hidden="true" data-testid="hero-place" className="block">{tenant && step > 0 ? `${city.name}.` : home}</span>
          </h1>
          <p className="mt-4 max-w-[27em] text-lg leading-relaxed text-ink">
            {tenant
              ? t('landing.home.hero.tenant.sub', undefined, 'A room, a studio, a flatshare. Look from where you are, and sign the lease online before you travel.')
              : t('landing.home.hero.landlord.sub', undefined, 'Someone is packing and needs a place to put their suitcases down. Post your ad, choose your tenant, sign online.')}
          </p>
          {tenant ? (
            <div className="w-full">
              <SmartSearch example={t(`landing.home.hero.search.examples.${city.id}`)} onUse={() => setMoving(false)} />
            </div>
          ) : (
            <Link href="/auth/register?role=landlord" className="mt-7 rounded-full bg-ink px-7 py-4 text-base font-semibold text-white hover:bg-zinc-800">
              {t('landing.home.hero.landlord.button', undefined, 'List my place for free')}
            </Link>
          )}
          <Facts audience={audience} />
        </div>
        <div className="relative h-[200px] lg:h-auto">
          {CITIES.map((c, i) => (
            <Image
              key={c.id}
              src={`/images/cities/${c.id}.jpg`}
              alt=""
              fill
              priority={i === 0}
              sizes="(min-width: 1024px) 50vw, 100vw"
              style={{ objectPosition: c.focus }}
              className={`object-cover transition-opacity duration-700 motion-reduce:transition-none ${i === current ? 'opacity-100' : 'opacity-0'}`}
            />
          ))}
        </div>
      </div>
      {tenant && (
        <nav aria-label={t('landing.home.hero.cities', undefined, 'Choose a city')} className={`${wrap} relative mt-4 lg:-mt-12`}>
          <ul className="-mx-5 flex gap-2.5 overflow-x-auto px-5 pb-2 sm:-mx-10 sm:px-10 lg:mx-0 lg:grid lg:grid-cols-8 lg:overflow-visible lg:p-0">
            {CITIES.map((c, i) => (
              <li key={c.id} className="flex-none">
                <Link
                  href={toSearchUrl(parseSearch(c.name))}
                  onMouseEnter={() => show(i)}
                  onFocus={() => show(i)}
                  className="relative block h-28 w-28 overflow-hidden rounded-2xl border-[3px] border-paper hover:border-gold focus-visible:border-ink lg:h-32 lg:w-full"
                >
                  <Image src={`/images/cities/${c.id}.jpg`} alt="" fill sizes="150px" style={{ objectPosition: c.focus }} className="object-cover" />
                  <span className="absolute bottom-1.5 left-1.5 rounded-full bg-white px-2.5 py-0.5 text-[13px] font-bold">{c.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </section>
  );
}

/** Three short facts, so the page makes sense before any scrolling. */
function Facts({ audience }: { audience: Audience }) {
  const { t } = useLanguage();
  const facts = audience === 'tenant' ? [
    t('landing.home.hero.tenant.facts.identity', undefined, "Landlords' identity checked"),
    t('landing.home.hero.tenant.facts.lease', undefined, 'Official lease, signed online'),
    t('landing.home.hero.tenant.facts.pay', undefined, 'Pay nothing before you sign'),
  ] : [
    t('landing.home.hero.landlord.facts.choose', undefined, 'You choose your tenant'),
    t('landing.home.hero.landlord.facts.street', undefined, 'Your street stays hidden at first'),
    t('landing.home.hero.landlord.facts.lease', undefined, 'The official lease, filled in'),
  ];
  return (
    <ul data-testid="hero-facts" className="mt-6 flex flex-col gap-2 text-[15px] font-semibold sm:flex-row sm:flex-wrap sm:gap-x-6">
      {facts.map((fact) => (
        <li key={fact} className="flex items-center gap-2">
          <span aria-hidden="true" className="grid h-5 w-5 flex-none place-items-center rounded-full bg-ink text-white"><Check className="h-3 w-3" strokeWidth={4} /></span>
          {fact}
        </li>
      ))}
    </ul>
  );
}

function AudienceSwitch({ audience, onAudience }: { audience: Audience; onAudience: (a: Audience) => void }) {
  const { t } = useLanguage();
  const options: { id: Audience; label: string }[] = [
    { id: 'tenant', label: t('landing.home.switch.tenant', undefined, 'Moving to France') },
    { id: 'landlord', label: t('landing.home.switch.landlord', undefined, 'Letting a place') },
  ];
  return (
    <div role="group" aria-label={t('landing.home.switch.label', undefined, 'Who is this page for?')} className="inline-flex rounded-full bg-white p-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={audience === o.id}
          onClick={() => onAudience(o.id)}
          className={`rounded-full px-3 py-2.5 text-[13px] font-semibold sm:px-5 sm:text-[15px] ${audience === o.id ? 'bg-ink text-white' : 'text-ink'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
