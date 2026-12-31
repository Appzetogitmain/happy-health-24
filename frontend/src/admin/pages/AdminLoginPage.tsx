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
    if (!state.staff.some(s => s.active && s.email.toLowerCase() === email.trim().toLowerCase()) || password !== 'demo-staff-pass') {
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
      <div className="w-full max-w-md rounded-xl border border-hh-line bg-hh-surface p-6 space-y-5">
        <div className="flex items-center gap-3">
          <img src="/logo-mark.svg" alt="Happy Health 24" className="h-9 w-9" />
          <div>
            <h1 className="text-lg font-semibold text-hh-ink">Staff sign in</h1>
            <p className="text-xs text-hh-sub">Happy Health 24 — Globalize Healthcare</p>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-lg bg-hh-bg px-3 py-2 text-xs text-hh-sub">
          <ShieldCheck className="h-4 w-4 text-hh-link shrink-0" strokeWidth={1.5} />
          <span>
            {isServer
              ? 'Server-authenticated staff session'
              : 'Local demo sign-in · Password: demo-staff-pass · Code: 123456'}
          </span>
        </div>

        {error && (
          <div className="rounded-lg border border-hh-red/20 bg-hh-red-tint px-3 py-2 text-xs font-medium text-hh-bad">
            {error}
          </div>
        )}

        {step === 'credentials' ? (
          <form onSubmit={handleCredentials} className="space-y-4">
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
                  className="mt-1 h-10 w-full rounded-lg border border-hh-line bg-hh-bg px-3 text-sm text-hh-ink focus:border-hh-primary focus:outline-none"
                />
              ) : (
                <select
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-hh-line bg-hh-bg px-3 text-sm text-hh-ink focus:border-hh-primary focus:outline-none"
                >
                  {state.staff.map(s => <option key={s.id} value={s.email} disabled={!s.active}>{s.name} · {ROLE_LABELS[s.role]}{s.active ? '' : ' (suspended)'}</option>)}
                </select>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-hh-sub">Password</label>
              <div className="relative mt-1">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="h-10 w-full rounded-lg border border-hh-line bg-hh-bg pl-3 pr-10 text-sm text-hh-ink focus:border-hh-primary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-hh-sub hover:text-hh-ink cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" strokeWidth={1.5} /> : <Eye className="h-4 w-4" strokeWidth={1.5} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-hh-primary text-sm font-medium text-white hover:opacity-95 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Signing in...' : isServer ? 'Sign in' : 'Continue to verification'}
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </form>
        ) : (
          <form onSubmit={handleOtp} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-hh-sub">6-digit authenticator code</label>
              <div className="relative mt-1">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-hh-sub" strokeWidth={1.5} />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otp}
                  onChange={e => setOtp(e.target.value.replace(/\D/g, ''))}
                  className="h-10 w-full rounded-lg border border-hh-line bg-hh-bg pl-9 pr-3 text-sm tabular-nums tracking-widest text-hh-ink focus:border-hh-primary focus:outline-none"
                />
              </div>
              <p className="mt-1 text-xs text-hh-sub">Signing in as {email}</p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setStep('credentials')}
                className="h-10 rounded-lg border border-hh-line px-4 text-sm font-medium text-hh-ink hover:bg-hh-bg cursor-pointer"
              >
                Back
              </button>
              <button
                type="submit"
                className="h-10 flex-1 rounded-lg bg-hh-primary text-sm font-medium text-white hover:opacity-95 cursor-pointer"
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
