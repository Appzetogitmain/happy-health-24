import { ArrowRight, KeyRound, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAdmin } from '../store/adminStore';
import { ROLE_LABELS, type StaffRole } from '../types';

export function AdminLoginPage() {
  const { login } = useAdmin();
  const navigate = useNavigate();
  const [step, setStep] = useState<'credentials' | 'otp'>('credentials');
  const [email, setEmail] = useState('ananya@happyhealth24.in');
  const [password, setPassword] = useState('demo-staff-pass');
  const [role, setRole] = useState<StaffRole>('super_admin');
  const [otp, setOtp] = useState('123456');
  const [error, setError] = useState('');

  const handleCredentials = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setError('Enter your staff email and password.');
      return;
    }
    setError('');
    setStep('otp');
  };

  const handleOtp = (e: FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(otp.trim())) {
      setError('Enter a 6-digit verification code.');
      return;
    }
    setError('');
    login(email.trim(), role);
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
          <span>Two-step staff authentication (demo mode: any 6-digit OTP works)</span>
        </div>

        {error && (
          <div className="rounded-lg border border-hh-red/20 bg-hh-red-tint px-3 py-2 text-xs font-medium text-hh-bad">
            {error}
          </div>
        )}

        {step === 'credentials' ? (
          <form onSubmit={handleCredentials} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-hh-sub">Staff email</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-hh-line bg-hh-bg px-3 text-sm text-hh-ink focus:border-hh-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-hh-sub">Password</label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-hh-line bg-hh-bg px-3 text-sm text-hh-ink focus:border-hh-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-hh-sub">Demo role</label>
              <select
                value={role}
                onChange={e => setRole(e.target.value as StaffRole)}
                className="mt-1 h-10 w-full rounded-lg border border-hh-line bg-hh-bg px-3 text-sm text-hh-ink focus:border-hh-primary focus:outline-none"
              >
                {(Object.keys(ROLE_LABELS) as StaffRole[]).map(r => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-hh-primary text-sm font-medium text-white hover:opacity-95 cursor-pointer"
            >
              Continue to verification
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
