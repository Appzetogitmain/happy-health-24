import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Moon,
  Sun,
  User,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTheme } from '../../lib/theme';
import { useAdmin } from '../store/adminStore';
import { ROLE_LABELS } from '../types';

function MedicalPatternBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none fixed inset-0 overflow-hidden bg-[radial-gradient(circle_at_50%_45%,#df0b12_0%,#c20a10_58%,#8d050a_100%)] dark:bg-[radial-gradient(circle_at_50%_45%,#6e090e_0%,#3f0508_62%,#190204_100%)]"
    >
      <svg className="h-full w-full opacity-35 dark:opacity-25" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern
            id="hh-admin-medical-bg"
            width="280"
            height="280"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(-8)"
          >
            <g
              fill="none"
              stroke="#fff4ef"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {/* Syringe */}
              <g transform="translate(66 64) rotate(-36)">
                <line x1="0" y1="-34" x2="0" y2="-20" />
                <path d="M-5 -20h10v4H-5z" />
                <rect x="-9" y="-16" width="18" height="32" rx="2" />
                <line x1="-9" y1="-8" x2="-3" y2="-8" />
                <line x1="-9" y1="0" x2="-2" y2="0" />
                <line x1="-9" y1="8" x2="-3" y2="8" />
                <line x1="-12" y1="16" x2="12" y2="16" />
                <line x1="0" y1="16" x2="0" y2="27" />
                <line x1="-9" y1="27" x2="9" y2="27" />
              </g>

              {/* Heart with ECG pulse */}
              <g transform="translate(204 72) rotate(12)">
                <path d="M0 22s-22-13.5-22-28a12.5 12.5 0 0 1 22-8A12.5 12.5 0 0 1 22-6c0 14.5-22 28-22 28Z" />
                <polyline points="-25,0 -11,0 -6,-10 -1,10 5,-6 10,0 25,0" />
              </g>

              {/* Thermometer */}
              <g transform="translate(76 206) rotate(34)">
                <path d="M-5 -26a5 5 0 0 1 10 0v32a10 10 0 1 1-10 0Z" />
                <circle cx="0" cy="14" r="4.5" />
                <line x1="0" y1="-16" x2="0" y2="9.5" />
                <line x1="5" y1="-18" x2="10" y2="-18" />
                <line x1="5" y1="-11" x2="9" y2="-11" />
                <line x1="5" y1="-4" x2="10" y2="-4" />
                <line x1="5" y1="3" x2="9" y2="3" />
              </g>

              {/* Capsule and scored tablets */}
              <g transform="translate(208 206) rotate(-14)">
                <g transform="translate(-8 -10) rotate(-32)">
                  <rect x="-15" y="-7.5" width="30" height="15" rx="7.5" />
                  <line x1="0" y1="-7.5" x2="0" y2="7.5" />
                </g>
                <g transform="translate(15 4)">
                  <circle cx="0" cy="0" r="10.5" />
                  <line x1="-6.5" y1="-6.5" x2="6.5" y2="6.5" />
                </g>
                <g transform="translate(-12 16)">
                  <circle cx="0" cy="0" r="9.5" />
                  <line x1="-6" y1="6" x2="6" y2="-6" />
                </g>
              </g>
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#hh-admin-medical-bg)" />
      </svg>
    </div>
  );
}

export function AdminLoginPage() {
  const { authMode, login, loginWithServer, state } = useAdmin();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const isServer = authMode === 'server';
  const [step, setStep] = useState<'credentials' | 'otp'>('credentials');
  const [email, setEmail] = useState(isServer ? '' : 'ananya@happyhealth24.in');
  const [password, setPassword] = useState(isServer ? '' : 'demo-staff-pass');
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState('123456');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleCredentials = async (e: FormEvent) => {
    e.preventDefault();
    if (isServer) {
      setSubmitting(true);
      setError('');
      try {
        const res = await loginWithServer(email, password);
        if (!res.ok) {
          setError(res.error ?? 'Invalid credentials.');
          return;
        }
        navigate('/admin');
      } finally {
        setSubmitting(false);
      }
      return;
    }
    if (
      !state.staff.some(s => s.active && s.email.toLowerCase() === email.trim().toLowerCase()) ||
      password !== 'demo-staff-pass'
    ) {
      setError('Use an active sample account and the demo password.');
      return;
    }
    setError('');
    setStep('otp');
  };

  const handleOtp = (e: FormEvent) => {
    e.preventDefault();
    if (otp.trim() !== '123456' || !login(email.trim())) {
      setError('Enter the demo code 123456 for an active staff account.');
      return;
    }
    setError('');
    navigate('/admin');
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-6 sm:px-6">
      <MedicalPatternBackground />

      <div className="hh-admin-page-enter relative z-10 w-full max-w-[880px] overflow-hidden rounded-[28px] bg-hh-surface shadow-[0_10px_28px_-8px_rgba(0,0,0,0.25)]">
        <div className="grid grid-cols-1 md:grid-cols-12 md:min-h-[500px]">
          {/* Left dark studio panel */}
          <aside className="hh-admin-sidebar !border-r-0 flex flex-col justify-between px-7 py-7 text-white sm:px-9 sm:py-9 md:col-span-5">
            <div className="flex items-center gap-3">
              <img src="/logo-mark.svg" alt="Happy Health 24" className="h-8 w-8 shrink-0" />
              <span className="font-display text-sm font-semibold tracking-tight text-white">
                Happy Health 24
              </span>
            </div>

            <div className="my-auto py-8 md:py-10">
              <div className="h-1 w-9 rounded-full bg-[#df0b12]" aria-hidden="true" />
              <h2 className="mt-5 font-display text-[26px] font-semibold leading-tight tracking-tight text-white sm:text-[30px]">
                Admin Console
              </h2>
              <p className="mt-2.5 max-w-[260px] text-[13.5px] leading-relaxed text-zinc-400">
                Staff access for verification, bookings, riders, and settlements.
              </p>
            </div>

            <Link
              to="/"
              className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-zinc-400 transition-colors hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Back to site</span>
            </Link>
          </aside>

          {/* Right sign-in panel */}
          <main className="relative flex flex-col justify-center bg-hh-surface px-6 py-9 sm:px-12 sm:py-12 md:col-span-7">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="absolute right-5 top-5 inline-flex h-9 w-9 items-center justify-center rounded-full border border-hh-line bg-hh-surface text-hh-sub transition-colors hover:bg-hh-tint hover:text-hh-ink cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" strokeWidth={1.5} />
              ) : (
                <Moon className="h-4 w-4" strokeWidth={1.5} />
              )}
            </button>

            <div className="mx-auto w-full max-w-[340px]">
              <h1 className="font-display text-2xl font-semibold tracking-tight text-hh-ink">
                {step === 'credentials' ? 'Staff sign in' : 'Verification code'}
              </h1>
              <p className="mt-1.5 text-xs text-hh-sub">
                {step === 'otp'
                  ? `Enter code 123456 for ${email}`
                  : isServer
                    ? 'Sign in with your staff email and password.'
                    : 'Demo · demo-staff-pass · code 123456'}
              </p>

              {error && (
                <div
                  role="alert"
                  className="mt-4 rounded-2xl border border-hh-red/20 bg-hh-red-tint px-3.5 py-2.5 text-xs font-medium text-hh-bad"
                >
                  {error}
                </div>
              )}

              {step === 'credentials' ? (
                <form onSubmit={handleCredentials} className="hh-admin-title-enter mt-6 space-y-4">
                  <div>
                    <label htmlFor="admin-login-id" className="block text-xs font-medium text-hh-ink">
                      {isServer ? 'Email' : 'Staff account'}
                    </label>
                    <div className="relative mt-1.5">
                      {isServer ? (
                        <Mail
                          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-hh-sub"
                          strokeWidth={1.5}
                        />
                      ) : (
                        <User
                          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-hh-sub"
                          strokeWidth={1.5}
                        />
                      )}

                      {isServer ? (
                        <input
                          id="admin-login-id"
                          type="email"
                          required
                          autoComplete="email"
                          placeholder="name@happyhealth24.in"
                          value={email}
                          onChange={e => setEmail(e.target.value)}
                          className="h-11 w-full rounded-2xl border border-hh-line bg-hh-paper pl-10 pr-3.5 text-sm text-hh-ink placeholder:text-hh-sub transition-colors focus:border-hh-ink/40 focus:bg-hh-surface focus:outline-none"
                        />
                      ) : (
                        <>
                          <select
                            id="admin-login-id"
                            value={email}
                            onChange={e => setEmail(e.target.value)}
                            className="h-11 w-full appearance-none rounded-2xl border border-hh-line bg-hh-paper pl-10 pr-10 text-sm text-hh-ink transition-colors focus:border-hh-ink/40 focus:bg-hh-surface focus:outline-none cursor-pointer"
                          >
                            {state.staff.map(s => (
                              <option key={s.id} value={s.email} disabled={!s.active}>
                                {s.name} · {ROLE_LABELS[s.role]}
                                {s.active ? '' : ' (suspended)'}
                              </option>
                            ))}
                          </select>
                          <ChevronDown
                            className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-hh-sub"
                            strokeWidth={1.5}
                          />
                        </>
                      )}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="admin-login-password" className="block text-xs font-medium text-hh-ink">
                      Password
                    </label>
                    <div className="relative mt-1.5">
                      <Lock
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-hh-sub"
                        strokeWidth={1.5}
                      />
                      <input
                        id="admin-login-password"
                        type={showPassword ? 'text' : 'password'}
                        required={isServer}
                        autoComplete="current-password"
                        placeholder="Password"
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        className="h-11 w-full rounded-2xl border border-hh-line bg-hh-paper pl-10 pr-11 text-sm text-hh-ink placeholder:text-hh-sub transition-colors focus:border-hh-ink/40 focus:bg-hh-surface focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(v => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-hh-sub hover:text-hh-ink cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" strokeWidth={1.5} />
                        ) : (
                          <Eye className="h-4 w-4" strokeWidth={1.5} />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="hh-admin-cta flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-medium disabled:opacity-60 cursor-pointer"
                  >
                    <span>{submitting ? 'Signing in...' : isServer ? 'Sign in' : 'Continue'}</span>
                    <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                </form>
              ) : (
                <form onSubmit={handleOtp} className="hh-admin-title-enter space-y-4">
                  <div>
                    <label htmlFor="admin-login-otp" className="block text-xs font-medium text-hh-ink">
                      6-digit code
                    </label>
                    <div className="relative mt-1.5">
                      <KeyRound
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-hh-sub"
                        strokeWidth={1.5}
                      />
                      <input
                        id="admin-login-otp"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={otp}
                        onChange={e => setOtp(e.target.value.replace(/\D/g, ''))}
                        className="h-11 w-full rounded-2xl border border-hh-line bg-hh-paper pl-10 pr-3.5 text-sm tabular-nums tracking-widest text-hh-ink focus:border-hh-ink/40 focus:bg-hh-surface focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setStep('credentials');
                      }}
                      className="h-11 rounded-full border border-hh-line px-5 text-sm font-medium text-hh-ink transition-colors hover:bg-hh-tint cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      className="hh-admin-cta flex h-11 flex-1 items-center justify-center gap-2 rounded-full text-sm font-medium cursor-pointer"
                    >
                      <span>Verify &amp; enter</span>
                      <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                  </div>
                </form>
              )}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
