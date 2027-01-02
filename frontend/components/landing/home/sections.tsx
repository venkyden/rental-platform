'use client';

import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { useLanguage } from '@/lib/LanguageContext';
import type { Audience } from './HomeExperience';

/* The home page below the hero. Copy rules: docs/features/landing/DOSSIER.md. */

const wrap = 'mx-auto max-w-6xl px-5 sm:px-10 xl:px-0';
const h2 = 'font-display font-medium leading-[1.06] tracking-[-0.022em]';
const body = 'text-lg leading-relaxed text-zinc-700';
const mail = <a href="mailto:contact@roomivo.eu" className="font-semibold text-ink underline underline-offset-4">contact@roomivo.eu</a>;

/** What happened to the founders. Only facts they told; the platform is not named. */
export function Story({ audience }: { audience: Audience }) {
  const { t } = useLanguage();
  return (
    <section className="bg-ink text-white">
      <div className={`${wrap} grid gap-7 py-16 sm:py-24 lg:grid-cols-[5fr_7fr] lg:gap-20`}>
        <h2 className={`${h2} text-[clamp(2.3rem,4.2vw,3.9rem)] text-gold-bright`}>
          {t('landing.home.story.title', undefined, 'We arrived. The home was nowhere to be found.')}
        </h2>
        <div className="max-w-[36rem] space-y-6 text-xl leading-normal sm:text-[1.4rem]">
          <p className="text-white">{t('landing.home.story.arrival', undefined, 'When we landed in France, we went to the address we had been given. We could not find the home. We could not reach the landlord, or the platform. We were stranded.')}</p>
          <p className="text-white">{t('landing.home.story.deposit', undefined, 'A deposit never came back either. We did not know the law, and nobody told us about it. We had no idea who to turn to, or what to do next.')}</p>
          <p className="text-white">
            {audience === 'tenant'
              ? t('landing.home.story.tenant', undefined, 'That is why Roomivo exists.')
              : t('landing.home.story.landlord', undefined, 'You can be reached, and your home is real. Roomivo exists so that people can see it.')}
          </p>
        </div>
      </div>
    </section>
  );
}

export function Look({ audience }: { audience: Audience }) {
  const { t } = useLanguage();
  const tenant = audience === 'tenant';
  return (
    <section className={`${wrap} grid items-end gap-10 py-16 sm:py-28 lg:grid-cols-[5fr_6fr] lg:gap-20`}>
      <figure className="order-2 lg:order-1">
        <div className="relative h-[420px] lg:h-[620px]">
          <Image src="/images/cities/lille-lepelletier.jpg" alt="" fill sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
        </div>
        <figcaption className="mt-2.5 text-[15px] text-zinc-600">{t('landing.home.look.caption', undefined, 'Lille, rue Lepelletier.')}</figcaption>
      </figure>
      <div className="order-1 lg:order-2 lg:pb-9">
        <h2 className={`${h2} text-[clamp(2.1rem,3.7vw,3.3rem)]`}>
          {tenant
            ? t('landing.home.look.tenant.title', undefined, 'Look at the room before the city.')
            : t('landing.home.look.landlord.title', undefined, 'Your phone is all you need.')}
        </h2>
        <p className={`${body} mt-4 max-w-[32em]`}>
          {tenant
            ? t('landing.home.look.tenant.body', undefined, 'The landlord photographs the rooms on site. Some film a walk-through too, and you can write to them with your questions. Yes, even about the water pressure.')
            : t('landing.home.look.landlord.body', undefined, 'Photograph each room, film a walk-through if you feel like it, answer a few questions. One tip: open the shutters.')}
        </p>
      </div>
    </section>
  );
}

export function PapersAndLease({ audience }: { audience: Audience }) {
  const { t } = useLanguage();
  const tenant = audience === 'tenant';
  return (
    <section className={wrap}>
      <div className="grid border-t border-ink lg:grid-cols-2">
        <Column
          title={tenant
            ? t('landing.home.papers.tenant.title', undefined, "Your papers don't do a tour of the town.")
            : t('landing.home.papers.landlord.title', undefined, 'A clear result, without the pile of paper.')}
          text={tenant
            ? t('landing.home.papers.tenant.body', undefined, 'We check your identity and income, then delete those documents. The landlord gets the result. No guarantor? Visale is a free guarantee from Action Logement: visale.fr tells you whether you qualify.')
            : t('landing.home.papers.landlord.body', undefined, 'Applicants can have their identity and income checked. You get the result, not blurry photos of payslips.')}
          panel={tenant
            ? t('landing.home.papers.tenant.panel', undefined, 'What the landlord will see')
            : t('landing.home.papers.landlord.panel', undefined, 'What you will see')}
          lines={[t('landing.home.papers.identity', undefined, 'Identity checked'), t('landing.home.papers.income', undefined, 'Income checked')]}
          note={t('landing.home.papers.note', undefined, 'Never the document, never the amount.')}
        />
        <Column
          title={t('landing.home.lease.title', undefined, 'The official lease. We made nothing up.')}
          text={tenant
            ? <>{t('landing.home.lease.tenant.body', undefined, 'It is the standard French contract. You read it, you both sign online and each keep a copy.')} <strong className="font-semibold text-ink">{t('landing.home.lease.tenant.pay', undefined, 'Pay nothing before you have signed the lease.')}</strong></>
            : t('landing.home.lease.landlord.body', undefined, 'It is the standard French contract, filled in with your answers. You read it over, you both sign online and each keep a copy.')}
          panel={t('landing.home.lease.panel', undefined, 'Your lease')}
          lines={[t('landing.home.lease.landlordSigned', undefined, 'The landlord has signed'), t('landing.home.lease.tenantSigned', undefined, 'The tenant has signed')]}
          note={t('landing.home.lease.note', undefined, 'A copy for each of you, as a PDF.')}
        />
      </div>
    </section>
  );
}

function Column({ title, text, panel, lines, note }: { title: string; text: ReactNode; panel: string; lines: string[]; note: string }) {
  return (
    <div className="flex flex-col border-ink py-12 [&+&]:border-t lg:pb-24 lg:pr-12 lg:[&+&]:border-l lg:[&+&]:border-t-0 lg:[&+&]:pl-12 lg:[&+&]:pr-0">
      <h2 className={`${h2} text-[clamp(1.85rem,2.9vw,2.6rem)]`}>{title}</h2>
      <p className={`${body} mb-8 mt-4`}>{text}</p>
      <div className="mt-auto rounded-[20px] border border-gold-line bg-gold-wash px-6 py-6 text-[17px]">
        <p className="font-display text-[21px] text-ink">{panel}</p>
        <ul className="mt-3 space-y-3">
          {lines.map((line) => (
            <li key={line} className="flex items-center gap-3">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-gold-ink text-white"><Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" /></span>
              {line}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-base text-zinc-700">{note}</p>
      </div>
    </div>
  );
}

export function Price({ audience }: { audience: Audience }) {
  const { t } = useLanguage();
  const tenant = audience === 'tenant';
  return (
    <section className="bg-gold">
      <div className={`${wrap} grid items-center gap-9 py-16 sm:py-20 lg:grid-cols-[auto_1fr] lg:gap-[4.5rem]`}>
        <p className="font-display lining-nums whitespace-nowrap text-[clamp(6rem,16vw,13.5rem)] font-medium leading-[0.85] tracking-[-0.05em] text-ink" data-testid="home-price">
          {tenant ? t('landing.home.price.tenant.amount', undefined, '€99') : t('landing.home.price.landlord.amount', undefined, '€0')}
        </p>
        <div>
          <h2 className={`${h2} text-[clamp(2.1rem,3.7vw,3.3rem)]`}>
            {tenant
              ? t('landing.home.price.tenant.title', undefined, 'For one rental, from papers to inventory.')
              : t('landing.home.price.landlord.title', undefined, "For landlords, it's free.")}
          </h2>
          <p className="mt-4 max-w-[32em] text-xl leading-relaxed text-ink">
            {tenant
              ? t('landing.home.price.tenant.body', undefined, 'For checking your documents, keeping your file online, the lease and its signature, and the inventories. During the launch, you pay nothing.')
              : t('landing.home.price.landlord.body', undefined, 'Posting an ad, receiving applications, signing the lease, doing the inventory: you pay Roomivo nothing.')}
          </p>
        </div>
      </div>
    </section>
  );
}

/** What Roomivo does and does not do, and the steps to take when something goes wrong. */
export function Limits({ audience }: { audience: Audience }) {
  const { t } = useLanguage();
  const tenant = audience === 'tenant';
  const lists = [
    {
      title: t('landing.home.limits.do.title', undefined, "Roomivo's part"),
      items: [
        tenant ? t('landing.home.limits.do.ads', undefined, "Put landlords' ads online, with photos of the rooms.")
          : t('landing.home.limits.do.adsLandlord', undefined, "Put your ad online, with photos of the rooms."),
        tenant ? t('landing.home.limits.do.documents', undefined, 'Check the identity and income papers you send us.')
          : t('landing.home.limits.do.documentsLandlord', undefined, "Check the identity and income papers applicants send us."),
        t('landing.home.limits.do.lease', undefined, 'Prepare the official French lease, ready to sign online.'),
        t('landing.home.limits.do.reports', undefined, 'Read the reports you send. An ad can come down, an account can be suspended.'),
      ],
    },
    {
      title: t('landing.home.limits.dont.title', undefined, 'Your part'),
      items: [
        tenant ? t('landing.home.limits.dont.visit', undefined, "Ask your questions, then choose. We don't visit homes, and we don't choose for you.")
          : t('landing.home.limits.dont.visitLandlord', undefined, "Answer questions, then choose your tenant. We don't visit homes, and we don't choose for you."),
        t('landing.home.limits.dont.vouch', undefined, "Stay alert. We check papers, but we can't vouch for a person, a home or a payment."),
        tenant ? t('landing.home.limits.dont.money', undefined, "Pay the rent and deposit to the landlord. If someone asks you to send them to Roomivo, it isn't us.")
          : t('landing.home.limits.dont.moneyLandlord', undefined, "Receive the rent and deposit directly from your tenant. They don't go through Roomivo."),
        t('landing.home.limits.dont.sign', undefined, 'Read the lease, then sign it. It is a contract between the two of you.'),
      ],
    },
  ];
  const steps = [
    { title: t('landing.home.help.doubt.title', undefined, 'You have a doubt'), text: <>{t('landing.home.help.doubt.body', undefined, 'Stop any payment and report the ad from its page. For a message or a document, write to')} {mail}.</> },
    { title: t('landing.home.help.lost.title', undefined, "You are there and can't find the home"), text: <>{t('landing.home.help.lost.body', undefined, 'Pay nothing more, and write to us at')} {mail}.</> },
    { title: t('landing.home.help.scam.title', undefined, 'You have been scammed'), text: t('landing.home.help.scam.body', undefined, "Keep the messages and screenshots, call your bank and file a complaint: at a police station or gendarmerie, or online on THESEE, the French Interior Ministry's service. In danger, call 17 or 112.") },
    { title: t('landing.home.help.deposit.title', undefined, 'Your deposit has not come back'), text: t('landing.home.help.deposit.body', undefined, 'Once the keys are returned, the landlord has one month to give it back, or two if the move-out inventory shows damage. After that, send a registered letter, then go to the departmental conciliation commission, which is free. Your local ADIL explains your rights, also free.') },
  ];
  return (
    <section className={`${wrap} py-16 sm:py-28`}>
      <h2 className={`${h2} max-w-[13em] text-[clamp(2.2rem,4.6vw,4.2rem)]`}>{t('landing.home.limits.title', undefined, 'Our part, and yours.')}</h2>
      <p className={`${body} mt-4`}>{t('landing.home.limits.lead', undefined, 'Roomivo is a platform, not an agency. The home and the lease stay between tenant and landlord.')}</p>
      <div className="mt-12 grid gap-11 lg:grid-cols-2 lg:gap-20">
        {lists.map((list) => (
          <div key={list.title}>
            <h3 className="font-display text-[26px] font-medium">{list.title}</h3>
            <ul className="mt-4">
              {list.items.map((item) => <li key={item} className="border-t border-zinc-300 py-4 text-lg leading-normal">{item}</li>)}
            </ul>
          </div>
        ))}
      </div>
      <div className="mt-14 border-2 border-ink px-6 py-8 sm:px-10 sm:py-10">
        <h3 className="font-display text-[26px] font-medium">{t('landing.home.help.title', undefined, 'If something goes wrong')}</h3>
        <dl className="mt-6 grid gap-x-16 gap-y-8 lg:grid-cols-2">
          {steps.map((step) => (
            <div key={step.title}>
              <dt className="text-lg font-semibold">{step.title}</dt>
              <dd className={`${body} mt-1.5 break-words`}>{step.text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/** Why the site exists, without names, and the last two doors. */
export function About({ audience }: { audience: Audience }) {
  const { t } = useLanguage();
  return (
    <section id="about" className={wrap}>
      <div className="border-t border-ink py-16 sm:py-28">
        <h2 className={`${h2} text-[clamp(2.6rem,6.6vw,6rem)]`}>{t('landing.home.about.title', undefined, 'About us')}</h2>
        <div className="mt-7 grid gap-6 lg:grid-cols-[5fr_7fr] lg:gap-20">
          <p className="font-display text-[clamp(1.8rem,3vw,2.7rem)] leading-tight text-gold-ink">{t('landing.home.about.born', undefined, 'Roomivo was born in Nantes.')}</p>
          <div className={`${body} space-y-4`}>
            <p className="text-zinc-700">{t('landing.home.about.start', undefined, "Roomivo began with our own arrival in France: a home we could not find, a deposit that never came back, and nobody to tell us what to do next.")}</p>
            <p className="text-zinc-700">{t('landing.home.about.cases', undefined, "We did not stop at our own case. We looked at real situations, on both sides. A tenant far away has to choose a home from a screen. A landlord has to hand the keys to someone they have never met. Both are asking the same question: who am I dealing with?")}</p>
            <p className="text-zinc-700">{t('landing.home.about.build', undefined, "So we took a rental apart, step by step, and worked on each one with care. Photos taken room by room. Messages kept in one place. Identity and income checks. The official French lease, signed online. The inventories, when you move in and when you move out.")}</p>
            <p className="text-zinc-700">
              {audience === 'tenant'
                ? t('landing.home.about.purposeTenant', undefined, "We built Roomivo to make finding a home from abroad simpler, with scams in mind at every step. A landlord's identity is checked before their ad goes online. The rooms are photographed on the spot. You can report an ad from its page. And the advice never changes: pay nothing before you have signed the lease.")
                : t('landing.home.about.purposeLandlord', undefined, "Roomivo opens your home to people who are not in your town yet, including international and exchange students preparing their arrival. We built it to make letting your place simpler, with scams in mind at every step. Applicants can have their identity and income checked before they apply, and you see the result. The lease follows the official model and you both sign it online. Your messages, lease and inventories stay in one place.")}
            </p>
            <p className="text-zinc-700">{t('landing.home.about.publisher', undefined, "The site is in French and in English, and is published by Roomivo Technologies Private Limited. A question, an idea, something unclear? Write to us:")} {mail}.</p>
          </div>
        </div>
        <div className="mt-12 flex flex-col gap-3 sm:flex-row">
          <Link href="/search" className="rounded-full bg-ink px-7 py-4 text-center text-base font-semibold text-white hover:bg-zinc-800">{t('landing.home.final.tenant', undefined, 'Show me homes')}</Link>
          <Link href="/auth/register?role=landlord" className="rounded-full bg-gold-ink px-7 py-4 text-center text-base font-semibold text-white hover:bg-gold-text">{t('landing.home.final.landlord', undefined, 'List my place')}</Link>
        </div>
      </div>
    </section>
  );
}
