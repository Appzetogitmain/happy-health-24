import { Bell, CalendarDays, Check, Home, Lock, Phone, PhoneCall, Plus, ShieldAlert, UserRound } from 'lucide-react';
import { useState } from 'react';
import medicinesImg from '../../assets/services/medicines.webp';
import priyaPhoto from '../../assets/photos/priya.webp';
import {
  CARE_PATTERN_MATRIX,
  CARE_SUMMARY_TILES,
  FAMILY_MEMBERS,
  FAMILY_TODAY_FEED,
  HERO_QUICK_SERVICES,
  HERO_ROLE_LABELS,
  HERO_ROLE_ROWS,
  PASTEL_BG,
  PHARMACY_BIDS_GRID,
  QUICK_CARE_ACTIONS,
  type HeroAppRole,
} from '../data';
import { PhoneFrame } from './StoreBadges';

export function HeroPhonePreview() {
  const [role, setRole] = useState<HeroAppRole>('user');
  const [tab, setTab] = useState<'today' | 'services' | 'locker'>('today');

  const meta = HERO_ROLE_LABELS[role];
  const rows = HERO_ROLE_ROWS[role];

  return (
    <div className="relative flex flex-col items-center">
      {/* Rich framed stage behind the hero smartphone */}
      <div
        className="pointer-events-none absolute top-1/2 left-1/2 h-[440px] w-[300px] sm:h-[480px] sm:w-[370px] -translate-x-1/2 -translate-y-1/2 rounded-[42px] border border-hh-tint-line/65 bg-hh-tint/55 shadow-[0_30px_80px_-30px_rgba(23,107,135,0.22)] dark:bg-hh-tint/25"
        aria-hidden="true"
      />

      {/* Left floating satellite card: Verified Doctor Video Consult + OTP */}
      <div className="pointer-events-none absolute top-16 left-0 z-20 hidden w-[198px] items-center gap-2.5 rounded-2xl border border-hh-tint-line/80 bg-hh-surface/95 p-2.5 shadow-[0_16px_36px_-14px_rgba(23,107,135,0.24)] backdrop-blur-xs md:flex xl:left-0">
        <img
          src={priyaPhoto}
          alt="Dr. Meera Shah"
          className="h-9 w-9 shrink-0 rounded-xl object-cover"
        />
        <div className="min-w-0">
          <div className="flex items-center gap-1 whitespace-nowrap text-[10px] font-semibold text-hh-good">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-hh-good" />
            <span>Video ready · 5:45 pm</span>
          </div>
          <div className="truncate text-[11.5px] font-bold text-hh-ink">Dr. Meera Shah</div>
          <div className="truncate text-[9.5px] text-hh-sub">4-digit OTP check-in</div>
        </div>
      </div>

      {/* Top-right floating satellite card: Family Cluster pill */}
      <div className="pointer-events-none absolute top-10 right-0 z-20 hidden items-center gap-2 rounded-2xl border border-hh-line bg-hh-surface/95 px-3 py-2 shadow-[0_16px_36px_-14px_rgba(23,107,135,0.2)] backdrop-blur-xs md:flex xl:right-2">
        <div className="flex -space-x-2">
          {FAMILY_MEMBERS.map(m => (
            <img
              key={m.name}
              src={m.photo}
              alt={m.name}
              className="h-6 w-6 rounded-full border-2 border-hh-surface object-cover"
            />
          ))}
        </div>
        <div className="text-[10.5px] leading-tight">
          <div className="font-bold text-hh-ink">Family Cluster</div>
          <div className="text-[9.5px] text-hh-sub">Self · Maa · Papa</div>
        </div>
      </div>

      {/* Bottom-right floating satellite card: Pharmacy Bidding Savings */}
      <div className="pointer-events-none absolute right-0 bottom-20 z-20 hidden w-[184px] items-center gap-2.5 rounded-2xl border border-hh-tint-line/70 bg-hh-surface/95 p-2.5 shadow-[0_16px_36px_-14px_rgba(23,107,135,0.24)] backdrop-blur-xs md:flex xl:right-2">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-hh-pastel-peach p-1.5">
          <img src={medicinesImg} alt="" className="h-full w-full object-contain" />
        </span>
        <div className="min-w-0">
          <div className="text-[10px] font-bold text-hh-primary">3 local bids ready</div>
          <div className="truncate text-[11.5px] font-bold text-hh-ink">Save ₹170 on Rx</div>
          <div className="text-[9.5px] text-hh-sub">25 min doorstep OTP</div>
        </div>
      </div>

      <PhoneFrame>
        {/* Top Trust Blue app header */}
        <div className="shrink-0 bg-hh-primary px-3 pt-1.5 pb-2.5 text-white">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white p-0.5">
                <img src="/logo-mark.svg" alt="" className="h-full w-full" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-[11px] font-bold leading-tight">{meta.headerTitle}</div>
                <div className="truncate text-[9px] text-white/80">{meta.headerSub}</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="rounded-md bg-hh-red px-1.5 py-0.5 text-[8.5px] font-extrabold tracking-wide text-white">
                SOS
              </span>
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15">
                <Bell className="h-3 w-3" />
              </span>
            </div>
          </div>
        </div>

        {/* Segmented bar */}
        <div className="shrink-0 bg-hh-surface px-2.5 pt-2">
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-hh-bg p-0.5 text-[9.5px] font-semibold">
            {(
              [
                ['today', 'Today'],
                ['services', 'Services'],
                ['locker', 'Locker'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={[
                  'rounded-lg py-1 transition-colors cursor-pointer',
                  tab === key
                    ? 'bg-hh-surface text-hh-ink shadow-xs'
                    : 'text-hh-sub hover:text-hh-ink',
                ].join(' ')}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Tall phone body filling full mobile screen */}
        <div className="flex flex-1 min-h-0 flex-col justify-between bg-hh-surface px-2.5 pt-2 pb-2">
          {tab === 'today' && (
            <>
              <div className="space-y-1.5">
                {rows.map(item => (
                  <div
                    key={item.id}
                    className={[
                      'flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5',
                      PASTEL_BG[item.tone],
                    ].join(' ')}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <img
                        src={item.icon}
                        alt=""
                        className="h-6 w-6 shrink-0 rounded-lg bg-white/85 object-contain p-0.5"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-[10.5px] font-bold text-hh-ink leading-tight">
                          {item.title}
                        </div>
                        <div className="truncate text-[9px] text-hh-sub">{item.subtitle}</div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[9.5px] font-bold text-hh-ink tabular-nums">{item.meta}</div>
                      <div className="text-[8.5px] text-hh-sub">{item.timeNote}</div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Health checkup promo card matching User app */}
              <div className="rounded-xl bg-hh-primary/10 border border-hh-tint-line px-2.5 py-1.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[9.5px] font-bold text-hh-ink">Complete Health Checkup</div>
                  <div className="text-[8.5px] text-hh-sub">Home pickup · 64 tests · ₹1,499</div>
                </div>
                <span className="shrink-0 rounded-md bg-hh-accent px-2 py-0.5 text-[8.5px] font-bold text-hh-on-accent">
                  Book
                </span>
              </div>

              {/* Quick services strip */}
              <div>
                <div className="mb-1 flex items-center justify-between text-[9px] font-semibold text-hh-sub">
                  <span>Quick care</span>
                  <span className="text-hh-link">17 services</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {HERO_QUICK_SERVICES.map(s => (
                    <div
                      key={s.key}
                      className={[
                        'flex flex-col items-center rounded-xl py-1.5 px-1',
                        PASTEL_BG[s.tone],
                      ].join(' ')}
                    >
                      <img src={s.icon} alt="" className="h-6 w-6 object-contain" />
                      <span className="mt-0.5 text-[8px] font-semibold text-hh-ink">
                        {s.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'services' && (
            <div className="space-y-2.5 py-1">
              <div className="text-[11px] font-bold text-hh-ink">Release 1 Core Modules</div>
              <div className="grid grid-cols-2 gap-2">
                {HERO_QUICK_SERVICES.map(s => (
                  <div
                    key={s.key}
                    className={[
                      'flex flex-col items-start gap-1.5 rounded-xl p-3',
                      PASTEL_BG[s.tone],
                    ].join(' ')}
                  >
                    <img src={s.icon} alt="" className="h-9 w-9 object-contain" />
                    <div className="text-[11px] font-bold text-hh-ink">{s.label}</div>
                    <div className="text-[9px] text-hh-sub">Verified & OTP safe</div>
                  </div>
                ))}
              </div>
              <div className="rounded-xl border border-hh-line bg-hh-bg p-3 space-y-1">
                <div className="text-[10px] font-bold text-hh-ink">Full SOW Ecosystem</div>
                <div className="text-[9.5px] leading-relaxed text-hh-sub">
                  Plus Blood Bank, Home Nursing, Oxygen, Equipment Rental &amp; 22 Indian languages.
                </div>
              </div>
            </div>
          )}

          {tab === 'locker' && (
            <div className="space-y-2.5 py-1">
              <div className="flex items-center justify-between rounded-xl bg-hh-pastel-mint px-3 py-2.5">
                <div>
                  <div className="text-[11px] font-bold text-hh-ink">Health Locker Unlocked</div>
                  <div className="text-[9px] text-hh-sub">4-digit PIN &amp; biometric ready</div>
                </div>
                <Lock className="h-4 w-4 text-hh-good" />
              </div>
              <div className="space-y-2">
                {[
                  ['CBC & HbA1c Report', 'Maa · Today 5:40 pm', 'Shared 24h'],
                  ['Cardiology Rx', 'Dr. Meera Shah', 'PDF saved'],
                  ['Child Vaccine Chart', 'Up to date', '12 doses'],
                  ['Discharge Summary', 'Care Well Clinic', 'Encrypted'],
                ].map(([name, metaText, tag]) => (
                  <div
                    key={name}
                    className="flex items-center justify-between rounded-xl border border-hh-line bg-hh-bg px-3 py-2.5"
                  >
                    <div>
                      <div className="text-[10.5px] font-semibold text-hh-ink">{name}</div>
                      <div className="text-[9px] text-hh-sub">{metaText}</div>
                    </div>
                    <span className="rounded-md bg-hh-tint px-1.5 py-0.5 text-[8.5px] font-semibold text-hh-link">
                      {tag}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Bottom mobile navigation bar pinned cleanly */}
        <div className="grid shrink-0 grid-cols-5 border-t border-hh-line bg-hh-surface px-2 pt-2 pb-1 text-[8.5px] font-medium text-hh-sub">
          <div className="flex flex-col items-center gap-0.5 text-hh-primary font-semibold">
            <Home className="h-3.5 w-3.5" />
            <span>Home</span>
          </div>
          <div className="flex flex-col items-center gap-0.5">
            <CalendarDays className="h-3.5 w-3.5" />
            <span>Bookings</span>
          </div>
          <div className="flex flex-col items-center gap-0.5">
            <Lock className="h-3.5 w-3.5" />
            <span>Locker</span>
          </div>
          <div className="flex flex-col items-center gap-0.5">
            <Bell className="h-3.5 w-3.5" />
            <span>Alerts</span>
          </div>
          <div className="flex flex-col items-center gap-0.5">
            <UserRound className="h-3.5 w-3.5" />
            <span>Account</span>
          </div>
        </div>
      </PhoneFrame>

      {/* Quiet role switcher under hero phone */}
      <div className="relative z-10 mt-3 inline-flex items-center gap-1 rounded-full border border-hh-line bg-hh-surface p-1 shadow-xs">
        {(['user', 'partner', 'rider'] as const).map(item => (
          <button
            key={item}
            type="button"
            onClick={() => {
              setRole(item);
              setTab('today');
            }}
            className={[
              'rounded-full px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer',
              role === item
                ? 'bg-hh-primary text-white'
                : 'text-hh-sub hover:text-hh-ink',
            ].join(' ')}
          >
            {HERO_ROLE_LABELS[item].label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function FamilyClusterCard() {
  return (
    <div className="relative mx-auto w-full max-w-[520px] rounded-[28px] border border-hh-tint-line/50 bg-hh-tint/45 p-4 sm:p-6 dark:bg-hh-tint/20">
      <div className="rounded-2xl border border-hh-line bg-hh-surface p-5 shadow-[0_18px_45px_-18px_rgba(38,55,70,0.14)]">
      <div className="flex items-center justify-between gap-3">
        <div className="font-display text-lg font-bold text-hh-ink">Today</div>
        <div className="flex items-center gap-2.5">
          {FAMILY_MEMBERS.map(member => (
            <div key={member.name} className="flex flex-col items-center">
              <img
                src={member.photo}
                alt={member.name}
                className="h-8 w-8 rounded-full border border-hh-line object-cover"
              />
              <span className="mt-0.5 text-[10px] font-medium text-hh-sub">{member.name}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 space-y-2">
        {FAMILY_TODAY_FEED.map(row => (
          <div
            key={row.id}
            className={[
              'flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5',
              PASTEL_BG[row.tone],
            ].join(' ')}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-14 shrink-0 whitespace-nowrap text-[10.5px] font-semibold text-hh-sub tabular-nums">
                {row.time}
              </span>
              <div className="min-w-0">
                <div className="truncate text-[12.5px] font-bold text-hh-ink">{row.title}</div>
                <div className="truncate text-[10.5px] text-hh-sub">{row.detail}</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <img
                src={row.avatar}
                alt={row.member}
                className="h-5 w-5 rounded-full border border-white/70 object-cover"
              />
              <span className="text-[10.5px] font-semibold text-hh-ink">{row.member}</span>
            </div>
          </div>
        ))}
      </div>
      </div>
    </div>
  );
}

export function TrendsPhonePreview() {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const hours = ['8 am', '10 am', '12 pm', '2 pm', '4 pm', '6 pm', '8 pm'];

  return (
    <div className="relative flex justify-center">
      <div
        className="pointer-events-none absolute top-1/2 left-1/2 h-[440px] w-[280px] sm:h-[465px] sm:w-[310px] -translate-x-1/2 -translate-y-1/2 rounded-[54%_46%_50%_50%/46%_54%_46%_54%] bg-hh-pastel-blue dark:bg-hh-tint/30"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute top-12 left-6 hidden text-hh-primary/40 sm:block"
        aria-hidden="true"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M2 12h4l2-5 4 10 2-5h8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <div
        className="pointer-events-none absolute right-4 top-1/2 hidden text-hh-primary/45 sm:block"
        aria-hidden="true"
      >
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M12 4v16M4 12h16" strokeLinecap="round" />
        </svg>
      </div>

      <PhoneFrame>
        <div className="flex flex-1 min-h-0 flex-col justify-between bg-hh-surface px-3.5 pt-2.5 pb-2.5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[10px] font-medium text-hh-sub">Health Locker</div>
              <div className="font-display text-[15px] font-bold text-hh-ink">Last 7 days</div>
            </div>
            <span className="rounded-full bg-hh-tint px-2.5 py-0.5 text-[9.5px] font-semibold text-hh-link">
              Maa · 64 yrs
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {CARE_SUMMARY_TILES.map(tile => (
              <div key={tile.label} className={['rounded-xl p-2.5', PASTEL_BG[tile.tone]].join(' ')}>
                <div className="text-[9px] font-medium text-hh-sub">{tile.label}</div>
                <div className="mt-0.5 text-[12.5px] font-bold text-hh-ink tabular-nums">{tile.value}</div>
                <div className="text-[8.5px] text-hh-sub">{tile.note}</div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-hh-line bg-hh-bg p-3">
            <div className="mb-2.5 flex items-center justify-between text-[9.5px] font-semibold text-hh-ink">
              <span>Medication &amp; vitals timeline</span>
              <span className="text-hh-good">96% on time</span>
            </div>

            <div className="grid grid-cols-[26px_repeat(7,minmax(0,1fr))] gap-x-1 gap-y-1.5 items-center">
              <span />
              {days.map(day => (
                <span key={day} className="text-center text-[7.5px] font-semibold text-hh-sub">
                  {day}
                </span>
              ))}

              {CARE_PATTERN_MATRIX.map((row, rowIdx) => (
                <div key={hours[rowIdx]} className="contents">
                  <span className="text-[7.5px] text-hh-sub tabular-nums">{hours[rowIdx]}</span>
                  {row.map((val, colIdx) => (
                    <span
                      key={`${rowIdx}-${colIdx}`}
                      className={[
                        'h-3 rounded-[4px]',
                        val === 0 && 'bg-hh-surface border border-hh-line/60',
                        val === 1 && 'bg-hh-aqua/35',
                        val === 2 && 'bg-hh-primary/70',
                        val === 3 && 'bg-hh-highlight/85',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* Locker shared report strip */}
          <div className="rounded-xl bg-hh-pastel-mint px-3 py-2 flex items-center justify-between">
            <div>
              <div className="text-[10px] font-bold text-hh-ink">Latest PDF: CBC &amp; HbA1c</div>
              <div className="text-[8.5px] text-hh-sub">Shared with Dr. Meera · expires 24h</div>
            </div>
            <Lock className="h-3.5 w-3.5 text-hh-good shrink-0" />
          </div>
        </div>

        <div className="grid shrink-0 grid-cols-5 border-t border-hh-line bg-hh-surface px-2 pt-2 pb-1 text-[8.5px] font-medium text-hh-sub">
          <div className="flex flex-col items-center gap-0.5">
            <Home className="h-3.5 w-3.5" />
            <span>Home</span>
          </div>
          <div className="flex flex-col items-center gap-0.5">
            <CalendarDays className="h-3.5 w-3.5" />
            <span>Bookings</span>
          </div>
          <div className="flex flex-col items-center gap-0.5 text-hh-primary font-semibold">
            <Lock className="h-3.5 w-3.5" />
            <span>Locker</span>
          </div>
          <div className="flex flex-col items-center gap-0.5">
            <Bell className="h-3.5 w-3.5" />
            <span>Alerts</span>
          </div>
          <div className="flex flex-col items-center gap-0.5">
            <UserRound className="h-3.5 w-3.5" />
            <span>Account</span>
          </div>
        </div>
      </PhoneFrame>
    </div>
  );
}

export function QuickCarePhonePreview() {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [beneficiary, setBeneficiary] = useState<'Self' | 'Maa' | 'Papa'>('Maa');
  const current = QUICK_CARE_ACTIONS[selectedIdx];

  return (
    <div className="relative flex flex-col items-center">
      <div
        className="pointer-events-none absolute top-1/2 left-1/2 h-[440px] w-[280px] sm:h-[465px] sm:w-[310px] -translate-x-1/2 -translate-y-1/2 rounded-[45%_55%_52%_48%/50%_46%_54%_50%] bg-hh-pastel-peach dark:bg-hh-tint/30"
        aria-hidden="true"
      />

      <PhoneFrame>
        <div className="shrink-0 bg-hh-primary px-3.5 pt-2 pb-3 text-white">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[11.5px] font-bold">Quick Book</div>
              <div className="text-[9.5px] text-white/80">Single tap · Self or Family</div>
            </div>
            <span className="rounded-md bg-hh-red px-1.5 py-0.5 text-[9px] font-extrabold">SOS</span>
          </div>
        </div>

        <div className="flex flex-1 min-h-0 flex-col justify-between bg-hh-surface px-3 pt-2.5 pb-2">
          {/* Booking beneficiary selector matching SOW rule */}
          <div className="space-y-1">
            <div className="text-[9px] font-semibold text-hh-sub">Booking for</div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['Self', 'Maa', 'Papa'] as const).map(person => (
                <button
                  key={person}
                  type="button"
                  onClick={() => setBeneficiary(person)}
                  className={[
                    'rounded-lg border py-1 text-[9.5px] font-semibold transition-colors cursor-pointer',
                    beneficiary === person
                      ? 'border-hh-primary bg-hh-tint text-hh-link'
                      : 'border-hh-line bg-hh-bg text-hh-sub hover:text-hh-ink',
                  ].join(' ')}
                >
                  {person}
                </button>
              ))}
            </div>
          </div>

          <div className={['rounded-2xl p-3', PASTEL_BG[current.tone]].join(' ')}>
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-hh-surface/85 px-2 py-0.5 text-[8.5px] font-semibold text-hh-link">
                {current.stepBadge}
              </span>
              <span className="text-[8.5px] font-semibold text-hh-sub">For {beneficiary}</span>
            </div>

            <div className="mt-2.5 flex items-center gap-2.5">
              {current.doctorPhoto ? (
                <img
                  src={current.doctorPhoto}
                  alt={current.headline}
                  className="h-10 w-10 shrink-0 rounded-xl object-cover border border-white/60"
                />
              ) : (
                <img
                  src={current.icon}
                  alt=""
                  className="h-10 w-10 shrink-0 rounded-xl bg-white/80 object-contain p-1"
                />
              )}
              <div className="min-w-0">
                <div className="truncate text-[12.5px] font-bold text-hh-ink">{current.headline}</div>
                <div className="text-[9.5px] leading-snug text-hh-sub">{current.detail}</div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelectedIdx(prev => (prev + 1) % QUICK_CARE_ACTIONS.length)}
              className="mt-2.5 w-full rounded-xl bg-hh-primary py-2 text-[10px] font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
            >
              {current.cta}
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="rounded-xl border border-hh-line bg-hh-bg px-2.5 py-1.5 text-[9px] text-hh-sub flex items-center gap-1.5">
              <Check className="h-3 w-3 shrink-0 text-hh-good" />
              <span>{current.otpNote}</span>
            </div>

            <div className="rounded-xl bg-hh-red-tint px-2.5 py-1.5 flex items-center justify-between text-[8.5px]">
              <span className="inline-flex items-center gap-1 font-semibold text-hh-bad">
                <Phone className="h-2.5 w-2.5" />
                Govt emergency
              </span>
              <span className="font-bold text-hh-bad">108 · 112</span>
            </div>
          </div>

          {/* Interactive 5-button circular action dock */}
          <div className="border-t border-hh-line pt-2">
            <div className="grid grid-cols-5 gap-1">
              {QUICK_CARE_ACTIONS.map((action, idx) => {
                const active = idx === selectedIdx;
                return (
                  <button
                    key={action.id}
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    className="flex flex-col items-center gap-1 cursor-pointer group"
                  >
                    <span
                      className={[
                        'flex h-9 w-9 items-center justify-center rounded-full border-2 transition-all',
                        active
                          ? 'border-hh-primary bg-hh-tint scale-105'
                          : 'border-hh-line bg-hh-bg group-hover:border-hh-tint-line',
                      ].join(' ')}
                    >
                      <img src={action.icon} alt="" className="h-5 w-5 object-contain" />
                    </span>
                    <span
                      className={[
                        'text-[8px] leading-none',
                        active ? 'font-bold text-hh-primary' : 'font-medium text-hh-sub',
                      ].join(' ')}
                    >
                      {action.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </PhoneFrame>

      {/* Interactive step indicator underneath matching reference */}
      <div className="relative z-10 mt-4 flex flex-col items-center gap-2">
        <div className="flex items-center gap-1.5">
          {QUICK_CARE_ACTIONS.map((action, idx) => (
            <button
              key={action.id}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              aria-label={`Preview ${action.label}`}
              className={[
                'h-1.5 rounded-full transition-all cursor-pointer',
                idx === selectedIdx ? 'w-6 bg-hh-primary' : 'w-2 bg-hh-line hover:bg-hh-sub/50',
              ].join(' ')}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => setSelectedIdx(prev => (prev + 1) % QUICK_CARE_ACTIONS.length)}
          className="inline-flex items-center gap-1.5 rounded-full border border-hh-line bg-hh-surface px-3 py-1 text-[11px] font-semibold text-hh-ink shadow-xs hover:border-hh-primary cursor-pointer"
        >
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-hh-primary text-[9px] font-bold text-white">
            {selectedIdx + 1}
          </span>
          <span>{current.stepTitle}</span>
        </button>
      </div>
    </div>
  );
}

export function PharmacyBidPhonePreview() {
  return (
    <div className="relative flex justify-center">
      <div
        className="pointer-events-none absolute top-1/2 left-1/2 h-[440px] w-[280px] sm:h-[465px] sm:w-[310px] -translate-x-1/2 -translate-y-1/2 rounded-[48%_52%_55%_45%/52%_48%_52%_48%] bg-hh-pastel-mint dark:bg-hh-tint/30"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -top-2 right-10 hidden text-hh-primary/45 sm:block"
        aria-hidden="true"
      >
        <PhoneCall className="h-5 w-5" strokeWidth={1.5} />
      </div>

      <PhoneFrame>
        <div className="flex flex-1 min-h-0 flex-col justify-between bg-hh-surface px-3 pt-2 pb-2.5">
          <div className="space-y-2">
            <div className="flex items-center justify-between border-b border-hh-line pb-2">
              <div>
                <div className="text-[9px] font-medium text-hh-sub">Pharmacy Bidding</div>
                <div className="font-display text-[14px] font-bold text-hh-ink">Compare your quotes</div>
              </div>
              <span className="rounded-md bg-hh-tint px-2 py-0.5 text-[9px] font-semibold text-hh-link">
                3 bids
              </span>
            </div>

            <div className="rounded-xl border border-hh-line bg-hh-bg p-2.5 flex items-center justify-between">
              <div>
                <div className="text-[10.5px] font-bold text-hh-ink">Rx #HH-204 · Vadodara</div>
                <div className="text-[8.5px] text-hh-sub">Telma 40 + 2 items · Doctor verified</div>
              </div>
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-hh-surface border border-hh-line text-hh-primary">
                <Plus className="h-3.5 w-3.5" />
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {PHARMACY_BIDS_GRID.map(tile => (
                <div
                  key={tile.name}
                  className={[
                    'relative rounded-xl p-2.5',
                    PASTEL_BG[tile.tone],
                    tile.badge ? 'ring-1 ring-hh-primary/40' : '',
                  ].join(' ')}
                >
                  {tile.badge && (
                    <span className="absolute top-1.5 right-1.5 rounded-full bg-hh-primary px-1.5 py-0.5 text-[7.5px] font-bold text-white">
                      {tile.badge}
                    </span>
                  )}
                  <div className="text-[9px] font-semibold text-hh-sub">{tile.name}</div>
                  <div className="mt-1 text-[13.5px] font-extrabold text-hh-ink tabular-nums">
                    {tile.price}
                  </div>
                  <div className="mt-0.5 text-[8px] text-hh-sub">{tile.sub}</div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-hh-line bg-hh-bg p-2.5 space-y-1">
              <div className="flex items-center justify-between text-[9.5px]">
                <span className="text-hh-sub">Generic substitute savings</span>
                <span className="font-bold text-hh-good">-₹170</span>
              </div>
              <div className="flex items-center justify-between text-[9.5px]">
                <span className="text-hh-sub">Doorstep handover</span>
                <span className="font-semibold text-hh-ink">4-digit OTP required</span>
              </div>
            </div>
          </div>

          <div className="space-y-1.5 pt-1.5">
            <div className="rounded-full bg-hh-primary py-2 text-center text-[10.5px] font-semibold text-white">
              Order from Care Chemists · ₹385
            </div>
            <div className="rounded-full border border-hh-line bg-hh-surface py-1.5 text-center text-[10px] font-semibold text-hh-ink">
              View generic alternatives
            </div>
          </div>
        </div>
      </PhoneFrame>
    </div>
  );
}

export function EmergencyChip() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-hh-red-tint px-2 py-0.5 text-[11px] font-semibold text-hh-bad">
      <ShieldAlert className="h-3 w-3" />
      108 / 112 separate from private dispatch
    </span>
  );
}
