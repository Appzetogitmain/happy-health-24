import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-md rounded-xl border border-hh-line bg-hh-surface p-6 text-center">
      <div className="text-sm font-semibold text-hh-link">404</div>
      <h1 className="mt-1 text-lg font-bold text-hh-ink">Page not found</h1>
      <p className="mt-1 text-sm text-hh-sub">
        That route does not exist yet on the Happy Health 24 web platform.
      </p>
      <Link
        to="/"
        className="mt-4 inline-flex h-10 items-center justify-center rounded-lg bg-hh-accent px-4 text-sm font-semibold text-hh-on-accent transition-opacity hover:opacity-90"
      >
        Go home
      </Link>
    </div>
  );
}
