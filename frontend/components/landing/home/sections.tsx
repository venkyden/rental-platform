'use client';

import Link from 'next/link';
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

/** What Roomivo takes care of, and what stays with the reader. */
export function Limits({ audience }: { audience: Audience }) {
  const { t } = useLanguage();
  const tenant = audience === 'tenant';
  const lists = [
    {
      title: t('landing.home.limits.ours.title', undefined, "What we take care of"),
      items: [
        tenant
          ? t('landing.home.limits.ours.identityTenant', undefined, "The landlord's identity is checked before the ad goes online.")
          : t('landing.home.limits.ours.identityLandlord', undefined, "Your street address stays hidden until you accept an applicant or confirm a visit."),
        tenant
          ? t('landing.home.limits.ours.papersTenant', undefined, "Your identity and income papers are checked, then deleted. The landlord sees only the result.")
          : t('landing.home.limits.ours.papersLandlord', undefined, "Applicants can have their identity and income checked. You see the result."),
        t('landing.home.limits.ours.lease', undefined, "The lease follows the official French model. You both sign online and keep a copy."),
        tenant
          ? t('landing.home.limits.ours.reportTenant', undefined, "Something looks wrong? Report the ad from its page. We can take it down.")
          : t('landing.home.limits.ours.reportLandlord', undefined, "Something looks wrong? Write to us. We can suspend an account."),
      ],
    },
    {
      title: t('landing.home.limits.yours.title', undefined, "What stays in your hands"),
      items: [
        tenant
          ? t('landing.home.limits.yours.chooseTenant', undefined, "You choose your home. Ask all your questions first: nobody decides for you.")
          : t('landing.home.limits.yours.chooseLandlord', undefined, "You choose your tenant. We don't rank applicants, and nobody decides for you."),
        tenant
          ? t('landing.home.limits.yours.moneyTenant', undefined, "Your rent and deposit go straight to the landlord. Roomivo does not collect them.")
          : t('landing.home.limits.yours.moneyLandlord', undefined, "The rent and deposit come straight to you. Roomivo does not collect them."),
        t('landing.home.limits.yours.sign', undefined, "You sign when you are ready. The lease is between the two of you."),
      ],
    },
  ];
  return (
    <section className={`${wrap} py-16 sm:py-28`}>
      <h2 className={`${h2} max-w-[13em] text-[clamp(2.2rem,4.6vw,4.2rem)]`}>{t('landing.home.limits.title', undefined, "We check. You decide.")}</h2>
      <p className={`${body} mt-4`}>{t('landing.home.limits.lead', undefined, "From the first message to the signature, you know who does what.")}</p>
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
      <p className="mt-10 text-base leading-relaxed text-zinc-600">{t('landing.home.limits.note', undefined, "Nobody signs a lease on Roomivo without an identity check. We are a platform, not an agency: the check helps you decide, but it cannot guarantee everything.")}</p>
    </section>
  );
}

/** Why the site exists, without names, and the last two doors. */
export function About({ audience }: { audience: Audience }) {
  const { t } = useLanguage();
  return (
    <section id="about" className={wrap}>
      <div className="py-16 sm:py-28">
        <h2 className={`${h2} text-[clamp(2.6rem,6.6vw,6rem)]`}>{t('landing.home.about.title', undefined, 'About us')}</h2>
        <div className="mt-7 grid gap-6 lg:grid-cols-[5fr_7fr] lg:gap-20">
          <p className="font-display text-[clamp(1.8rem,3vw,2.7rem)] leading-tight text-gold-ink">{t('landing.home.about.born', undefined, 'Roomivo was born in Nantes.')}</p>
          <div className={`${body} space-y-4`}>
            <p className="text-zinc-700">{t('landing.home.about.cases', undefined, "We did not stop at our own case. We looked at real situations, on both sides. A tenant far away has to choose a home from a screen. A landlord has to hand the keys to someone they have never met. Both are asking the same question: who am I dealing with?")}</p>
            <p className="text-zinc-700">{t('landing.home.about.build', undefined, "So we took a rental apart, step by step, and worked on each one with care. Photos taken room by room. Messages kept in one place. Identity and income checks. The official French lease, signed online. The inventories, when you move in and when you move out.")}</p>
            <p className="text-zinc-700">
              {audience === 'tenant'
                ? t('landing.home.about.purposeTenant', undefined, "We built Roomivo to make finding a home from abroad simpler, with scams in mind at every step. A landlord's identity is checked before their ad goes online. The rooms are photographed on the spot. You can report an ad from its page. And the advice never changes: pay nothing before you have signed the lease.")
                : t('landing.home.about.purposeLandlord', undefined, "Roomivo opens your home to people who are not in your town yet, including international and exchange students preparing their arrival. We built it to make letting your place simpler, with scams in mind at every step. Applicants can have their identity and income checked before they apply, and you see the result. The lease follows the official model and you both sign it online. Your messages, lease and inventories stay in one place.")}
            </p>
            <p className="text-zinc-700">{t('landing.home.about.publisher', undefined, "The site is in French and in English, and is published by Roomivo Technologies Private Limited. A question, an idea, something unclear? Write to us:")} {mail}</p>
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

/** The steps to take when something goes wrong, different for each side. */
export function Help({ audience }: { audience: Audience }) {
  const { t } = useLanguage();
  const steps = audience === 'tenant' ? [
    { title: t('landing.home.help.doubt.title', undefined, 'You have a doubt'), text: <>{t('landing.home.help.doubt.body', undefined, 'Stop any payment and report the ad from its page. For a message or a document, write to')} {mail}</> },
    { title: t('landing.home.help.lost.title', undefined, "You are there and can't find the home"), text: <>{t('landing.home.help.lost.body', undefined, 'Pay nothing more, and write to us at')} {mail}</> },
    { title: t('landing.home.help.scam.title', undefined, 'You have been scammed'), text: t('landing.home.help.scam.body', undefined, "Keep the messages and screenshots, call your bank and file a complaint: at a police station or gendarmerie, or online on THESEE, the French Interior Ministry's service. In danger, call 17 or 112.") },
    { title: t('landing.home.help.deposit.title', undefined, 'Your deposit has not come back'), text: t('landing.home.help.deposit.body', undefined, 'Once the keys are returned, the landlord has one month to give it back, or two if the move-out inventory shows damage. After that, send a registered letter, then go to the departmental conciliation commission, which is free. Your local ADIL explains your rights, also free.') },
  ] : [
    { title: t('landing.home.help.applicant.title', undefined, 'You have a doubt about an applicant'), text: <>{t('landing.home.help.applicant.body', undefined, 'Accept nobody until you are sure. If a message or a document looks wrong, write to')} {mail}</> },
    { title: t('landing.home.help.rent.title', undefined, 'The rent has not come in'), text: t('landing.home.help.rent.body', undefined, 'Write to your tenant first. If there is a guarantor or Visale, tell them quickly: there are deadlines. Your local ADIL explains the next steps, free of charge.') },
    { title: t('landing.home.help.damage.title', undefined, 'There is damage when they leave'), text: t('landing.home.help.damage.body', undefined, 'Compare the two inventories and keep the quotes or invoices: they justify what you hold back from the deposit. You then have two months to return the rest. Normal wear and tear is not the tenant\'s to pay.') },
    { title: t('landing.home.help.dispute.title', undefined, "You can't agree with your tenant"), text: t('landing.home.help.dispute.body', undefined, 'For the deposit, the inventory, the charges or repairs, send a registered letter, then go to the departmental conciliation commission, which is free.') },
  ];
  return (
    <section className={`${wrap} pb-16 sm:pb-28`}>
      <div className="border-2 border-ink px-6 py-8 sm:px-10 sm:py-10">
        <h2 className={`${h2} text-[clamp(1.8rem,3vw,2.7rem)]`}>{t('landing.home.help.title', undefined, 'If something goes wrong')}</h2>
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
