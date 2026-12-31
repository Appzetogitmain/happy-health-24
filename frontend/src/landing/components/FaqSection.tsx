import { Minus, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';

export const SIMPLE_FAQS = [
  {
    id: 'getting-started',
    q: 'Is Happy Health 24 available on both iOS and Android?',
    a: 'Yes. Dedicated User, Partner, and Rider mobile apps run on both iOS (App Store) and Android (Google Play) so patients, clinics, and riders stay synced in real time.',
  },
  {
    id: 'pricing-languages',
    q: 'Is it free for patients, and which languages are supported?',
    a: 'Yes—downloading the app, storing Health Locker records, and comparing pharmacy quotes are free. It supports English and 22 Indian scheduled languages with light and dark modes.',
  },
  {
    id: 'booking-care',
    q: 'How do local pharmacy quotes and home lab tests work?',
    a: 'Upload your prescription once to receive competitive prices and generic options from nearby licensed chemists, or book home blood sample collection with digital reports saved to your locker.',
  },
  {
    id: 'ambulance-108',
    q: 'How is Happy Health 24 Ambulance different from 108 or 112?',
    a: 'Happy Health 24 dispatches verified private ambulances (and separate hearse vans) with fare estimates, while keeping direct one-tap calling for government 108 and 112 services.',
  },
  {
    id: 'family-nri',
    q: 'Can family members or NRIs book care for parents in India?',
    a: 'Yes. Add up to 5 Family Cluster members in one account, manage appointments and medicine refills from abroad via the mobile app, and trigger double-tap Family SOS alerts.',
  },
  {
    id: 'safety-privacy',
    q: 'How do 4-digit OTP handovers and the Health Locker PIN work?',
    a: 'Every medicine delivery, home visit, sample pickup, and trip is verified with an in-app 4-digit OTP. Your medical records stay behind a 4-digit PIN with time-limited doctor sharing.',
  },
] as const;

interface FaqSectionProps {
  focusId?: string;
}

export function FaqSection({ focusId }: FaqSectionProps) {
  const [openId, setOpenId] = useState<string | null>(SIMPLE_FAQS[0].id);

  useEffect(() => {
    if (focusId && SIMPLE_FAQS.some(item => item.id === focusId)) {
      setOpenId(focusId);
    }
  }, [focusId]);

  return (
    <section id="faq" className="scroll-mt-16 bg-hh-surface py-14 sm:py-16">
      <div className="mx-auto grid max-w-[1260px] grid-cols-1 items-start gap-8 px-5 sm:px-8 lg:grid-cols-12 lg:gap-12 lg:px-10">
        <div className="lg:col-span-5 space-y-2.5">
          <div className="text-[12px] font-semibold text-hh-link">FAQ</div>
          <h2 className="font-display text-[1.75rem] leading-[1.1] font-bold tracking-[-0.03em] text-hh-ink sm:text-[2.1rem]">
            Your questions,{' '}
            <span className="text-hh-primary">answered.</span>
          </h2>
          <p className="max-w-[380px] text-[14px] leading-relaxed text-hh-sub">
            Quick answers on iOS &amp; Android apps, pharmacy quotes, family sharing, and OTP
            safety.
          </p>
        </div>

        <div className="lg:col-span-7 divide-y divide-hh-line border-t border-b border-hh-line">
          {SIMPLE_FAQS.map(item => {
            const isOpen = openId === item.id;
            return (
              <div key={item.id} id={item.id} className="scroll-mt-24 py-3.5">
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? null : item.id)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <span className="text-[14px] font-semibold text-hh-ink sm:text-[14.5px]">
                    {item.q}
                  </span>
                  <span className="shrink-0 text-hh-sub">
                    {isOpen ? (
                      <Minus className="h-4 w-4 text-hh-primary" />
                    ) : (
                      <Plus className="h-4 w-4" />
                    )}
                  </span>
                </button>

                {isOpen && (
                  <p className="mt-2 pr-8 text-[13.5px] leading-relaxed text-hh-sub">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
