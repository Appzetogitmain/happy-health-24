import doctorsImg from '../../assets/services/doctors.webp';
import lockerImg from '../../assets/services/locker.webp';
import shieldImg from '../../assets/services/shield.webp';
import { FOUNDER_NOTE_PARAGRAPHS } from '../data';

const TEAM_COMMITMENTS = [
  {
    title: 'Native iOS & Android apps',
    detail: 'Patient, Partner, and Rider mobile apps connected on one real-time platform.',
    icon: doctorsImg,
    tone: 'bg-hh-pastel-blue',
  },
  {
    title: '22 Indian scheduled languages',
    detail: 'Switch languages anytime with light, dark, and readable text sizing.',
    icon: lockerImg,
    tone: 'bg-hh-pastel-butter',
  },
  {
    title: 'Verified providers & 4-digit OTPs',
    detail: 'Document-checked partners and two-way handover codes on doorstep care.',
    icon: shieldImg,
    tone: 'bg-hh-pastel-mint',
  },
];

export function TeamNoteSection() {
  return (
    <section id="team-note" className="scroll-mt-16 relative overflow-hidden bg-hh-letter-band py-20 sm:py-24">
      <div
        className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-white/45 dark:bg-white/[0.03]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -right-20 -bottom-24 h-96 w-96 rounded-full bg-hh-tint/60 dark:bg-hh-tint/20"
        aria-hidden="true"
      />

      <div className="relative mx-auto grid max-w-[1260px] grid-cols-1 items-center gap-10 px-5 sm:px-8 lg:grid-cols-12 lg:gap-12 lg:px-10">
        {/* Left editorial intro & core commitments */}
        <div className="lg:col-span-5 space-y-6">
          <div>
            <span className="inline-flex items-center rounded-full border border-hh-tint-line/80 bg-hh-surface/85 px-3 py-1 text-[11.5px] font-medium text-hh-link">
              Why we built it
            </span>
            <h2 className="mt-3 font-display text-[2rem] leading-[1.08] font-bold tracking-[-0.03em] text-hh-ink sm:text-[2.45rem]">
              A note from
              <span className="block text-hh-primary">the team</span>
            </h2>
            <svg
              className="mt-2.5 text-hh-aqua"
              width="116"
              height="10"
              viewBox="0 0 116 10"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M2 7.5C32 1.5 82 1.5 114 7"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
            <p className="mt-4 max-w-[440px] text-[15px] leading-[1.65] text-hh-sub">
              Built in Vadodara for Indian households, neighborhood clinics, and doorstep care teams.
            </p>
          </div>

          <div className="divide-y divide-hh-tint-line/60 border-t border-b border-hh-tint-line/60 dark:divide-hh-line dark:border-hh-line">
            {TEAM_COMMITMENTS.map(item => (
              <div key={item.title} className="flex items-start gap-3.5 py-3.5">
                <div
                  className={[
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-hh-line/80 p-1.5',
                    item.tone,
                  ].join(' ')}
                >
                  <img src={item.icon} alt="" className="h-full w-full object-contain" />
                </div>
                <div>
                  <div className="font-display text-[13.5px] font-bold text-hh-ink">{item.title}</div>
                  <p className="mt-0.5 text-[12.5px] leading-relaxed text-hh-sub">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right stationery letter card */}
        <div className="lg:col-span-7">
          <article className="overflow-hidden rounded-[24px] border border-hh-tint-line/60 bg-hh-letter-sheet shadow-[0_28px_65px_-28px_rgba(23,107,135,0.24)] dark:border-hh-line">
            <div className="h-1 w-full bg-hh-primary/85" aria-hidden="true" />

            <div className="p-7 sm:p-10">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hh-line/80 pb-5">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-hh-line bg-white p-1">
                    <img src="/logo-mark.svg" alt="" className="h-full w-full" />
                  </span>
                  <div className="text-[12.5px] font-semibold text-hh-ink">
                    Happy Health 24 · Vadodara
                  </div>
                </div>
                <span className="rounded-full border border-hh-line bg-hh-bg px-2.5 py-0.5 text-[11px] font-medium text-hh-sub">
                  iOS · Android
                </span>
              </div>

              <div className="mt-6 space-y-4">
                <p className="font-display text-[16.5px] leading-[1.6] font-semibold text-hh-ink sm:text-[18px]">
                  {FOUNDER_NOTE_PARAGRAPHS[0]}
                </p>
                {FOUNDER_NOTE_PARAGRAPHS.slice(1).map(paragraph => (
                  <p
                    key={paragraph}
                    className="text-[14.5px] leading-[1.78] text-hh-sub sm:text-[15px]"
                  >
                    {paragraph}
                  </p>
                ))}
              </div>

              <div className="mt-8 flex flex-wrap items-end justify-between gap-6 border-t border-hh-line/80 pt-6">
                <div>
                  <div className="text-[12px] font-medium text-hh-sub">With care,</div>
                  <svg
                    className="mt-1.5 text-hh-primary"
                    width="148"
                    height="32"
                    viewBox="0 0 148 32"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M4 24c4-9 8-19 10-19 1.5 0-3 17-1 18 2 1 11-11 14-14 2-2 1 9 2 11 1.5 2 6-6 9-6 2 0 1 6 4 6 3 0 8-7 11-7 2 0 1 6 4 6 4 0 9-9 13-15 2-3-3 14-1 16 2 1 7-6 10-6 2 0 1 6 4 6 4 0 11-7 16-7 3 0 3 5 6 5 5 0 17-4 39-3"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <div className="mt-1 font-display text-[14.5px] font-bold text-hh-ink">
                    Globalize Healthcare Private Limited
                  </div>
                  <div className="text-[12px] text-hh-sub">
                    Vadodara, Gujarat · Built for India
                  </div>
                </div>

                <div className="flex items-center gap-2.5 rounded-xl border border-hh-line bg-hh-bg/70 px-3 py-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full border border-hh-tint-line bg-white p-1.5">
                    <img src="/logo-mark.svg" alt="" className="h-full w-full" />
                  </span>
                  <div className="text-[11px] leading-tight">
                    <div className="font-semibold text-hh-ink">Patient-first pledge</div>
                    <div className="text-hh-sub">22 Indian languages</div>
                  </div>
                </div>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
