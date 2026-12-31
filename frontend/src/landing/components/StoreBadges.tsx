import { Check, Copy, QrCode, Smartphone, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';

export type StorePlatform = 'ios' | 'android';

export function AppleIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43Zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45Z" />
    </svg>
  );
}

export function PlayIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path fill="#32BBFF" d="M3.6 2.2a1.4 1.4 0 0 0-.6 1.2v17.2a1.4 1.4 0 0 0 .6 1.2l.1.1 9.6-9.6v-.2L3.7 2.1l-.1.1Z" />
      <path fill="#32DE84" d="m16.5 15.3-3.2-3.2v-.2l3.2-3.2.1.1 3.8 2.2c1.1.6 1.1 1.6 0 2.2l-3.8 2.2-.1-.1Z" />
      <path fill="#FF3A44" d="M16.6 15.2 13.3 12 3.6 21.7c.4.4 1 .4 1.7 0l11.3-6.5Z" />
      <path fill="#FFD500" d="M16.6 8.8 5.3 2.3c-.7-.4-1.3-.4-1.7 0L13.3 12l3.3-3.2Z" />
    </svg>
  );
}

interface StoreBadgeProps {
  platform: StorePlatform;
  onClick: (platform: StorePlatform) => void;
  size?: 'sm' | 'md';
}

export function StoreBadge({ platform, onClick, size = 'md' }: StoreBadgeProps) {
  const compact = size === 'sm';

  return (
    <button
      type="button"
      onClick={() => onClick(platform)}
      className={[
        'group inline-flex items-center gap-2.5 rounded-xl border border-white/15 bg-[#18222C] text-left text-white shadow-xs transition-colors hover:bg-[#0F171F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hh-primary dark:border-white/20 dark:bg-[#0b171e] dark:text-white dark:hover:bg-[#071016] cursor-pointer',
        compact ? 'h-9 px-3' : 'h-12 px-4',
      ].join(' ')}
      aria-label={platform === 'ios' ? 'Download on the App Store' : 'Get it on Google Play'}
    >
      {platform === 'ios' ? (
        <AppleIcon className={compact ? 'h-4 w-4 shrink-0' : 'h-5 w-5 shrink-0'} />
      ) : (
        <PlayIcon className={compact ? 'h-4 w-4 shrink-0' : 'h-5 w-5 shrink-0'} />
      )}
      <span className="leading-none">
        {!compact && (
          <span className="block text-[9px] font-medium tracking-wide opacity-80">
            {platform === 'ios' ? 'Download on the' : 'GET IT ON'}
          </span>
        )}
        <span className={compact ? 'text-[12px] font-semibold' : 'mt-0.5 block text-[14px] font-semibold tracking-tight'}>
          {platform === 'ios' ? 'App Store' : 'Google Play'}
        </span>
      </span>
    </button>
  );
}

interface PhoneFrameProps {
  children: ReactNode;
  className?: string;
}

export function PhoneFrame({ children, className = '' }: PhoneFrameProps) {
  return (
    <div
      className={[
        'relative mx-auto flex h-[534px] w-[254px] sm:h-[540px] sm:w-[258px] 2xl:h-[590px] 2xl:w-[282px] flex-col rounded-[40px] border-[6px] border-[#1A242E] bg-hh-surface shadow-[0_24px_60px_-16px_rgba(23,107,135,0.22)] dark:border-[#2C3B49]',
        className,
      ].join(' ')}
    >
      <div className="flex flex-1 min-h-0 flex-col overflow-hidden rounded-[34px] bg-hh-bg">
        {/* Status bar & Dynamic Island */}
        <div className="relative flex shrink-0 items-center justify-between px-4 pt-2 pb-1 text-[9.5px] font-semibold text-hh-ink">
          <span>9:41</span>
          <span className="h-[16px] w-[64px] rounded-full bg-[#111921]" aria-hidden="true" />
          <span className="flex items-center gap-1 text-[8.5px] font-bold opacity-80" aria-hidden="true">
            <span>5G</span>
            <span className="inline-block h-2 w-3.5 rounded-[2px] border border-current p-[1px]">
              <span className="block h-full w-2 bg-current" />
            </span>
          </span>
        </div>

        {/* Screen viewport */}
        <div className="flex flex-1 min-h-0 flex-col">{children}</div>

        {/* Home indicator */}
        <div className="flex shrink-0 justify-center bg-hh-surface py-1.5">
          <span className="h-1 w-22 rounded-full bg-hh-ink/20" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}

const APP_ROLES = [
  {
    id: 'user',
    name: 'Patient & Family',
    subtitle: 'Book doctors, pharmacy bids, labs, ambulance & SOS',
    bundle: 'com.happyhealth24.app',
  },
  {
    id: 'partner',
    name: 'Partner Desk',
    subtitle: 'Doctors, clinics, retail pharmacies, labs & ambulances',
    bundle: 'com.happyhealth24.partner',
  },
  {
    id: 'rider',
    name: 'Rider & Phlebotomist',
    subtitle: 'Doorstep deliveries, cold-box pickups & 4-digit OTPs',
    bundle: 'com.happyhealth24.rider',
  },
] as const;

interface StoreDownloadModalProps {
  open: boolean;
  initialPlatform: StorePlatform;
  onClose: () => void;
}

export function StoreDownloadModal({ open, initialPlatform, onClose }: StoreDownloadModalProps) {
  const [platform, setPlatform] = useState<StorePlatform>(initialPlatform);
  const [roleId, setRoleId] = useState<(typeof APP_ROLES)[number]['id']>('user');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setPlatform(initialPlatform);
    setCopied(false);
  }, [initialPlatform, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const activeRole = APP_ROLES.find(r => r.id === roleId) ?? APP_ROLES[0];

  const copyAppId = () => {
    navigator.clipboard?.writeText(activeRole.bundle).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D161C]/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="download-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-hh-line bg-hh-surface p-6 shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-hh-line bg-white p-1.5">
              <img src="/logo-mark.svg" alt="Happy Health 24" className="h-full w-full" />
            </div>
            <div>
              <h2 id="download-modal-title" className="font-display text-lg font-bold text-hh-ink">
                Get Happy Health 24
              </h2>
              <p className="text-xs text-hh-sub">Available for iOS (App Store) &amp; Android (Google Play)</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-hh-sub hover:bg-hh-bg hover:text-hh-ink cursor-pointer"
            aria-label="Close download modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Platform toggle */}
        <div className="mt-5 grid grid-cols-2 gap-1.5 rounded-xl bg-hh-bg p-1 border border-hh-line">
          <button
            type="button"
            onClick={() => setPlatform('ios')}
            className={[
              'rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer',
              platform === 'ios'
                ? 'bg-hh-surface text-hh-ink shadow-xs'
                : 'text-hh-sub hover:text-hh-ink',
            ].join(' ')}
          >
            iOS · App Store
          </button>
          <button
            type="button"
            onClick={() => setPlatform('android')}
            className={[
              'rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer',
              platform === 'android'
                ? 'bg-hh-surface text-hh-ink shadow-xs'
                : 'text-hh-sub hover:text-hh-ink',
            ].join(' ')}
          >
            Android · Google Play
          </button>
        </div>

        {/* Role selector */}
        <div className="mt-4 space-y-2">
          <div className="text-xs font-semibold text-hh-sub">Choose mobile app edition</div>
          <div className="grid gap-2">
            {APP_ROLES.map(role => {
              const selected = role.id === roleId;
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => setRoleId(role.id)}
                  className={[
                    'flex items-center justify-between gap-3 rounded-xl border p-3 text-left transition-colors cursor-pointer',
                    selected
                      ? 'border-hh-primary bg-hh-tint/50'
                      : 'border-hh-line bg-hh-bg/60 hover:border-hh-tint-line',
                  ].join(' ')}
                >
                  <div>
                    <div className="text-sm font-semibold text-hh-ink">{role.name}</div>
                    <div className="text-xs text-hh-sub">{role.subtitle}</div>
                  </div>
                  <span
                    className={[
                      'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border',
                      selected
                        ? 'border-hh-primary bg-hh-primary text-white'
                        : 'border-hh-line bg-hh-surface',
                    ].join(' ')}
                  >
                    {selected && <Check className="h-3 w-3" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Build & store readiness summary */}
        <div className="mt-5 flex flex-col gap-4 rounded-xl border border-hh-line bg-hh-bg p-4 sm:flex-row sm:items-center">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-hh-line bg-hh-surface text-hh-primary">
            <QrCode className="h-10 w-10" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-hh-ink">
              <Smartphone className="h-3.5 w-3.5 text-hh-primary" />
              <span>
                {platform === 'ios' ? 'App Store (iOS 15+)' : 'Google Play (Android 8+)'} ·{' '}
                {activeRole.name}
              </span>
            </div>
            <p className="text-xs text-hh-sub leading-relaxed">
              Package ID <code className="font-mono text-hh-link">{activeRole.bundle}</code> · English +
              22 Indian languages · Store listing opens with public release.
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={copyAppId}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-hh-line px-4 text-xs font-semibold text-hh-ink hover:bg-hh-bg cursor-pointer"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>{copied ? 'Copied package ID' : `Copy ${activeRole.bundle}`}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 items-center justify-center rounded-xl bg-hh-primary px-5 text-xs font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
