'use client';

import { type ReactNode, useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useReducedMotion } from 'framer-motion';
import { useLanguage } from '@/lib/LanguageContext';
import SmartSearch from './SmartSearch';
import Route from './Route';
import { About, Help, Limits, Price, Story } from './sections';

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

/**
 * The home page body, for both audiences: the switch swaps the copy, and the
 * sentence search becomes "List my place" for an owner. `children` is the block
 * of real listings. Nothing is hidden behind an animation.
 */
export default function HomeExperience({ children }: { children?: ReactNode }) {
  const [audience, setAudience] = useState<Audience>('tenant');

  return (
    <div data-testid="home-experience" className="bg-white text-ink">
      <Hero audience={audience} onAudience={setAudience} />
      <Route audience={audience} />
      {children}
      <Price audience={audience} />
      <Limits audience={audience} />
      <Story audience={audience} />
      <About audience={audience} />
      <Help audience={audience} />
    </div>
  );
}

/**
 * The headline names a new city every few seconds, with its photo, its caption
 * and an example search. Choosing a city or using the search stops it, and it
 * never starts for visitors who ask for reduced motion. The first step is "home".
 */
function Hero({ audience, onAudience }: { audience: Audience; onAudience: (a: Audience) => void }) {
  const { t } = useLanguage();
  const reduce = useReducedMotion();
  const tenant = audience === 'tenant';
  // Step 0 is "home" over the first city's photo; step n is city n - 1.
  const [step, setStep] = useState(0);
  const [moving, setMoving] = useState(true);

  useEffect(() => {
    if (reduce || !moving) return;
    // Nantes already had its photo under "home", so the round goes 0, 2, 3, ... and back.
    const timer = setInterval(() => setStep((s) => (s === 0 ? 2 : (s + 1) % (CITIES.length + 1))), CITY_SECONDS * 1000);
    return () => clearInterval(timer);
  }, [reduce, moving]);

  const current = Math.max(0, step - 1);
  const city = CITIES[current];
  const home = tenant
    ? t('landing.home.hero.tenant.place', undefined, 'home.')
    : t('landing.home.hero.landlord.place', undefined, 'in France.');
  const named = tenant ? `${city.name}.` : t('landing.home.hero.landlord.city', { city: city.name }, `in ${city.name}.`);

  return (
    <section>
      <div className="grid bg-gold lg:min-h-[min(900px,100vh)] lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)]">
        <div className="flex flex-col items-start justify-center px-5 pb-10 pt-32 sm:px-10 lg:pb-14 lg:pl-[max(2.5rem,calc(50vw-36rem))] lg:pr-12 lg:pt-40">
          <AudienceSwitch audience={audience} onAudience={onAudience} />
          <h1 className="font-display mt-8 text-[clamp(2.35rem,5.5vw,5.1rem)] font-medium leading-[1.05] tracking-[-0.022em]">
            {tenant
              ? t('landing.home.hero.tenant.title', undefined, 'Next stop:')
              : t('landing.home.hero.landlord.title', undefined, 'Their first address')}{' '}
            <span className="sr-only">{home}</span>
            <span aria-hidden="true" data-testid="hero-place" className="block">{step === 0 ? home : named}</span>
          </h1>
          <p className="mt-5 max-w-[27em] text-lg leading-relaxed text-ink sm:text-xl">
            {tenant
              ? t('landing.home.hero.tenant.sub', undefined, 'A room, a studio, a flatshare. Look from where you are, and sign the lease online before you travel.')
              : t('landing.home.hero.landlord.sub', undefined, 'Someone is packing and needs a place to put their suitcases down. Post your ad, choose your tenant, sign online.')}
          </p>
          {tenant ? (
            <div className="w-full">
              <SmartSearch example={t(`landing.home.hero.search.examples.${city.id}`)} onUse={() => setMoving(false)} />
            </div>
          ) : (
            <Link href="/auth/register?role=landlord" className="mt-8 rounded-full bg-ink px-7 py-4 text-base font-semibold text-white hover:bg-zinc-800">
              {t('landing.home.hero.landlord.button', undefined, 'List my place')}
            </Link>
          )}
        </div>
        <div className="relative h-[390px] lg:h-auto">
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
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 pb-8 pt-3 sm:px-10 xl:px-0">
        <div role="group" aria-label={t('landing.home.hero.cities', undefined, 'Choose a city')} className="flex flex-wrap gap-x-5">
          {CITIES.map((c, i) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={i === current}
              onClick={() => { setMoving(false); setStep(i + 1); }}
              className={`font-display border-b-[3px] py-2.5 text-lg font-medium ${i === current ? 'border-gold text-ink' : 'border-transparent text-zinc-600 hover:text-ink'}`}
            >
              {c.name}
            </button>
          ))}
        </div>
        <p className="text-[15px] text-zinc-600">{t(`landing.home.hero.captions.${city.id}`)}</p>
      </div>
    </section>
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
