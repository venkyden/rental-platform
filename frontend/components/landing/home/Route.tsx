'use client';

import { type ReactNode, useRef } from 'react';
import Image from 'next/image';
import { motion, useReducedMotion, useScroll, useSpring } from 'framer-motion';
import { useLanguage } from '@/lib/LanguageContext';
import type { Audience } from './HomeExperience';
import { PhoneApplicant, PhoneCapture, PhoneChat, PhoneInventory, PhoneLease, PhoneListing, PhoneScan, PhoneWatch } from './screens';

interface Stop { label: string; title: string; body: string; phone: ReactNode }

/* Where each label sits around the logo on a computer, in % of the drawing. The
   drawing is twice as wide as it is high, and the logo is centred at (50, 78). */
const AROUND = [{ x: 12, y: 72 }, { x: 24, y: 26 }, { x: 50, y: 10 }, { x: 76, y: 26 }, { x: 88, y: 72 }];

function useStops(audience: Audience): Stop[] {
  const { t } = useLanguage();
  if (audience === 'tenant') {
    return [
      {
        label: t('landing.home.route.tenant.rooms.label', undefined, 'The rooms'),
        title: t('landing.home.route.tenant.rooms.title', undefined, 'See every room.'),
        body: t('landing.home.route.tenant.rooms.body', undefined, 'The landlord photographs the rooms on site. Some film a walk-through too, so you see how one room leads to the next before you pack a single box.'),
        phone: <PhoneWatch />,
      },
      {
        label: t('landing.home.route.tenant.owner.label', undefined, 'The landlord'),
        title: t('landing.home.route.tenant.owner.title', undefined, 'Know who you are writing to.'),
        body: t('landing.home.route.tenant.owner.body', undefined, "A landlord's identity is checked before the ad goes online. Ask all your questions on the site, even the one about the water pressure. The answers stay there, in writing."),
        phone: <PhoneChat />,
      },
      {
        label: t('landing.home.route.tenant.papers.label', undefined, 'Your papers'),
        title: t('landing.home.route.tenant.papers.title', undefined, 'Show your papers once.'),
        body: t('landing.home.route.tenant.papers.body', undefined, 'We check your identity and income, then delete those documents. The landlord sees the result, never the papers. No guarantor? Visale is a free guarantee from Action Logement: visale.fr tells you whether you qualify, and we can check your certificate.'),
        phone: <PhoneScan />,
      },
      {
        label: t('landing.home.route.tenant.lease.label', undefined, 'The lease'),
        title: t('landing.home.route.tenant.lease.title', undefined, 'Sign before you pack.'),
        body: t('landing.home.route.tenant.lease.body', undefined, 'It is the official French lease, with the deposit kept within the legal limit. You read it, you both sign online and each keep a copy. Pay nothing before you have signed it.'),
        phone: <PhoneLease />,
      },
      {
        label: t('landing.home.route.tenant.door.label', undefined, 'The front door'),
        title: t('landing.home.route.tenant.door.title', undefined, 'Open the door.'),
        body: t('landing.home.route.tenant.door.body', undefined, 'On the day you get the keys, you note the condition of each room, with photos, and you both sign. Keep that inventory: it speaks for you the day you leave and ask for your deposit.'),
        phone: <PhoneInventory />,
      },
    ];
  }
  return [
    {
      label: t('landing.home.route.landlord.ad.label', undefined, 'Your ad'),
      title: t('landing.home.route.landlord.ad.title', undefined, 'Your ad, from your phone.'),
      body: t('landing.home.route.landlord.ad.body', undefined, 'Four short screens, or paste the ad you already have. You are guided through the photos, room by room, and the energy rating is looked up from the number on your certificate.'),
      phone: <PhoneCapture />,
    },
    {
      label: t('landing.home.route.landlord.seen.label', undefined, 'Your future tenants'),
      title: t('landing.home.route.landlord.seen.title', undefined, 'Be seen before they arrive.'),
      body: t('landing.home.route.landlord.seen.body', undefined, 'People who are not in your town yet can find your home, including international and exchange students getting ready to come. Your street stays hidden until you accept an applicant or confirm a visit.'),
      phone: <PhoneListing />,
    },
    {
      label: t('landing.home.route.landlord.applicants.label', undefined, 'The applications'),
      title: t('landing.home.route.landlord.applicants.title', undefined, 'Know who is applying.'),
      body: t('landing.home.route.landlord.applicants.body', undefined, 'Applicants can have their identity, their income and their Visale certificate checked. You see the results, never a pile of papers. Then you choose.'),
      phone: <PhoneApplicant />,
    },
    {
      label: t('landing.home.route.landlord.lease.label', undefined, 'The lease'),
      title: t('landing.home.route.landlord.lease.title', undefined, 'The lease is ready to read.'),
      body: t('landing.home.route.landlord.lease.body', undefined, 'It is the official French model, filled in from your ad and your answers. You read it over, you both sign online and each keep a copy. Nothing to print, nothing to post.'),
      phone: <PhoneLease />,
    },
    {
      label: t('landing.home.route.landlord.keys.label', undefined, 'The keys'),
      title: t('landing.home.route.landlord.keys.title', undefined, 'Hand over the keys.'),
      body: t('landing.home.route.landlord.keys.body', undefined, 'The inventory is done on a phone, with photos, and you both sign it. Once when they move in, once when they leave: you compare the two, and there is less to argue about.'),
      phone: <PhoneInventory />,
    },
  ];
}

/**
 * The walkthrough, one route per audience: the logo with the five stops around it,
 * then a gold line through them. Only the line filling up is animated; the text
 * and the phones are there without JavaScript and with reduced motion.
 */
export default function Route({ audience }: { audience: Audience }) {
  const { t } = useLanguage();
  const line = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: line, offset: ['start 75%', 'end 55%'] });
  const fill = useSpring(scrollYProgress, { stiffness: 90, damping: 24 });
  const stops = useStops(audience);

  return (
    <section data-testid="home-route" className="mx-auto max-w-6xl px-5 pb-10 pt-16 sm:px-10 sm:pt-24 xl:px-0">
      <h2 className="font-display max-w-[13em] text-[clamp(2.3rem,5vw,4.5rem)] font-medium leading-[1.06] tracking-[-0.022em] lg:mx-auto lg:text-center">
        {audience === 'tenant'
          ? t('landing.home.route.tenant.title', undefined, 'From your screen to your front door')
          : t('landing.home.route.landlord.title', undefined, 'From empty room to keys handed over')}
      </h2>

      <div className="relative mt-10 flex items-start gap-4 lg:mx-auto lg:mt-14 lg:block lg:aspect-[2/1] lg:max-w-[820px]">
        <svg viewBox="0 0 100 50" className="absolute inset-0 hidden h-full w-full text-gold lg:block" aria-hidden="true">
          {AROUND.map((p) => <line key={p.x} x1="50" y1="39" x2={p.x} y2={p.y / 2} stroke="currentColor" strokeWidth="0.35" />)}
          <line x1="50" y1="39" x2="50" y2="50" stroke="currentColor" strokeWidth="0.35" />
        </svg>
        <Image src="/images/roomivo-icon.png" alt="" width={320} height={320} className="-ml-1 h-auto w-12 flex-none lg:absolute lg:left-1/2 lg:top-[78%] lg:ml-0 lg:w-36 lg:-translate-x-1/2 lg:-translate-y-1/2" />
        <ol className="flex flex-wrap gap-2 lg:contents">
          {stops.map((stop, i) => (
            <li key={i} className="lg:absolute lg:-translate-x-1/2 lg:-translate-y-1/2" style={{ left: `${AROUND[i].x}%`, top: `${AROUND[i].y}%` }}>
              <a href={`#stop-${i + 1}`} className="font-display flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border border-gold-line bg-white px-4 text-base hover:border-ink lg:px-5 lg:py-3 lg:text-xl">
                <span className="lining-nums text-gold-text">{i + 1}</span>{stop.label}
              </a>
            </li>
          ))}
        </ol>
      </div>

      <div ref={line} className="relative">
        <div className="absolute inset-y-0 left-5 w-[3px] -translate-x-1/2 bg-gold-line lg:left-1/2" aria-hidden="true" />
        <motion.div style={{ scaleY: reduce ? 1 : fill, x: '-50%' }} className="absolute inset-y-0 left-5 w-[3px] origin-top bg-gold lg:left-1/2" aria-hidden="true" />
        {stops.map((stop, i) => (
          <div key={i} id={`stop-${i + 1}`} className="relative grid scroll-mt-20 grid-cols-[minmax(0,1fr)] items-center gap-8 py-10 pl-14 lg:grid-cols-2 lg:gap-32 lg:py-12 lg:pl-0">
            <span aria-hidden="true" className="font-display lining-nums absolute left-5 top-9 grid h-11 w-11 -translate-x-1/2 place-items-center rounded-full border-2 border-gold bg-white text-lg font-semibold text-gold-text lg:left-1/2 lg:top-1/2 lg:-translate-y-1/2">{i + 1}</span>
            <div className={i % 2 ? 'lg:order-2' : ''}>
              <h3 className="font-display text-[clamp(1.9rem,3.2vw,2.9rem)] font-medium leading-[1.08] tracking-[-0.02em]">{stop.title}</h3>
              <p className="mt-4 max-w-[32em] text-lg leading-relaxed text-zinc-700">{stop.body}</p>
            </div>
            {stop.phone}
          </div>
        ))}
      </div>
    </section>
  );
}
