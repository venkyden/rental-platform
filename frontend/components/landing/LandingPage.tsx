import Navbar from '@/components/Navbar';
import HomeExperience, { type Audience } from '@/components/landing/home/HomeExperience';
import EndorsementStrip from '@/components/landing/EndorsementStrip';
import FeaturedListings from '@/components/landing/FeaturedListings';
import LandingFooter from '@/components/landing/LandingFooter';

/** The home page: "/" for tenants, "/proprietaires" for landlords. */
export default function LandingPage({ audience }: { audience: Audience }) {
  return (
    <div className="min-h-screen relative overflow-hidden bg-[#fffdf7]">
      {/* ─── Navbar ─── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        <Navbar />
      </div>

      <main>
        {/* ─── Hero, the thread and the final call ─── */}
        <HomeExperience audience={audience} />

        {/* ─── Real listings only: renders nothing below three ─── */}
        {audience === 'tenant' && <FeaturedListings />}

        {/* ─── Institutional Endorsement ─── */}
        <EndorsementStrip />
      </main>

      {/* ─── Footer ─── */}
      <LandingFooter />
    </div>
  );
}
