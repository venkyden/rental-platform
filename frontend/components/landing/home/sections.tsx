'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { useLanguage } from '@/lib/LanguageContext';
import type { Audience } from './HomeExperience';

/* The home page below the hero. Copy rules: docs/features/landing/DOSSIER.md. */

export const wrap = 'mx-auto max-w-6xl px-5 sm:px-10 xl:px-0';
const h2 = 'font-display font-medium leading-[1.1] tracking-[-0.022em]';
const size = 'text-[clamp(1.9rem,4vw,3rem)]';
const mail = <a href="mailto:contact@roomivo.eu" className="font-semibold text-ink underline underline-offset-4">contact@roomivo.eu</a>;

/** The first thing each side asks, answered straight after the hero. */
export function Answer({ audience, onStop }: { audience: Audience; onStop: (stop: number) => void }) {
  const { t } = useLanguage();
  const tenant = audience === 'tenant';
  const link = 'font-bold text-gold-text underline underline-offset-4 hover:text-ink';
  return (
    <section className={`${wrap} pt-6 lg:pt-11`}>
      <div className="grid items-center gap-x-7 gap-y-2.5 rounded-3xl border border-gold-line bg-gold-wash p-6 lg:grid-cols-[auto_1fr_auto] lg:px-8 lg:py-7">
        <h2 className={`${h2} text-[1.7rem]`}>
          {tenant ? t('landing.home.answer.tenant.title', undefined, 'No guarantor in France?') : t('landing.home.answer.landlord.title', undefined, 'Who will write to you?')}
        </h2>
        <p className="text-ink">
          {tenant
            ? t('landing.home.answer.tenant.body', undefined, 'Visale is a free guarantee from Action Logement: visale.fr tells you whether you qualify. We can check your certificate, and the landlord sees the result.')
            : t('landing.home.answer.landlord.body', undefined, 'People who are not in your town yet can find your home, including international and exchange students getting ready to come.')}
        </p>
        {tenant
          ? <a href="https://www.visale.fr" className={link}>{t('landing.home.answer.tenant.link', undefined, 'Go to visale.fr')}</a>
          : <a href="#stop-3" onClick={() => onStop(2)} className={link}>{t('landing.home.answer.landlord.link', undefined, 'See an application')}</a>}
      </div>
    </section>
  );
}

export function Price({ audience }: { audience: Audience }) {
  const { t } = useLanguage();
  const tenant = audience === 'tenant';
  return (
    <section className="bg-gold">
      <div className={`${wrap} grid items-center gap-5 py-12 sm:py-[4.5rem] lg:grid-cols-[auto_1fr] lg:gap-14`}>
        <p className="font-display lining-nums whitespace-nowrap text-[clamp(5rem,13vw,9.5rem)] font-medium leading-[0.9] tracking-[-0.05em] text-ink" data-testid="home-price">
          {tenant ? t('landing.home.price.tenant.amount', undefined, '€99') : t('landing.home.price.landlord.amount', undefined, '€0')}
        </p>
        <div>
          <h2 className={`${h2} text-[clamp(1.7rem,3vw,2.2rem)]`}>
            {tenant
              ? t('landing.home.price.tenant.title', undefined, 'For one rental, from papers to inventory.')
              : t('landing.home.price.landlord.title', undefined, "For landlords, it's free.")}
          </h2>
          <p className="mt-3 max-w-[36em] text-lg leading-relaxed text-ink">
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
      items: tenant ? [
        [t('landing.home.limits.leads.identity', undefined, 'Identity first'), t('landing.home.limits.ours.identityTenant', undefined, "The landlord's identity is checked before the ad goes online.")],
        [t('landing.home.limits.leads.papersTenant', undefined, 'Papers seen, not kept'), t('landing.home.limits.ours.papersTenant', undefined, "Your identity and income papers are checked, then deleted. The landlord sees only the result.")],
        [t('landing.home.limits.leads.doubt', undefined, 'In doubt?'), t('landing.home.limits.ours.reportTenant', undefined, "Report the ad from its page. We can take it down.")],
      ] : [
        [t('landing.home.limits.leads.address', undefined, 'A discreet address'), t('landing.home.limits.ours.identityLandlord', undefined, "Your street address stays hidden until you accept an applicant or confirm a visit.")],
        [t('landing.home.limits.leads.papersLandlord', undefined, 'Results, not paperwork'), t('landing.home.limits.ours.papersLandlord', undefined, "Applicants can have their identity and income checked. You see the result.")],
        [t('landing.home.limits.leads.doubt', undefined, 'In doubt?'), t('landing.home.limits.ours.reportLandlord', undefined, "Write to us. We can suspend an account.")],
      ],
    },
    {
      title: t('landing.home.limits.yours.title', undefined, "What stays in your hands"),
      items: [
        [t('landing.home.limits.leads.choice', undefined, 'The choice'), tenant
          ? t('landing.home.limits.yours.chooseTenant', undefined, "You choose your home. Ask all your questions first: nobody decides for you.")
          : t('landing.home.limits.yours.chooseLandlord', undefined, "You choose your tenant. We don't rank applicants, and nobody decides for you.")],
        [t('landing.home.limits.leads.money', undefined, 'The money'), tenant
          ? t('landing.home.limits.yours.moneyTenant', undefined, "Your rent and deposit go straight to the landlord. Roomivo does not collect them.")
          : t('landing.home.limits.yours.moneyLandlord', undefined, "The rent and deposit come straight to you. Roomivo does not collect them.")],
        [t('landing.home.limits.leads.signature', undefined, 'The signature'), t('landing.home.limits.yours.sign', undefined, "You sign when you are ready. The lease is between the two of you.")],
      ],
    },
  ];
  return (
    <section className={`${wrap} py-12 sm:py-[4.5rem]`}>
      <h2 className={`${h2} ${size}`}>{t('landing.home.limits.title', undefined, "We check. You decide.")}</h2>
      <div className="mt-7 grid gap-4 lg:grid-cols-2 lg:gap-6">
        {lists.map((list, i) => (
          <div key={list.title} className={`rounded-3xl border border-gold-line p-7 ${i === 0 ? 'bg-gold-wash' : ''}`}>
            <h3 className="font-display text-2xl font-medium">{list.title}</h3>
            <ul className="mt-5 space-y-5">
              {list.items.map(([lead, text]) => (
                <li key={lead} className="grid grid-cols-[28px_1fr] gap-x-3">
                  <span aria-hidden="true" className={`mt-0.5 grid h-7 w-7 place-items-center rounded-full ${i === 0 ? 'bg-gold text-ink' : 'border-2 border-gold text-gold-text'}`}><Check className="h-3.5 w-3.5" strokeWidth={3.5} /></span>
                  <div>
                    <p className="text-lg font-bold leading-snug text-ink">{lead}</p>
                    <p className="mt-0.5 leading-relaxed text-zinc-700">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="mt-5 text-[15px] leading-relaxed text-zinc-600">{t('landing.home.limits.note', undefined, "Nobody signs a lease on Roomivo without an identity check. We are a platform, not an agency: the check helps you decide, but it cannot guarantee everything.")}</p>
    </section>
  );
}

/** What happened to the founders. Only facts they told; the platform is not named. */
export function Story({ audience }: { audience: Audience }) {
  const { t } = useLanguage();
  return (
    <section id="about" className="bg-ink text-white">
      <div className={`${wrap} grid gap-5 py-12 sm:py-[4.5rem] lg:grid-cols-[1fr_1.2fr] lg:gap-14`}>
        <h2 className={`${h2} ${size} text-gold-bright`}>
          {t('landing.home.story.title', undefined, 'We arrived. The home was nowhere to be found.')}
        </h2>
        <div className="max-w-[38rem] space-y-4 text-[17px] leading-relaxed">
          <p className="font-display text-[1.35rem] italic text-gold-bright">{t('landing.home.story.born', undefined, 'Roomivo was born in Nantes.')}</p>
          <p className="text-zinc-200">{t('landing.home.story.arrival', undefined, 'When we landed in France, we went to the address we had been given. We could not find the home. We could not reach the landlord, or the platform. We were stranded.')}</p>
          {audience === 'tenant' && <p className="text-zinc-200">{t('landing.home.story.deposit', undefined, 'A deposit never came back either. We did not know the law, and nobody told us about it. We had no idea who to turn to, or what to do next.')}</p>}
          <p className="text-zinc-200">
            {audience === 'tenant'
              ? t('landing.home.story.tenant', undefined, 'That is why Roomivo exists.')
              : t('landing.home.story.landlord', undefined, 'You can be reached, and your home is real. Roomivo exists so that people can see it.')}
          </p>
        </div>
      </div>
    </section>
  );
}

/** Two everyday questions, then what to do when something goes wrong. Different for each side. */
export function Questions({ audience }: { audience: Audience }) {
  const { t } = useLanguage();
  const questions: { title: string; text: ReactNode }[] = audience === 'tenant' ? [
    { title: t('landing.home.help.pay.title', undefined, 'Do I pay anything before I sign?'), text: t('landing.home.help.pay.body', undefined, 'No. Pay nothing before you have signed the lease. The rent and deposit then go straight to the landlord: Roomivo does not collect them.') },
    { title: t('landing.home.help.papers.title', undefined, 'Who sees my papers?'), text: t('landing.home.limits.ours.papersTenant') },
    { title: t('landing.home.help.doubt.title', undefined, "Something looks wrong. What should I do?"), text: <>{t('landing.home.help.doubt.body', undefined, 'Stop any payment and report the ad from its page. For a message or a document, write to')} {mail}</> },
    { title: t('landing.home.help.lost.title', undefined, "What if I arrive and can't find the home?"), text: <>{t('landing.home.help.lost.body', undefined, 'Pay nothing more, and write to us at')} {mail}</> },
    { title: t('landing.home.help.scam.title', undefined, "What should I do if I've been scammed?"), text: t('landing.home.help.scam.body', undefined, "Keep the messages and screenshots, call your bank and file a complaint: at a police station or gendarmerie, or online on THESEE, the French Interior Ministry's service. In danger, call 17 or 112.") },
    { title: t('landing.home.help.deposit.title', undefined, "When do I get my deposit back?"), text: t('landing.home.help.deposit.body', undefined, 'Once the keys are returned, the landlord has one month to give it back, or two if the move-out inventory shows damage. After that, send a registered letter, then go to the departmental conciliation commission, which is free. Your local ADIL explains your rights, also free.') },
  ] : [
    { title: t('landing.home.help.agency.title', undefined, 'Is Roomivo an agency?'), text: t('landing.home.help.agency.body', undefined, "No. We are a platform: you publish, you choose your tenant and you sign with them. We don't rank applicants.") },
    { title: t('landing.home.help.address.title', undefined, 'Can people see my address?'), text: t('landing.home.limits.ours.identityLandlord') },
    { title: t('landing.home.help.applicant.title', undefined, "What if I have a doubt about an applicant?"), text: <>{t('landing.home.help.applicant.body', undefined, 'Accept nobody until you are sure. If a message or a document looks wrong, write to')} {mail}</> },
    { title: t('landing.home.help.rent.title', undefined, "What if the rent doesn't come in?"), text: t('landing.home.help.rent.body', undefined, 'Write to your tenant first. If there is a guarantor or Visale, tell them quickly: there are deadlines. Your local ADIL explains the next steps, free of charge.') },
    { title: t('landing.home.help.damage.title', undefined, "What if there is damage when they leave?"), text: t('landing.home.help.damage.body', undefined, 'Compare the two inventories and keep the quotes or invoices: they justify what you hold back from the deposit. You then have two months to return the rest. Normal wear and tear is not the tenant\'s to pay.') },
    { title: t('landing.home.help.dispute.title', undefined, "What if my tenant and I can't agree?"), text: t('landing.home.help.dispute.body', undefined, 'For the deposit, the inventory, the charges or repairs, send a registered letter, then go to the departmental conciliation commission, which is free.') },
  ];
  return (
    <section className={`${wrap} py-12 sm:py-[4.5rem]`}>
      <h2 className={`${h2} ${size}`}>{t('landing.home.help.title', undefined, 'Your questions')}</h2>
      <div className="mt-4 max-w-[800px]">
        {questions.map((q) => (
          <details key={q.title} className="group border-b border-gold-line">
            <summary className="font-display relative cursor-pointer list-none py-[18px] pr-10 text-xl font-medium leading-snug [&::-webkit-details-marker]:hidden">
              {q.title}
              <span aria-hidden="true" className="absolute right-2 top-3.5 font-sans text-2xl leading-snug text-gold-text"><span className="group-open:hidden">+</span><span className="hidden group-open:inline">–</span></span>
            </summary>
            <p className="break-words pb-5 pr-10 leading-relaxed text-zinc-700">{q.text}</p>
          </details>
        ))}
        <Link href="/support" className="mt-6 inline-block font-bold text-gold-text underline underline-offset-4 hover:text-ink">{t('landing.home.help.more', undefined, 'See all the help pages')}</Link>
      </div>
    </section>
  );
}

/** The last call, for the side being read. */
export function Closing({ audience }: { audience: Audience }) {
  const { t } = useLanguage();
  const tenant = audience === 'tenant';
  return (
    <section data-testid="home-closing" className="bg-gold">
      <div className={`${wrap} py-12 text-center sm:py-[4.5rem]`}>
        <h2 className={`${h2} text-[clamp(2.3rem,6vw,4.6rem)]`}>
          {tenant ? t('landing.home.closing.tenant', undefined, 'Which city first?') : t('landing.home.closing.landlord', undefined, 'Someone is already packing.')}
        </h2>
        <Link href={tenant ? '/search' : '/auth/register?role=landlord'} className="mt-7 inline-block rounded-full bg-ink px-8 py-4 font-semibold text-white hover:bg-zinc-800">
          {tenant ? t('landing.home.hero.search.button', undefined, 'Show me homes') : t('landing.home.hero.landlord.button', undefined, 'List my place for free')}
        </Link>
      </div>
    </section>
  );
}

/** The last block: the same page, seen from the other side. */
export function OtherDoor({ audience, onEnter }: { audience: Audience; onEnter: (a: Audience) => void }) {
  const { t } = useLanguage();
  const tenant = audience === 'tenant';
  return (
    <section data-testid="home-other-door" className="border-t border-gold-line bg-gold-wash">
      <div className={`${wrap} items-center justify-between gap-8 py-11 lg:flex`}>
        <div>
          <h2 className={`${h2} text-[2rem]`}>
            {tenant ? t('landing.home.other.landlord', undefined, 'Have a place to let?') : t('landing.home.other.tenant', undefined, 'Looking for a home?')}
          </h2>
          <p className="mt-2 text-ink">{tenant ? t('landing.home.price.landlord.body') : t('landing.home.hero.tenant.sub')}</p>
        </div>
        <button type="button" onClick={() => onEnter(tenant ? 'landlord' : 'tenant')} className="mt-5 w-full flex-none rounded-full bg-gold-ink px-7 py-4 font-semibold text-white hover:bg-gold-text lg:mt-0 lg:w-auto">
          {tenant ? t('landing.home.switch.landlord', undefined, 'Letting a place') : t('landing.home.switch.tenant', undefined, 'Moving to France')}
        </button>
      </div>
    </section>
  );
}
