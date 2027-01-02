import { Metadata } from 'next';
import { BRAND, SITE_URL } from '@/lib/constants';
import LandingPage from '@/components/landing/LandingPage';

const title = `Propriétaires : proposez votre logement | ${BRAND.name}`;
const description = 'Photographiez chaque pièce, filmez une visite avec votre téléphone et recevez des candidatures. Gratuit pour les propriétaires.';

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: '/proprietaires' },
  openGraph: { title, description, type: 'website', url: `${SITE_URL}/proprietaires`, siteName: BRAND.name },
  twitter: { card: 'summary_large_image', title, description },
};

export default function LandlordHomePage() {
  return <LandingPage audience="landlord" />;
}
