import { ChevronRight, Menu, Moon, Sun, X } from 'lucide-react';
import { useState } from 'react';
import { FaqSection } from '../landing/components/FaqSection';
import {
  FamilyClusterCard,
  HeroPhonePreview,
  PharmacyBidPhonePreview,
  QuickCarePhonePreview,
  TrendsPhonePreview,
} from '../landing/components/PhoneShowcase';
import { StoreBadge, StoreDownloadModal, type StorePlatform } from '../landing/components/StoreBadges';
import { TeamNoteSection } from '../landing/components/TeamNoteSection';
import { PASTEL_BG, TRUST_PILLARS } from '../landing/data';
import { useTheme } from '../lib/theme';

export function HomePage() {
  const { theme, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalPlatform, setModalPlatform] = useState<StorePlatform>('ios');
  const [faqFocusId, setFaqFocusId] = useState<string>('getting-started');

  const openStoreModal = (platform: StorePlatform) => {
    setModalPlatform(platform);
    setModalOpen(true);
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-hh-paper text-hh-ink">
      {/* Quiet Header */}
      <header className="sticky top-0 z-30 border-b border-hh-line/70 bg-hh-paper/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1260px] items-center justify-between gap-4 px-5 sm:px-8 lg:px-10">
          <a href="#" className="flex items-center gap-2.5 shrink-0">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-hh-line bg-white p-1 shadow-2xs">
              <img src="/logo-mark.svg" alt="Happy Health 24" className="h-full w-full" />
            </span>
            <span className="font-display text-[16px] font-bold tracking-tight text-hh-ink">
              Happy Health 24
            </span>
          </a>

          <nav className="hidden items-center gap-7 text-[13.5px] font-medium text-hh-sub md:flex" aria-label="Primary">
            <a href="#features" className="transition-colors hover:text-hh-ink">
              Features
            </a>
            <a href="#family-care" className="transition-colors hover:text-hh-ink">
              Family Care
            </a>
            <a href="#pharmacy-bids" className="transition-colors hover:text-hh-ink">
              Pharmacy Bids
            </a>
            <a href="#team-note" className="transition-colors hover:text-hh-ink">
              Our Story
            </a>
            <a href="#faq" className="transition-colors hover:text-hh-ink">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-hh-line bg-hh-surface text-hh-sub transition-colors hover:text-hh-ink cursor-pointer"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <div className="hidden sm:flex items-center gap-1.5">
              <StoreBadge platform="ios" size="sm" onClick={openStoreModal} />
              <StoreBadge platform="android" size="sm" onClick={openStoreModal} />
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(v => !v)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-hh-line bg-hh-surface text-hh-ink md:hidden cursor-pointer"
              aria-label="Toggle menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-hh-line bg-hh-surface px-5 py-4 md:hidden">
            <div className="flex flex-col gap-3 text-sm font-medium text-hh-ink">
              <a href="#features" onClick={() => setMobileMenuOpen(false)}>
                Features
              </a>
              <a href="#family-care" onClick={() => setMobileMenuOpen(false)}>
                Family Care
              </a>
              <a href="#pharmacy-bids" onClick={() => setMobileMenuOpen(false)}>
                Pharmacy Bids
              </a>
              <a href="#team-note" onClick={() => setMobileMenuOpen(false)}>
                Our Story
              </a>
              <a href="#faq" onClick={() => setMobileMenuOpen(false)}>
                FAQ
              </a>
              <div className="flex flex-wrap gap-2 pt-2">
                <StoreBadge platform="ios" size="sm" onClick={openStoreModal} />
                <StoreBadge platform="android" size="sm" onClick={openStoreModal} />
              </div>
            </div>
          </div>
        )}
      </header>

      <main>
        {/* 1. Hero Section — Fits cleanly on a single laptop screen */}
        <section className="flex items-center overflow-hidden py-7 sm:py-9 lg:min-h-[min(calc(100svh-56px),700px)] lg:py-4">
          <div className="mx-auto grid w-full max-w-[1260px] grid-cols-1 items-center gap-8 px-5 sm:px-8 lg:grid-cols-12 lg:gap-10 lg:px-10">
            <div className="min-w-0 lg:col-span-6 space-y-4">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-hh-tint-line bg-hh-tint/60 px-3 py-1 text-[12px] font-medium text-hh-link">
                Available on iOS &amp; Android
              </span>

              <h1 className="font-display text-[2.2rem] leading-[1.06] font-extrabold tracking-[-0.035em] text-hh-ink sm:text-[2.85rem] xl:text-[3.35rem]">
                Your family’s care,{' '}
                <span className="block text-hh-primary">all in one place.</span>
              </h1>

              <p className="max-w-[490px] text-[15px] leading-[1.6] text-hh-sub sm:text-[16px]">
                Book verified doctors, compare local pharmacy quotes, schedule home lab
                collections, and dispatch ambulances—built for patients, partners, and riders
                across India.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <StoreBadge platform="ios" onClick={openStoreModal} />
                <StoreBadge platform="android" onClick={openStoreModal} />
              </div>

              <div className="space-y-1.5 pt-1">
                <p className="text-[12px] text-hh-sub">
                  Free for patients and families · 22 Indian languages
                </p>
                <a
                  href="#family-care"
                  className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-hh-ink transition-colors hover:text-hh-link"
                >
                  <span>Caring for parents in India? See how Family Cluster works</span>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <HeroPhonePreview />
            </div>
          </div>
        </section>

        {/* Hairline Divider */}
        <div className="mx-auto max-w-[1260px] px-5 sm:px-8 lg:px-10">
          <div className="border-t border-hh-line/80" />
        </div>

        {/* 2. Family & NRI Cluster Split */}
        <section id="family-care" className="scroll-mt-16 py-16 sm:py-20">
          <div className="mx-auto grid max-w-[1260px] grid-cols-1 items-center gap-10 px-5 sm:px-8 lg:grid-cols-12 lg:gap-12 lg:px-10">
            <div className="lg:col-span-5 space-y-4">
              <h2 className="font-display text-[1.9rem] leading-[1.1] font-bold tracking-[-0.03em] text-hh-ink sm:text-[2.35rem]">
                Care for parents.{' '}
                <span className="block text-hh-primary">Keep everyone in the loop.</span>
              </h2>
              <p className="max-w-[440px] text-[15px] leading-[1.65] text-hh-sub">
                When a blood sample is collected in Vadodara while you are at work—or abroad—your
                Family Cluster sees every visit, prescription quote, and report update in real
                time.
              </p>
              <a
                href="#faq"
                onClick={() => setFaqFocusId('family-nri')}
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-hh-ink transition-colors hover:text-hh-link"
              >
                <span>See how Family Cluster works</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </a>
            </div>

            <div className="lg:col-span-7">
              <FamilyClusterCard />
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-[1260px] px-5 sm:px-8 lg:px-10">
          <div className="border-t border-hh-line/80" />
        </div>

        {/* 3. Health Locker & Care Patterns (Phone Left, Text Right) */}
        <section id="features" className="scroll-mt-16 overflow-hidden py-16 sm:py-20">
          <div className="mx-auto grid max-w-[1260px] grid-cols-1 items-center gap-10 px-5 sm:px-8 lg:grid-cols-12 lg:gap-12 lg:px-10">
            <div className="order-2 lg:order-1 lg:col-span-6">
              <TrendsPhonePreview />
            </div>

            <div className="order-1 lg:order-2 lg:col-span-6 lg:pl-6 space-y-4">
              <h2 className="font-display text-[1.9rem] leading-[1.1] font-bold tracking-[-0.03em] text-hh-ink sm:text-[2.35rem]">
                When visits stack up,{' '}
                <span className="block text-hh-primary">your records don’t blur.</span>
              </h2>
              <p className="max-w-[460px] text-[15px] leading-[1.65] text-hh-sub">
                Keep prescriptions, diagnostic PDFs, and child immunization schedules inside your
                PIN-protected Health Locker. Share time-limited access with any specialist before
                a consultation begins.
              </p>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-[1260px] px-5 sm:px-8 lg:px-10">
          <div className="border-t border-hh-line/80" />
        </div>

        {/* 4. Interactive Quick Care (Text Left, Interactive Phone Right) */}
        <section id="quick-care" className="scroll-mt-16 overflow-hidden py-16 sm:py-20">
          <div className="mx-auto grid max-w-[1260px] grid-cols-1 items-center gap-10 px-5 sm:px-8 lg:grid-cols-12 lg:gap-12 lg:px-10">
            <div className="lg:col-span-6 space-y-4">
              <h2 className="font-display text-[1.9rem] leading-[1.1] font-bold tracking-[-0.03em] text-hh-ink sm:text-[2.35rem]">
                Fast booking.{' '}
                <span className="block text-hh-primary">Even when it’s urgent.</span>
              </h2>
              <p className="max-w-[470px] text-[15px] leading-[1.65] text-hh-sub">
                Every action is laid out clearly for high-stress moments—start a video call, upload
                a prescription photo for Help Me Book, dispatch a private ambulance, or trigger a
                double-tap Family SOS.
              </p>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => openStoreModal('ios')}
                  className="inline-flex items-center gap-1 text-[13px] font-semibold text-hh-ink transition-colors hover:text-hh-link cursor-pointer"
                >
                  <span>Download for iOS &amp; Android</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
                <a
                  href="#faq"
                  onClick={() => setFaqFocusId('ambulance-108')}
                  className="inline-flex items-center gap-1 text-[13px] font-semibold text-hh-ink transition-colors hover:text-hh-link"
                >
                  <span>108/112 &amp; dispatch guide</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <QuickCarePhonePreview />
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-[1260px] px-5 sm:px-8 lg:px-10">
          <div className="border-t border-hh-line/80" />
        </div>

        {/* 5. Pharmacy Bidding & 4-Digit OTP Handshake */}
        <section id="pharmacy-bids" className="scroll-mt-16 overflow-hidden py-16 sm:py-20">
          <div className="mx-auto grid max-w-[1260px] grid-cols-1 items-center gap-10 px-5 sm:px-8 lg:grid-cols-12 lg:gap-12 lg:px-10">
            <div className="order-2 lg:order-1 lg:col-span-6">
              <PharmacyBidPhonePreview />
            </div>

            <div className="order-1 lg:order-2 lg:col-span-6 lg:pl-6 space-y-5">
              <h2 className="font-display text-[1.9rem] leading-[1.1] font-bold tracking-[-0.03em] text-hh-ink sm:text-[2.35rem]">
                Local chemists bid.{' '}
                <span className="block text-hh-primary">You verify the door.</span>
              </h2>
              <p className="max-w-[470px] text-[15px] leading-[1.65] text-hh-sub">
                Instead of guessing prices, send one prescription to nearby licensed pharmacies.
                Compare quotes and generic alternatives before paying, then verify handover with an
                in-app 4-digit OTP.
              </p>

              <ol className="space-y-3 pt-1">
                {[
                  'Upload your prescription once to nearby verified stores',
                  'Compare real quotes, delivery times, and generic salts',
                  'Confirm doorstep delivery or home visit with a 4-digit code',
                ].map((step, i) => (
                  <li key={step} className="flex items-center gap-3 text-[13.5px] font-medium text-hh-ink">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-hh-primary text-[11px] font-bold text-white">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>

              <a
                href="#faq"
                onClick={() => setFaqFocusId('safety-privacy')}
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-hh-ink transition-colors hover:text-hh-link"
              >
                <span>How OTP handshakes protect patients &amp; payouts</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-[1260px] px-5 sm:px-8 lg:px-10">
          <div className="border-t border-hh-line/80" />
        </div>

        {/* 6. "What matters when you actually use it" 2x2 Grid */}
        <section className="py-16 sm:py-20">
          <div className="mx-auto max-w-[1260px] px-5 sm:px-8 lg:px-10">
            <h2 className="font-display max-w-[420px] text-[1.9rem] leading-[1.12] font-bold tracking-[-0.03em] text-hh-ink sm:text-[2.25rem]">
              What matters when you actually use it
            </h2>

            <div className="mt-10 grid grid-cols-1 gap-x-12 gap-y-8 sm:grid-cols-2">
              {TRUST_PILLARS.map(item => (
                <div key={item.title} className="border-t border-hh-line pt-6">
                  <div className="flex items-start gap-4">
                    <div
                      className={[
                        'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-hh-line/80 p-1.5',
                        PASTEL_BG[item.tone],
                      ].join(' ')}
                    >
                      <img src={item.icon} alt="" className="h-full w-full object-contain" />
                    </div>
                    <div>
                      <h3 className="font-display text-[15px] font-bold text-hh-ink">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-[13.5px] leading-relaxed text-hh-sub">
                        {item.description}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 7. Soft Atmospheric Band — A Note from the Team */}
        <TeamNoteSection />

        {/* 8. Simple Compact FAQ */}
        <FaqSection focusId={faqFocusId} />

        <div className="mx-auto max-w-[1260px] px-5 sm:px-8 lg:px-10">
          <div className="border-t border-hh-line/80" />
        </div>

        {/* 9. Bottom Download CTA Band */}
        <section id="download" className="relative overflow-hidden py-20 sm:py-24">
          <div
            className="pointer-events-none absolute -bottom-16 -left-16 h-64 w-64 rounded-full bg-hh-tint/80 dark:bg-hh-tint/25"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -right-12 -bottom-12 h-60 w-60 rounded-full bg-hh-pastel-peach/90 dark:bg-hh-accent-tint/25"
            aria-hidden="true"
          />

          <div className="relative mx-auto max-w-[760px] px-5 text-center sm:px-8">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-hh-line bg-white p-2 shadow-sm">
              <img src="/logo-mark.svg" alt="Happy Health 24" className="h-full w-full" />
            </div>

            <h2 className="mt-6 font-display text-[2rem] leading-[1.1] font-extrabold tracking-[-0.03em] text-hh-ink sm:text-[2.6rem]">
              Get Happy Health 24 on iOS &amp; Android
            </h2>
            <p className="mx-auto mt-3 max-w-[460px] text-[14.5px] leading-relaxed text-hh-sub">
              Free patient app, partner desk tools, and doorstep rider app—available in English and
              22 Indian languages.
            </p>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <StoreBadge platform="ios" onClick={openStoreModal} />
              <StoreBadge platform="android" onClick={openStoreModal} />
            </div>
          </div>
        </section>
      </main>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-hh-line bg-hh-surface">
        <div className="mx-auto flex max-w-[1260px] flex-col items-start justify-between gap-4 px-5 py-6 text-[12.5px] text-hh-sub sm:flex-row sm:items-center sm:px-8 lg:px-10">
          <div className="flex items-center gap-2.5">
            <span className="flex h-6 w-6 items-center justify-center rounded-md border border-hh-line bg-white p-0.5">
              <img src="/logo-mark.svg" alt="" className="h-full w-full" />
            </span>
            <span className="font-semibold text-hh-ink">Happy Health 24</span>
            <span>· Globalize Healthcare Pvt. Ltd., Vadodara</span>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <a href="#quick-care" className="hover:text-hh-ink">
              Services
            </a>
            <a href="#family-care" className="hover:text-hh-ink">
              Family Care
            </a>
            <a href="#pharmacy-bids" className="hover:text-hh-ink">
              Pharmacy Bids
            </a>
            <a href="#team-note" className="hover:text-hh-ink">
              Our Story
            </a>
            <a href="#faq" className="hover:text-hh-ink">
              FAQ
            </a>
            <button
              type="button"
              onClick={() => openStoreModal('ios')}
              className="font-medium text-hh-link hover:underline cursor-pointer"
            >
              iOS &amp; Android
            </button>
          </div>
        </div>
      </footer>

      <StoreDownloadModal
        open={modalOpen}
        initialPlatform={modalPlatform}
        onClose={() => setModalOpen(false)}
      />
    </div>
  );
}
