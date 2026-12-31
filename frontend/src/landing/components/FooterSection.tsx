import { ArrowRight } from 'lucide-react';
import { AppleIcon, PlayIcon, type StorePlatform } from './StoreBadges';

interface FooterSectionProps {
  onOpenStore: (platform: StorePlatform) => void;
}

const CARE_LINKS = [
  { label: 'Doctors & Clinics', href: '#features' },
  { label: 'Family Cluster', href: '#family-care' },
  { label: 'Pharmacy Bids', href: '#pharmacy-bids' },
  { label: 'Home Lab Tests', href: '#features' },
];

const ABOUT_LINKS = [
  { label: 'Our Story', href: '#team-note' },
  { label: 'FAQ', href: '#faq' },
];

/** Full-width balanced Trust Blue footer with brand mark integrated cleanly inside. */
export function FooterSection({ onOpenStore }: FooterSectionProps) {
  return (
    <footer id="download" className="bg-hh-paper pt-8 text-hh-ink sm:pt-12">
      <div className="relative w-full overflow-hidden rounded-t-[24px] bg-[#135b73] text-white sm:rounded-t-[28px]">
        {/* Subtle architectural arc on right edge for depth without blank void */}
        <div
          className="pointer-events-none absolute -top-28 -right-28 h-[420px] w-[420px] rounded-full border border-white/[0.08]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -top-44 -right-44 h-[580px] w-[580px] rounded-full border border-white/[0.05]"
          aria-hidden="true"
        />

        <div className="relative mx-auto max-w-[1260px] px-5 pt-12 pb-8 sm:px-8 sm:pt-14 lg:px-10">
          <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
            {/* Left: Logo inside component + statement + store CTAs */}
            <div className="space-y-5 lg:col-span-6">
              <a href="#" className="inline-flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 shadow-xs">
                  <img src="/logo-mark.svg" alt="Happy Health 24" className="h-full w-full" />
                </span>
                <div>
                  <span className="block font-display text-[18px] font-bold tracking-tight text-white">
                    Happy Health 24
                  </span>
                  <span className="block text-[12px] text-[#b8dce4]">
                    Family healthcare on iOS &amp; Android
                  </span>
                </div>
              </a>

              <h2 className="font-display text-[1.9rem] leading-[1.08] font-semibold tracking-[-0.03em] text-white sm:text-[2.45rem]">
                Your family’s care, together on iOS and Android.
              </h2>

              <p className="max-w-[470px] text-[14px] leading-relaxed text-[#cce4ea]">
                Book verified doctors, compare local pharmacy quotes, schedule home lab tests, and
                keep every family record in one app.
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenStore('ios')}
                  className="inline-flex h-12 items-center gap-2.5 rounded-xl bg-white px-5 text-[14px] font-semibold text-[#135b73] shadow-xs transition-colors hover:bg-[#e8f4f6] cursor-pointer"
                >
                  <AppleIcon className="h-4 w-4 shrink-0" />
                  <span>App Store</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenStore('android')}
                  className="inline-flex h-12 items-center gap-2.5 rounded-xl bg-white px-5 text-[14px] font-semibold text-[#135b73] shadow-xs transition-colors hover:bg-[#e8f4f6] cursor-pointer"
                >
                  <PlayIcon className="h-4 w-4 shrink-0" />
                  <span>Google Play</span>
                </button>
              </div>
            </div>

            {/* Right: 3 evenly spaced basic directory columns eliminating blank width */}
            <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-6 lg:pl-8">
              <div>
                <div className="text-[13px] font-semibold text-white/70">Features</div>
                <ul className="mt-3.5 space-y-2.5 text-[13.5px]">
                  {CARE_LINKS.map((item) => (
                    <li key={item.label}>
                      <a
                        href={item.href}
                        className="inline-flex items-center gap-1.5 text-white/95 transition-colors hover:text-[#a8e2dc]"
                      >
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-75" strokeWidth={1.75} />
                        <span>{item.label}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <div className="text-[13px] font-semibold text-white/70">About</div>
                <ul className="mt-3.5 space-y-2.5 text-[13.5px]">
                  {ABOUT_LINKS.map((item) => (
                    <li key={item.label}>
                      <a
                        href={item.href}
                        className="inline-flex items-center gap-1.5 text-white/95 transition-colors hover:text-[#a8e2dc]"
                      >
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-75" strokeWidth={1.75} />
                        <span>{item.label}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <div className="text-[13px] font-semibold text-white/70">Download</div>
                <ul className="mt-3.5 space-y-2.5 text-[13.5px]">
                  <li>
                    <button
                      type="button"
                      onClick={() => onOpenStore('ios')}
                      className="inline-flex items-center gap-1.5 text-left text-white/95 transition-colors hover:text-[#a8e2dc] cursor-pointer"
                    >
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-75" strokeWidth={1.75} />
                      <span>App Store</span>
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onOpenStore('android')}
                      className="inline-flex items-center gap-1.5 text-left text-white/95 transition-colors hover:text-[#a8e2dc] cursor-pointer"
                    >
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-75" strokeWidth={1.75} />
                      <span>Google Play</span>
                    </button>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Simple hairline bottom row */}
          <div className="mt-12 flex flex-col justify-between gap-2 border-t border-white/20 pt-6 text-[12px] text-white/80 sm:flex-row sm:items-center">
            <span>© 2026 Happy Health 24. All rights reserved.</span>
            <span>Available on iOS &amp; Android</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
