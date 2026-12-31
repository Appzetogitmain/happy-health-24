import { ArrowRight, Eye, EyeOff, KeyRound, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAdmin } from '../store/adminStore';
import { ROLE_LABELS } from '../types';

export function AdminLoginPage() {
  const { authMode, login, loginWithServer, state } = useAdmin();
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
    <div className="min-h-screen bg-hh-bg flex items-center justify-center p-4">
      <div className="hh-admin-card hh-admin-page-enter w-full max-w-md rounded-[28px] p-7 space-y-6">
        <div className="flex items-center gap-3.5">
          <img src="/logo-mark.svg" alt="Happy Health 24" className="h-9 w-9 shrink-0" />
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-hh-ink">Staff sign in</h1>
            <p className="text-xs text-hh-sub">Happy Health 24 — Admin Console</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 rounded-2xl bg-hh-tint px-3.5 py-2.5 text-xs text-hh-sub">
          <ShieldCheck className="h-4 w-4 text-hh-ink shrink-0" strokeWidth={1.5} />
          <span>
            {isServer
              ? 'Server-authenticated staff session'
              : 'Local demo sign-in · Password: demo-staff-pass · Code: 123456'}
          </span>
        </div>

        {error && (
          <div className="rounded-2xl border border-hh-red/20 bg-hh-red-tint px-3.5 py-2.5 text-xs font-medium text-hh-bad">
            {error}
          </div>
        )}

        {step === 'credentials' ? (
          <form onSubmit={handleCredentials} className="hh-admin-title-enter space-y-4">
            <div>
              <label className="block text-xs font-medium text-hh-sub">
                {isServer ? 'Staff email' : 'Sample staff account'}
              </label>
              {isServer ? (
                <input
                  type="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-2xl border border-hh-line bg-hh-paper px-3.5 text-sm text-hh-ink transition-colors focus:border-hh-ink/40 focus:outline-none"
                />
              ) : (
                <select
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-2xl border border-hh-line bg-hh-paper px-3.5 text-sm text-hh-ink transition-colors focus:border-hh-ink/40 focus:outline-none"
                >
                  {state.staff.map(s => (
                    <option key={s.id} value={s.email} disabled={!s.active}>
                      {s.name} · {ROLE_LABELS[s.role]}
                      {s.active ? '' : ' (suspended)'}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-hh-sub">Password</label>
              <div className="relative mt-1.5">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="h-11 w-full rounded-2xl border border-hh-line bg-hh-paper pl-3.5 pr-11 text-sm text-hh-ink transition-colors focus:border-hh-ink/40 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-hh-sub hover:text-hh-ink cursor-pointer"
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
              {submitting ? 'Signing in...' : isServer ? 'Sign in' : 'Continue to verification'}
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </form>
        ) : (
          <form onSubmit={handleOtp} className="hh-admin-title-enter space-y-4">
            <div>
              <label className="block text-xs font-medium text-hh-sub">6-digit authenticator code</label>
              <div className="relative mt-1.5">
                <KeyRound
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-hh-sub"
                  strokeWidth={1.5}
                />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otp}
                  onChange={e => setOtp(e.target.value.replace(/\D/g, ''))}
                  className="h-11 w-full rounded-2xl border border-hh-line bg-hh-paper pl-10 pr-3.5 text-sm tabular-nums tracking-widest text-hh-ink focus:border-hh-ink/40 focus:outline-none"
                />
              </div>
              <p className="mt-1.5 text-xs text-hh-sub">Signing in as {email}</p>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setStep('credentials')}
                className="h-11 rounded-full border border-hh-line px-5 text-sm font-medium text-hh-ink transition-colors hover:bg-hh-tint cursor-pointer"
              >
                Back
              </button>
              <button
                type="submit"
                className="hh-admin-cta h-11 flex-1 rounded-full text-sm font-medium cursor-pointer"
              >
                Verify and enter
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
