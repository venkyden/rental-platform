import { Metadata } from 'next';
import { BRAND, SITE_URL } from '@/lib/constants';
import LandingPage from '@/components/landing/LandingPage';

export const metadata: Metadata = {
  title: `${BRAND.title}`,
  description: BRAND.description,
  keywords: ['rentals', 'france', 'apartments', 'roomivo', 'landlord', 'tenant', 'verified rentals'],
  alternates: { canonical: '/' },
  openGraph: {
    title: BRAND.title,
    description: BRAND.description,
    type: 'website',
    url: SITE_URL,
    siteName: BRAND.name,
    // OG/Twitter images are supplied automatically by app/opengraph-image.tsx
    // (next/og generated). No hand-maintained /og-image.png asset needed.
  },
  twitter: {
    card: 'summary_large_image',
    title: BRAND.title,
    description: BRAND.description,
  }
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: BRAND.name,
  url: SITE_URL,
  logo: `${SITE_URL}/icons/icon-512.png`,
  description: BRAND.description,
  sameAs: [
    'https://twitter.com/roomivo',
    'https://linkedin.com/company/roomivo'
  ]
};

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <LandingPage audience="tenant" />
    </>
  );
}
