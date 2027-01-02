'use client';

import type { MouseEvent, ReactNode } from 'react';
import { flushSync } from 'react-dom';
import Image from 'next/image';
import { useLanguage } from '@/lib/LanguageContext';
import type { Audience } from './HomeExperience';
import { PhoneApplicant, PhoneCapture, PhoneChat, PhoneInventory, PhoneLease, PhoneListing, PhoneScan, PhoneWatch } from './screens';

interface Stop { title: string; body: string; phone: ReactNode }

function useStops(audience: Audience): Stop[] {
  const { t } = useLanguage();
  if (audience === 'tenant') {
    return [
      {
        title: t('landing.home.route.tenant.rooms.title', undefined, 'See every room.'),
        body: t('landing.home.route.tenant.rooms.body', undefined, 'The landlord photographs the rooms on site. Some film a walk-through too, so you see how one room leads to the next before you pack a single box.'),
        phone: <PhoneWatch />,
      },
      {
        title: t('landing.home.route.tenant.owner.title', undefined, 'Know who you are writing to.'),
        body: t('landing.home.route.tenant.owner.body', undefined, "A landlord's identity is checked before the ad goes online. Ask all your questions on the site, even the one about the water pressure. The answers stay there, in writing."),
        phone: <PhoneChat />,
      },
      {
        title: t('landing.home.route.tenant.papers.title', undefined, 'Show your papers once.'),
        body: t('landing.home.route.tenant.papers.body', undefined, 'We check your identity and income, then delete those documents. The landlord sees the result, never the papers. No guarantor? Visale is a free guarantee from Action Logement: visale.fr tells you whether you qualify, and we can check your certificate.'),
        phone: <PhoneScan />,
      },
      {
        title: t('landing.home.route.tenant.lease.title', undefined, 'Sign before you pack.'),
        body: t('landing.home.route.tenant.lease.body', undefined, 'It is the official French lease, with the deposit kept within the legal limit. You read it, you both sign online and each keep a copy. Pay nothing before you have signed it.'),
        phone: <PhoneLease />,
      },
      {
        title: t('landing.home.route.tenant.door.title', undefined, 'Open the door.'),
        body: t('landing.home.route.tenant.door.body', undefined, 'On the day you get the keys, you note the condition of each room, with photos, and you both sign. Keep that inventory: it speaks for you the day you leave and ask for your deposit.'),
        phone: <PhoneInventory />,
      },
    ];
  }
  return [
    {
      title: t('landing.home.route.landlord.ad.title', undefined, 'Your ad, from your phone.'),
      body: t('landing.home.route.landlord.ad.body', undefined, 'Four short screens, or paste the ad you already have. You are guided through the photos, room by room, and the energy rating is looked up from the number on your certificate.'),
      phone: <PhoneCapture />,
    },
    {
      title: t('landing.home.route.landlord.seen.title', undefined, 'Be seen before they arrive.'),
      body: t('landing.home.route.landlord.seen.body', undefined, 'People who are not in your town yet can find your home, including international and exchange students getting ready to come. Your street stays hidden until you accept an applicant or confirm a visit.'),
      phone: <PhoneListing />,
    },
    {
      title: t('landing.home.route.landlord.applicants.title', undefined, 'Know who is applying.'),
      body: t('landing.home.route.landlord.applicants.body', undefined, 'Applicants can have their identity, their income and their Visale certificate checked. You see the results, never a pile of papers. Then you choose.'),
      phone: <PhoneApplicant />,
    },
    {
      title: t('landing.home.route.landlord.lease.title', undefined, 'The lease is ready to read.'),
      body: t('landing.home.route.landlord.lease.body', undefined, 'It is the official French model, filled in from your ad and your answers. You read it over, you both sign online and each keep a copy. Nothing to print, nothing to post.'),
      phone: <PhoneLease />,
    },
    {
      title: t('landing.home.route.landlord.keys.title', undefined, 'Hand over the keys.'),
      body: t('landing.home.route.landlord.keys.body', undefined, 'The inventory is done on a phone, with photos, and you both sign it. Once when they move in, once when they leave: you compare the two, and there is less to argue about.'),
      phone: <PhoneInventory />,
    },
  ];
}

/**
 * The walkthrough, one route per audience: a gold line from the logo through five
 * stops, one open at a time. On a computer a single phone beside the line follows
 * the open stop; on a phone each stop carries its own. The stops are native
 * <details>, so they also open without JavaScript.
 */
export default function Route({ audience, open, onOpen }: { audience: Audience; open: number; onOpen: (stop: number) => void }) {
  const { t } = useLanguage();
  const stops = useStops(audience);

  // Closing a tall stop above would pull the one just tapped off the screen: hold it still.
  const choose = (e: MouseEvent<HTMLElement>, i: number) => {
    e.preventDefault();
    const summary = e.currentTarget;
    const before = summary.getBoundingClientRect().top;
    flushSync(() => onOpen(i));
    window.scrollBy({ top: summary.getBoundingClientRect().top - before, behavior: 'instant' });
  };

  return (
    <section data-testid="home-route" className="mx-auto max-w-6xl px-5 py-12 [overflow-anchor:none] sm:px-10 sm:py-[4.5rem] xl:px-0">
      <h2 className="font-display text-[clamp(1.9rem,4vw,3rem)] font-medium leading-[1.1] tracking-[-0.022em]">
        {audience === 'tenant'
          ? t('landing.home.route.tenant.title', undefined, 'From your screen to your front door')
          : t('landing.home.route.landlord.title', undefined, 'From empty room to keys handed over')}
      </h2>
      <div className="mt-7 grid grid-cols-[minmax(0,1fr)] items-center gap-16 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div>
          <Image src="/images/roomivo-icon.png" alt="" width={320} height={320} className="relative z-10 -mb-1 -ml-2 h-auto w-[60px]" />
          <div className="relative">
            <div className="absolute -top-2 bottom-8 left-[21px] w-0.5 bg-gold" aria-hidden="true" />
            {stops.map((stop, i) => (
              <details key={`${audience}-${i}`} id={`stop-${i + 1}`} name="home-route" open={i === open} className="group relative scroll-mt-28">
                <summary onClick={(e) => choose(e, i)} className="flex cursor-pointer list-none items-start gap-[18px] py-2.5 [&::-webkit-details-marker]:hidden">
                  <span aria-hidden="true" className="font-display lining-nums grid h-11 w-11 flex-none place-items-center rounded-full border-2 border-gold bg-paper text-lg group-open:bg-gold">{i + 1}</span>
                  <h3 className="font-display pt-2 text-[1.45rem] font-medium leading-[1.15]">{stop.title}</h3>
                </summary>
                <div className="pb-4 pl-[62px]">
                  <p className="max-w-[34em] text-base leading-relaxed text-zinc-700">{stop.body}</p>
                  <div className="mt-5 lg:hidden">{stop.phone}</div>
                </div>
              </details>
            ))}
          </div>
        </div>
        <div className="hidden h-[550px] place-items-center lg:grid">
          <div className="scale-125">{stops[open].phone}</div>
        </div>
      </div>
    </section>
  );
}
