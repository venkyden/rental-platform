'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLanguage } from '@/lib/LanguageContext';
import { formatMonth, parseSearch, suggestCities, toSearchUrl } from '@/lib/smartSearch';

/**
 * One sentence in, filters out. Everything is understood locally as the visitor
 * types (lib/smartSearch.ts) and echoed back as chips, so they can see what
 * the search will use before they send it.
 */
export default function SmartSearch({ example, onUse }: { example: string; onUse: () => void }) {
  const { t, language } = useLanguage();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [announced, setAnnounced] = useState('');
  const parsed = useMemo(() => parseSearch(text), [text]);
  const cities = useMemo(() => suggestCities(text), [text]);

  const typologyLabel = { studio: 'Studio', t1: 'T1', t2: 'T2', t3plus: 'T3+' } as const;
  const understoodLabel = t('landing.home.hero.search.understood', undefined, 'Understood:');
  const understood = [
    parsed.city,
    parsed.typology && typologyLabel[parsed.typology],
    parsed.colocation && t('landing.hero.colocation', undefined, 'Flatshare'),
    parsed.bedrooms && t('search.smart.bedrooms', { count: parsed.bedrooms }, `${parsed.bedrooms}+ bedrooms`),
    parsed.bathrooms && t('search.smart.bathrooms', { count: parsed.bathrooms }, `${parsed.bathrooms}+ bathrooms`),
    parsed.furnished === true && t('listing.furnished', undefined, 'Furnished'),
    parsed.furnished === false && t('listing.unfurnished', undefined, 'Unfurnished'),
    parsed.maxRent && t('search.smart.budget', { amount: parsed.maxRent }, `Up to €${parsed.maxRent}`),
    ...parsed.amenities.map((a) => t(`property.amenity_labels.${a}`, undefined, a)),
    parsed.moveIn && t('search.smart.from', { month: formatMonth(parsed.moveIn, language) }, `From ${formatMonth(parsed.moveIn, language)}`),
    parsed.months && t('search.smart.months', { count: parsed.months }, `${parsed.months} months or longer`),
  ].filter((v): v is string => typeof v === 'string' && v.length > 0);

  // Screen readers hear the result once typing pauses, not on every keystroke.
  const summary = understood.length ? `${understoodLabel} ${understood.join(', ')}` : '';
  useEffect(() => {
    const timer = setTimeout(() => setAnnounced(summary), 700);
    return () => clearTimeout(timer);
  }, [summary]);

  // Clicking a suggestion removes its button, so hand focus back to the sentence.
  const fill = (value: string) => {
    setText(value);
    inputRef.current?.focus();
  };
  const completeCity = (city: string) => {
    // Replace the half-typed place at the end of the sentence, or add the city.
    const typed = parsed.city;
    const endsWithTyped = typed && text.toLowerCase().trimEnd().endsWith(typed.toLowerCase());
    fill(endsWithTyped ? `${text.trimEnd().slice(0, -typed.length)}${city} ` : `${text.trimEnd()} ${city} `);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(toSearchUrl(parsed));
  };

  return (
    <form onSubmit={submit} role="search" className="mt-8 max-w-xl">
      <label htmlFor="smart-search" className="font-display block text-2xl text-ink sm:text-3xl">
        {t('landing.home.hero.search.lead', undefined, "I'm looking for")}
      </label>
      <div className="mt-2.5 sm:flex sm:items-center sm:gap-3 sm:rounded-full sm:bg-white sm:p-2 sm:pl-5 sm:focus-within:outline sm:focus-within:outline-3 sm:focus-within:outline-ink">
        <input
          id="smart-search"
          ref={inputRef}
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onFocus={onUse}
          placeholder={example}
          maxLength={200}
          autoComplete="off"
          aria-describedby="smart-search-understood"
          className="block w-full min-w-0 flex-1 !rounded-full border-0 bg-white px-5 py-4 text-[17px] text-ink placeholder:text-zinc-500 focus:outline-3 focus:outline-ink focus:ring-0 sm:!rounded-none sm:bg-transparent sm:px-0 sm:py-2 sm:focus:outline-none"
        />
        <button type="submit" className="mt-2.5 w-full shrink-0 rounded-full bg-ink px-6 py-4 text-base font-semibold text-white hover:bg-zinc-800 sm:mt-0 sm:w-auto sm:py-3.5">
          {t('landing.home.hero.search.button', undefined, 'Show me homes')}
        </button>
      </div>
      <p role="status" className="sr-only">{announced}</p>

      <div className="mt-3 flex min-h-[2rem] flex-wrap items-center gap-2 text-sm text-ink">
        <div id="smart-search-understood" className="flex flex-wrap items-center gap-2">
          {text === '' && <span>{t('landing.home.hero.search.hint', undefined, 'No account needed to look around.')}</span>}
          {understood.length > 0 && (
            <>
              <span>{understoodLabel}</span>
              {understood.map((chip) => (
                <span key={chip} className="rounded-full bg-white px-3 py-1 font-semibold">{chip}</span>
              ))}
            </>
          )}
        </div>
        {cities.map((city) => (
          <button key={city} type="button" onClick={() => completeCity(city)} className="rounded-full border border-dashed border-ink px-3 py-1 font-semibold hover:bg-white">
            {city}?
          </button>
        ))}
      </div>
    </form>
  );
}
