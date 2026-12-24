import {
  Activity,
  Bike,
  ChevronRight,
  Database,
  RefreshCw,
  ShieldCheck,
  Stethoscope,
  UserRound,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchHealth, fetchPlatformConfig, type HealthResponse, type PlatformConfig } from '../lib/api';

const portals = [
  {
    to: '/user',
    title: 'User portal',
    description: 'Doctors, pharmacy, labs, ambulance, health locker and family cluster.',
    icon: UserRound,
  },
  {
    to: '/partner',
    title: 'Partner portal',
    description: 'KYC onboarding, slots, consults, e-prescriptions, bidding and payout ledger.',
    icon: Stethoscope,
  },
  {
    to: '/rider',
    title: 'Rider portal',
    description: 'Doorstep tasks, 4-digit OTP handovers, vitals logs and COD ledger.',
    icon: Bike,
  },
  {
    to: '/admin',
    title: 'Admin panel',
    description: 'Staff RBAC, verifications, categories, finance, disputes and platform flags.',
    icon: ShieldCheck,
  },
];

type LoadState = 'loading' | 'ready' | 'error';

export function HomePage() {
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [config, setConfig] = useState<PlatformConfig | null>(null);
  const [error, setError] = useState<string | null>(null);

  const checkBackend = useCallback(async (signal?: AbortSignal) => {
    setLoadState('loading');
    setError(null);
    try {
      const [healthData, configData] = await Promise.all([
        fetchHealth(signal),
        fetchPlatformConfig(signal),
      ]);
      setHealth(healthData);
      setConfig(configData);
      setLoadState('ready');
    } catch (err) {
      if (signal?.aborted) {
        return;
      }
      setHealth(null);
      setConfig(null);
      setError(err instanceof Error ? err.message : 'Unable to reach backend API');
      setLoadState('error');
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void checkBackend(controller.signal);
    return () => controller.abort();
  }, [checkBackend]);

  const dbConnected = health?.database.state === 'connected';

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-hh-line bg-hh-surface p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <span className="inline-flex items-center rounded-md bg-hh-tint px-2 py-0.5 text-xs font-semibold text-hh-link">
              Web &amp; Admin foundation
            </span>
            <h1 className="text-xl font-bold tracking-tight text-hh-ink sm:text-2xl">
              Happy Health 24 MERN workspace
            </h1>
            <p className="max-w-2xl text-sm text-hh-sub">
              Frontend and backend are wired together for all four web portals. Start the Express
              API and MongoDB to confirm end-to-end connectivity below.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void checkBackend()}
            disabled={loadState === 'loading'}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-hh-primary px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${loadState === 'loading' ? 'animate-spin' : ''}`} />
            Recheck API
          </button>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-hh-line bg-hh-bg p-3.5">
            <div className="flex items-center gap-2 text-xs font-medium text-hh-sub">
              <Activity className="h-4 w-4 text-hh-link" />
              Backend API
            </div>
            <div className="mt-1.5 text-sm font-semibold text-hh-ink">
              {loadState === 'loading' && 'Checking /api/v1/health...'}
              {loadState === 'ready' && `Online (${health?.environment ?? 'dev'})`}
              {loadState === 'error' && 'Unreachable'}
            </div>
            <div className="mt-0.5 text-xs text-hh-sub">
              {loadState === 'ready'
                ? `v${health?.version} • up ${health?.uptimeSeconds}s`
                : loadState === 'error'
                  ? error
                  : 'Waiting for response'}
            </div>
          </div>

          <div className="rounded-lg border border-hh-line bg-hh-bg p-3.5">
            <div className="flex items-center gap-2 text-xs font-medium text-hh-sub">
              <Database className="h-4 w-4 text-hh-link" />
              MongoDB status
            </div>
            <div className="mt-1.5 flex items-center gap-2 text-sm font-semibold text-hh-ink">
              <span
                className={[
                  'inline-block h-2 w-2 rounded-full',
                  loadState === 'loading'
                    ? 'bg-hh-highlight'
                    : dbConnected
                      ? 'bg-hh-good'
                      : 'bg-hh-amber',
                ].join(' ')}
              />
              {loadState === 'loading' && 'Checking...'}
              {loadState === 'ready' && (health?.database.state ?? 'unknown')}
              {loadState === 'error' && 'Unknown'}
            </div>
            <div className="mt-0.5 text-xs text-hh-sub">
              {dbConnected
                ? 'Mongoose connection ready'
                : 'Start MongoDB or set MONGODB_URI in backend/.env'}
            </div>
          </div>

          <div className="rounded-lg border border-hh-line bg-hh-bg p-3.5">
            <div className="flex items-center gap-2 text-xs font-medium text-hh-sub">
              <Bike className="h-4 w-4 text-hh-link" />
              Web live tracking flag
            </div>
            <div className="mt-1.5 text-sm font-semibold text-hh-ink">
              {config
                ? config.features.webLiveTrackingEnabled
                  ? 'Enabled'
                  : 'Disabled (default)'
                : loadState === 'loading'
                  ? 'Loading...'
                  : 'Unavailable'}
            </div>
            <div className="mt-0.5 text-xs text-hh-sub">
              {config ? `Source: ${config.source}` : 'Controlled from Admin settings'}
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-hh-ink">Integrated portals</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {portals.map(portal => {
            const Icon = portal.icon;
            return (
              <Link
                key={portal.to}
                to={portal.to}
                className="group flex items-start justify-between gap-3 rounded-xl border border-hh-line bg-hh-surface p-4 transition-colors hover:border-hh-tint-line hover:bg-hh-tint/40"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-hh-tint-line bg-hh-tint text-hh-link">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-hh-ink">{portal.title}</div>
                    <p className="mt-0.5 text-xs leading-relaxed text-hh-sub">
                      {portal.description}
                    </p>
                  </div>
                </div>
                <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-hh-sub transition-transform group-hover:translate-x-0.5 group-hover:text-hh-link" />
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
