import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-hh-paper p-6">
      <div className="w-full max-w-md rounded-2xl border border-hh-line bg-hh-surface p-8 text-center shadow-xs">
        <div className="text-sm font-semibold text-hh-link">404</div>
        <h1 className="mt-1 font-display text-xl font-bold text-hh-ink">Page not found</h1>
        <p className="mt-1.5 text-sm text-hh-sub">
          That route does not exist yet on the Happy Health 24 web platform.
        </p>
        <Link
          to="/"
          className="mt-5 inline-flex h-10 items-center justify-center rounded-xl bg-hh-primary px-5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
        >
          Go home
        </Link>
      </div>
    </div>
  );
}
